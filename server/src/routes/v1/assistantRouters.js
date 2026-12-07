import express from 'express'
import { answerQuestion, STARTER_QUESTIONS } from '~/services/assistantService'

// Trợ lý Doc Forum: khách cũng hỏi được (chỉ về cách dùng trang), không lưu câu hỏi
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

// GET /v1/assistant — câu hỏi gợi ý ban đầu
router.get('/', (req, res) => res.json({ starters: STARTER_QUESTIONS }))

// POST /v1/assistant/ask { question }
router.post('/ask', rateLimit, (req, res) => {
  const question = String(req.body?.question || '').trim()
  if (!question) return res.status(400).json({ message: 'Hãy nhập câu hỏi.' })
  if (question.length > 500) return res.status(400).json({ message: 'Câu hỏi dài quá 500 ký tự, hãy viết ngắn gọn hơn.' })
  return res.json(answerQuestion(question))
})

export const assistantRouter = router
