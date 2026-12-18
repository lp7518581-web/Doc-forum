// Cập nhật kho tri thức theo yêu cầu của quản trị viên (Quản trị → Kho tri thức, npm run rag:index dùng indexer trực tiếp).
// Chạy nền trong máy chủ, trang quản trị hỏi lại trạng thái; mỗi lúc chỉ chạy một lần.
//   - 'posts': đối chiếu toàn bộ bài công khai với kho (bài mới / sửa thì tính lại embedding, bài không còn công khai thì gỡ)
//   - 'all'  : nạp lại quy tắc cộng đồng, mục hướng dẫn cho trợ lý, án lệ duyệt bài, rồi đối chiếu bài viết
// Bình thường không cần bấm: bài đổi thì kho tự cập nhật sau vài giây và được đối chiếu lại định kỳ (rag/postIndex.js).
import { backfillPrecedents, indexGuide, indexRules } from './indexer'
import { postIndexEnabled, reconcilePosts } from './postIndex'

export const JOB_SCOPES = { posts: 'Đồng bộ bài viết', all: 'Nạp lại toàn bộ kho' }

let current = null
let last = null

const pick = (job) => job && { scope: job.scope, label: JOB_SCOPES[job.scope], step: job.step, startedAt: job.startedAt, startedBy: job.startedBy, finishedAt: job.finishedAt, status: job.status, error: job.error, result: job.result, message: job.message }

export const knowledgeJobState = () => ({ running: pick(current), last: pick(last) })

/** Kết quả một lần chạy, viết thành câu ngắn cho thông báo. */
export function jobMessage(result = {}) {
  const parts = []
  if (result.rules) parts.push(`${result.rules.total} đoạn quy tắc (${result.rules.embedded} mới / sửa)`)
  if (result.guide) parts.push(`${result.guide.total} đoạn hướng dẫn cho trợ lý`)
  if (result.precedents) parts.push(`${result.precedents.total} án lệ`)
  if (result.posts) parts.push(`${result.posts.total} bài công khai (${result.posts.embedded} bài mới / sửa, gỡ ${result.posts.removed} bài)`)
  if (result.postsSkipped) parts.push('bỏ qua bài viết vì RAG_INDEX_POSTS đang tắt')
  return parts.length ? `Đã cập nhật kho tri thức: ${parts.join(', ')}.` : 'Kho tri thức không có gì cần cập nhật.'
}

async function run(job) {
  const result = {}
  const step = (s) => {
    job.step = s
  }
  if (job.scope === 'all') {
    step('Quy tắc cộng đồng')
    result.rules = await indexRules()
    step('Hướng dẫn cho trợ lý')
    result.guide = await indexGuide()
    step('Án lệ duyệt bài')
    result.precedents = await backfillPrecedents()
  }
  if (postIndexEnabled()) {
    step('Bài viết công khai')
    result.posts = await reconcilePosts()
  } else result.postsSkipped = true
  return result
}

/**
 * Bắt đầu một lần cập nhật. Trả về promise kết quả (đã ghi trạng thái), hoặc null nếu đang có lần khác chạy.
 * Người gọi không chờ thì nên .catch(() => {}) (lỗi đã được ghi vào trạng thái).
 */
export function startKnowledgeJob(scope = 'posts', startedBy = null) {
  if (current) return null
  if (!JOB_SCOPES[scope]) throw new Error('Phạm vi cập nhật không hợp lệ.')
  const job = { scope, step: 'Chuẩn bị', startedAt: new Date(), startedBy: startedBy?.name || '' }
  current = job
  return run(job)
    .then((result) => {
      last = { ...job, status: 'done', finishedAt: new Date(), result, message: jobMessage(result) }
      return result
    })
    .catch((error) => {
      last = { ...job, status: 'failed', finishedAt: new Date(), error: String(error?.message || error).slice(0, 300) }
      throw error
    })
    .finally(() => {
      current = null
    })
}

// Kiểm thử
export const resetKnowledgeJob = () => {
  current = null
  last = null
}
