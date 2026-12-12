// Hàng đợi phân tích AI chạy nền trong tiến trình máy chủ: đăng bài không phải chờ model trả lời.
// Trạng thái lưu trong post.moderation.ai.status (queued → running → done | error), nên khởi động lại máy chủ
// thì resumeQueue() nhặt lại các bài còn dở.
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { llmEnabled } from './llmClient'
import { reviewPost } from './reviewer'

const queue = []
const waiting = new Set()
let active = 0

// Bài nào cần AI xem: bài bị giữ / tạm ẩn; LLM_REVIEW=all thì cả bài đăng ngay
export const shouldReview = (status) => llmEnabled() && (env.LLM_REVIEW === 'all' || status !== 'published')

function pump() {
  // Gói miễn phí (Gemini) và máy chạy Ollama: mỗi lần một bài để không vượt giới hạn / quá tải
  while (active < env.LLM.concurrency && queue.length) {
    const job = queue.shift()
    active++
    reviewPost(job.id, { trigger: job.trigger })
      .catch((error) => console.error('⚠️  RAG queue:', error.message))
      .finally(() => {
        active--
        waiting.delete(job.id)
        pump()
      })
  }
}

export function enqueueReview(postId, trigger = 'create') {
  if (!llmEnabled() || !ObjectId.isValid(String(postId))) return false
  const id = String(postId)
  if (waiting.has(id)) return true
  waiting.add(id)
  GET_DB()
    .collection('posts')
    .updateOne({ _id: new ObjectId(id) }, { $set: { 'moderation.ai.status': 'queued', 'moderation.ai.queuedAt': new Date() } })
    .catch(() => {})
    .finally(() => {
      queue.push({ id, trigger })
      pump()
    })
  return true
}

export async function resumeQueue() {
  if (!llmEnabled()) return 0
  const rows = await GET_DB()
    .collection('posts')
    .find(
      { $or: [{ 'moderation.ai.status': { $in: ['queued', 'running'] } }, { status: { $in: ['pending', 'hidden'] }, 'moderation.ai': { $exists: false } }] },
      { projection: { _id: 1 } }
    )
    .limit(200)
    .toArray()
  rows.forEach((r) => enqueueReview(r._id, 'resume'))
  return rows.length
}

export const queueState = () => ({ waiting: waiting.size, active })
