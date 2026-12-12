// Trợ lý Doc Forum. Thứ tự xử lý:
//   1. Luật an toàn (cấp cứu, hỏi chẩn đoán / thuốc) và chào hỏi: trả lời cố định, không gọi AI
//   2. Trợ lý AI (RAG, src/rag/assistant.js): truy xuất hướng dẫn dùng trang + quy tắc cộng đồng + dữ liệu bác sĩ
//      + trạng thái bài của chính người hỏi, rồi nhờ model (Gemini miễn phí / Ollama / OpenAI) trả lời
//   3. AI tắt, lỗi hoặc hết hạn mức: tra bộ câu hỏi thường gặp theo từ khoá; không thấy thì chuyển quản trị viên
// Định dạng trả về giống nhau ở mọi bước nên giao diện không phải phân biệt.
import { KNOWLEDGE, STARTER_QUESTIONS } from '~/rag/knowledge/siteGuide'
import { answerWithAI, assistantAiEnabled } from '~/rag/assistant'

export { STARTER_QUESTIONS }

// Bỏ dấu, chữ thường, gom khoảng trắng: "Lưu BÀI" → "luu bai"
export const normalize = (text = '') =>
  String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const has = (q, words) => words.some((w) => ` ${q} `.includes(` ${normalize(w)} `))

const ALL_RELATED = KNOWLEDGE.flatMap((k) => k.related)

// Luật an toàn chạy trước mọi thứ: trợ lý không tư vấn y khoa
// Chỉ dùng cụm đủ rõ: bỏ dấu rồi thì "bi ngat" (ngắt / ngất) hay "tu tu" (từ từ / tự tử) bị lẫn
const EMERGENCY = ['cap cuu', 'kho tho', 'ngat xiu', 'lim di', 'bat tinh', 'dot quy', 'dau nguc', 'co giat', 'chay mau nhieu', 'tu sat', 'muon chet', 'ngo doc']
const MEDICAL = [
  'bi benh gi',
  'benh gi',
  'chan doan',
  'uong thuoc',
  'thuoc gi',
  'lieu thuoc',
  'trieu chung',
  'co sao khong',
  'co nguy hiem',
  'nen dieu tri',
  'chua benh',
  'ke don',
  'xet nghiem nay'
]
const GREETING = ['xin chao', 'chao', 'hello', 'hi', 'alo', 'chao ban']
const THANKS = ['cam on', 'thank', 'thanks']

const reply = (source, answer, extra = {}) => ({ source, answer, links: [], suggestions: [], handoff: false, ...extra })

// Luật cố định: trả về câu trả lời hoặc null
function ruleAnswer(q) {
  if (has(q, EMERGENCY)) {
    return reply(
      'rule',
      [
        'Nếu bạn hoặc người bên cạnh đang có dấu hiệu nguy hiểm (khó thở, đau ngực, ngất, co giật, chảy máu nhiều…), hãy gọi cấp cứu 115 hoặc đến cơ sở y tế gần nhất ngay.',
        'Trợ lý chỉ trả lời về cách dùng Doc Forum và không thể hỗ trợ trường hợp khẩn cấp.'
      ],
      { tone: 'warning' }
    )
  }
  if (has(q, MEDICAL)) {
    return reply(
      'rule',
      [
        'Trợ lý không tư vấn hay chẩn đoán bệnh. Hãy hỏi trực tiếp bác sĩ hoặc cơ sở y tế.',
        'Bạn có thể đọc trải nghiệm khám của người khác để chọn bác sĩ, hoặc mở một bài thảo luận để hỏi kinh nghiệm đi khám (không phải chẩn đoán qua mạng).'
      ],
      {
        links: [
          { to: '/forum', label: 'Tìm bác sĩ' },
          { to: '/forum?loai=thao-luan', label: 'Xem thảo luận' }
        ]
      }
    )
  }
  if (q.split(' ').length <= 3 && has(q, THANKS)) {
    return reply('rule', ['Không có gì. Nếu cần gì thêm về Doc Forum, bạn cứ hỏi nhé.'], { suggestions: STARTER_QUESTIONS.slice(0, 3) })
  }
  if (q.split(' ').length <= 3 && has(q, GREETING)) {
    return reply('rule', ['Chào bạn! Mình là trợ lý của Doc Forum, trả lời các câu hỏi về cách dùng trang: đăng bài, điểm bác sĩ, lưu bài, tài khoản, liên hệ quản trị viên…'], {
      suggestions: STARTER_QUESTIONS.slice(0, 4)
    })
  }
  return null
}

// Tra bộ câu hỏi thường gặp theo từ khoá
export function faqAnswer(question) {
  const q = normalize(question)
  // Tra câu hỏi thường gặp: mỗi cụm từ khoá khớp được 1 điểm, cụm dài (nhiều chữ) được thêm điểm
  const scored = KNOWLEDGE.map((k) => ({
    k,
    score: k.keywords.reduce((sum, w) => (has(q, [w]) ? sum + 1 + (w.split(' ').length - 1) * 0.5 : sum), 0)
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  if (scored.length) {
    const best = scored[0].k
    const others = scored.slice(1, 3).map((x) => x.k.related[0] || null)
    const suggestions = [...new Set([...best.related, ...others].filter((s) => s && normalize(s) !== q))].slice(0, 3)
    return reply('faq', best.answer, { links: best.links, suggestions, topic: best.id })
  }

  // Chưa có câu trả lời: chuyển cho quản trị viên
  return reply('none', ['Mình chưa có câu trả lời cho câu hỏi này. Bạn có thể gửi câu hỏi cho quản trị viên, họ sẽ trả lời trên trang Liên hệ.'], {
    handoff: true,
    suggestions: STARTER_QUESTIONS.slice(0, 3)
  })
}

/**
 * Trả lời một câu hỏi. user: người đang đăng nhập (hoặc null); history: vài lượt trước [{ role: 'user' | 'assistant', text }]
 */
export async function answerQuestion(question, { user = null, history = [] } = {}) {
  const fixed = ruleAnswer(normalize(question))
  if (fixed) return fixed
  if (assistantAiEnabled()) {
    try {
      return await answerWithAI(question, { user, history })
    } catch (error) {
      console.error('⚠️  Trợ lý AI lỗi, dùng câu hỏi thường gặp:', error.message)
    }
  }
  return faqAnswer(question)
}

// Câu hỏi gợi ý khi bật AI: thêm câu về bác sĩ và bài của chính mình (trả lời theo từ khoá không làm được)
const AI_STARTERS = [
  'Bác sĩ khoa Nhi ở Hà Nội nào được chấm điểm cao?',
  'Vì sao bài của tôi chưa hiện trên bảng tin?',
  'Làm sao để kể trải nghiệm khám?',
  'Điểm của bác sĩ được tính thế nào?',
  'Bài thảo luận khác bài đánh giá ra sao?',
  'Báo cáo bài viết sai ở đâu?'
]

export const assistantInfo = () => {
  const ai = assistantAiEnabled()
  return { starters: ai ? AI_STARTERS : STARTER_QUESTIONS, ai, topics: KNOWLEDGE.length, related: ALL_RELATED.length }
}
