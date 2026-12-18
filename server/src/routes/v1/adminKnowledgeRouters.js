// Quản trị → Kho tri thức: trạng thái kho mà trợ lý (/tro-ly) dùng để trả lời, và nút cập nhật.
// Được gắn vào adminRouter nên mọi route đã yêu cầu đăng nhập + quyền quản trị viên.
import express from 'express'
import { GET_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { PUBLIC_POST } from '~/models/postModel'
import { assistantAiEnabled } from '~/rag/assistant'
import { KNOWLEDGE } from '~/rag/knowledge/siteGuide'
import { JOB_SCOPES, knowledgeJobState, startKnowledgeJob } from '~/rag/knowledgeJob'
import { llmInfo, llmReady } from '~/rag/llmClient'
import { postIndexState } from '~/rag/postIndex'
import { countByKind, recentChunks, vectorMode } from '~/rag/vectorStore'

const router = express.Router()

// GET /v1/admin/knowledge — số đoạn trong kho theo loại, so với dữ liệu gốc; lần đồng bộ gần nhất; việc đang chạy
router.get('/knowledge', async (req, res) => {
  try {
    const enabled = llmReady()
    const posts = GET_DB().collection('posts')
    const [counts, publicPosts, discussions, recent] = await Promise.all([
      enabled ? countByKind() : {},
      posts.countDocuments(PUBLIC_POST),
      posts.countDocuments({ ...PUBLIC_POST, kind: 'discussion' }),
      enabled ? recentChunks('post', 8) : []
    ])
    const info = llmInfo()
    return res.json({
      enabled,
      assistant: assistantAiEnabled(),
      provider: { label: info.label, model: info.model, embedModel: info.embedModel, free: info.free, keyVar: info.keyVar },
      vectorSearch: vectorMode(),
      syncMinutes: env.RAG_POST_SYNC_MINUTES,
      postsIndexed: env.RAG_INDEX_POSTS !== 'off',
      counts: { guide: counts.guide || 0, rule: counts.rule || 0, precedent: counts.precedent || 0, post: counts.post || 0 },
      sources: { guide: KNOWLEDGE.length, posts: publicPosts, reviews: publicPosts - discussions, discussions },
      sync: postIndexState(),
      recent: recent.map((c) => ({
        postId: c.sourceId,
        title: c.title || '',
        kind: c.meta?.postKind || 'review',
        doctor: c.meta?.doctor || null,
        createdAt: c.meta?.createdAt || null,
        updatedAt: c.updatedAt
      })),
      job: knowledgeJobState()
    })
  } catch (error) {
    console.error('❌ admin knowledge:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi đọc kho tri thức.' })
  }
})

// POST /v1/admin/knowledge/sync { scope: 'posts' | 'all' } — chạy nền, trang hỏi lại GET /knowledge để xem tiến độ
router.post('/knowledge/sync', (req, res) => {
  const scope = req.body?.scope === 'all' ? 'all' : 'posts'
  if (!llmReady()) {
    return res.status(400).json({ message: 'Chưa bật AI: điền GEMINI_API_KEY hoặc đặt LLM_PROVIDER=ollama trong server/.env rồi khởi động lại máy chủ.' })
  }
  const job = startKnowledgeJob(scope, req.user)
  if (!job) return res.status(409).json({ message: 'Kho tri thức đang được cập nhật, hãy đợi lần này xong.' })
  job.catch((error) => console.error('⚠️  RAG: cập nhật kho tri thức lỗi:', error.message || error))
  return res.status(202).json({ message: `Đã bắt đầu: ${JOB_SCOPES[scope].toLowerCase()}.`, job: knowledgeJobState() })
})

export const adminKnowledgeRouter = router
