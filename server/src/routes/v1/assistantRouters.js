import express from 'express'
import { optionalFirebaseToken } from '~/middlewares/firebaseAuth'
import { answerQuestion, assistantInfo } from '~/services/assistantService'

// Trợ lý Doc Forum: khách cũng hỏi được, không lưu câu hỏi. Đăng nhập thì trợ lý xem được trạng thái bài của chính mình.
const router = express.Router()

// Giới hạn đơn giản theo IP để tránh gửi dồn dập: 30 câu / 10 phút
const WINDOW = 10 * 60 * 1000
const LIMIT = 30
const hits = new Map()
const rateLimit = (req, res, next) => {
  const now = Date.now()
  const key = req.ip
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW)
  if (recent.length >= LIMIT) return res.status(429).json({ message: 'Bạn hỏi hơi nhanh. Hãy thử lại sau vài phút.' })
  recent.push(now)
  hits.set(key, recent)
  next()
}

// GET /v1/assistant — câu hỏi gợi ý ban đầu, trợ lý AI có đang bật không
router.get('/', (req, res) => {
  const { starters, ai } = assistantInfo()
  res.json({ starters, ai })
})

// POST /v1/assistant/ask { question, history?: [{ role: 'user' | 'assistant', text }] }
router.post('/ask', rateLimit, optionalFirebaseToken, async (req, res) => {
  const question = String(req.body?.question || '').trim()
  if (!question) return res.status(400).json({ message: 'Hãy nhập câu hỏi.' })
  if (question.length > 500) return res.status(400).json({ message: 'Câu hỏi dài quá 500 ký tự, hãy viết ngắn gọn hơn.' })
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : []
  try {
    return res.json(await answerQuestion(question, { user: req.user || null, history }))
  } catch (error) {
    console.error('❌ assistant:', error)
    return res.status(500).json({ message: 'Trợ lý đang gặp lỗi, bạn thử lại sau nhé.' })
  }
})

export const assistantRouter = router
