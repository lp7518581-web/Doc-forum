// Giữ kho tri thức khớp với bài viết thật, để trợ lý luôn trả lời bằng dữ liệu mới nhất:
//   - mỗi khi bài đổi (đăng, sửa, duyệt, từ chối, tạm ẩn, xoá, đổi thông tin bác sĩ) PostModel / DoctorModel báo qua
//     services/postChanges.js → gom các bài đổi trong 2 giây → syncPosts (chỉ tính lại embedding khi nội dung đổi)
//   - định kỳ (RAG_POST_SYNC_MINUTES, mặc định 30 phút) đối chiếu toàn bộ để bắt thay đổi đi đường khác
//     (sửa thẳng trong DB, script, lần đồng bộ trước bị lỗi mạng / hết hạn mức)
// Xếp hạng, điểm bác sĩ, bài của người hỏi KHÔNG cần lập chỉ mục: trợ lý đọc thẳng MongoDB lúc trả lời.
import { env } from '~/config/environment'
import { onPostChanged } from '~/services/postChanges'
import { llmReady } from './llmClient'
import { indexPosts, syncPosts } from './indexer'

const DEBOUNCE_MS = 2000
const pending = new Set()
let timer = null
let running = null
let interval = null
let unsubscribe = null
const stats = { lastSyncAt: null, lastFullAt: null, lastError: null, embedded: 0, removed: 0 }

export const postIndexEnabled = () => llmReady() && env.RAG_INDEX_POSTS !== 'off'
export const postIndexState = () => ({ enabled: postIndexEnabled(), pending: pending.size, ...stats })

async function flush() {
  timer = null
  if (running) {
    // Đang đồng bộ đợt trước: chờ xong rồi chạy tiếp, không chạy chồng
    await running.catch(() => {})
    if (!timer && pending.size) timer = setTimeout(flush, 0)
    return
  }
  const ids = [...pending]
  pending.clear()
  if (!ids.length) return
  running = syncPosts(ids)
  try {
    const r = await running
    Object.assign(stats, { lastSyncAt: new Date(), lastError: null, embedded: stats.embedded + r.embedded, removed: stats.removed + r.removed })
  } catch (error) {
    // Lỗi mạng / hết hạn mức embedding: bỏ qua, lần đối chiếu định kỳ sẽ làm lại
    stats.lastError = String(error.message || error).slice(0, 200)
    // eslint-disable-next-line no-console
    console.error('⚠️  RAG: chưa cập nhật được bài viết vào kho tri thức:', stats.lastError)
  } finally {
    running = null
  }
}

/** Đưa bài vào hàng chờ cập nhật kho (gọi tự động qua onPostChanged). */
export function schedulePostSync(ids) {
  if (!postIndexEnabled()) return
  ;[].concat(ids).forEach((id) => pending.add(String(id)))
  if (!timer) timer = setTimeout(flush, DEBOUNCE_MS)
}

/** Chờ mọi cập nhật đang chờ chạy xong (dùng trong kiểm thử và khi tắt máy chủ). */
export async function drainPostSync() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (running) await running.catch(() => {})
  if (pending.size) await flush()
}

/** Đối chiếu toàn bộ bài công khai với kho ngay bây giờ. */
export async function reconcilePosts() {
  if (!postIndexEnabled()) return null
  const r = await indexPosts()
  Object.assign(stats, { lastFullAt: new Date(), lastError: null })
  return r
}

/** Bật đồng bộ: gọi một lần khi khởi động máy chủ. */
export function startPostSync({ initialDelayMs = 20_000 } = {}) {
  if (!unsubscribe) unsubscribe = onPostChanged(schedulePostSync)
  if (!postIndexEnabled() || interval) return
  const run = () =>
    reconcilePosts()
      .then((r) => {
        // eslint-disable-next-line no-console
        if (r && (r.embedded || r.removed)) console.log(`🤖 RAG: kho bài viết cập nhật ${r.embedded} bài, gỡ ${r.removed} bài (tổng ${r.total} bài công khai)`)
      })
      .catch((error) => {
        stats.lastError = String(error.message || error).slice(0, 200)
        // eslint-disable-next-line no-console
        console.error('⚠️  RAG: đối chiếu kho bài viết lỗi:', stats.lastError)
      })
  setTimeout(run, initialDelayMs).unref?.()
  if (env.RAG_POST_SYNC_MINUTES > 0) {
    interval = setInterval(run, env.RAG_POST_SYNC_MINUTES * 60_000)
    interval.unref?.()
  }
}

export function stopPostSync() {
  unsubscribe?.()
  unsubscribe = null
  if (interval) clearInterval(interval)
  interval = null
}
