// Hàng chờ duyệt bài (giai đoạn 2, duyệt theo rủi ro). Gắn vào /v1/admin nên đã qua verifyFirebaseToken + requireAdmin.
//   GET  /moderation?status=pending|hidden|rejected  — bài kèm cờ rủi ro, bác sĩ, người viết, báo cáo, lịch sử
//   POST /moderation/:id/approve                      — đăng / hiện lại bài
//   POST /moderation/:id/reject { reason, message }   — từ chối, gửi lý do cho người viết (họ sửa được để gửi lại)
//   POST /moderation/bulk { ids, action, reason?, message? }
import express from 'express'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb.js'
import { env } from '~/config/environment'
import { PostModel, PUBLIC_POST, kindOf, statusOf } from '~/models/postModel'
import { DoctorModel } from '~/models/doctorModel'
import { ReportModel } from '~/models/reportModel'
import { REJECT_REASONS, historyEntry } from '~/services/moderationService'
import { notify, snippet } from '~/services/notificationService'
import { emitToAdmins } from '~/sockets/realtime'
import { announceToFriends } from '~/controllers/createPost'
import { llmEnabled, llmInfo } from '~/rag/llmClient'
import { backfillPrecedents, indexDecision, indexGuide, indexPosts, indexRules } from '~/rag/indexer'
import { postIndexEnabled, postIndexState } from '~/rag/postIndex'
import { AI_LABEL, reviewPost } from '~/rag/reviewer'
import { queueState } from '~/rag/queue'
import { countByKind, vectorMode } from '~/rag/vectorStore'

const router = express.Router()
const db = () => GET_DB()
const QUEUES = ['pending', 'hidden', 'rejected']
const AI_DISABLED = 'Lớp AI đang tắt: chưa cấu hình nhà cung cấp (GEMINI_API_KEY, LLM_PROVIDER=ollama hoặc OPENAI_API_KEY) hoặc LLM_REVIEW=off.'
const titleOf = (post) => snippet(post?.title || post?.content || 'bài viết', 50)
const ACTION_LABEL = {
  held: 'Vào hàng chờ',
  published: 'Đăng ngay',
  approved: 'Duyệt',
  rejected: 'Từ chối',
  resubmitted: 'Sửa và gửi lại',
  auto_hidden: 'Tự ẩn vì báo cáo',
  ai_held: 'AI giữ lại'
}

// Gợi ý của AI cho quản trị viên (không gửi số token / ngữ cảnh thô ra client)
const shapeAi = (ai) => {
  if (!ai?.status) return null
  if (ai.status !== 'done') return { status: ai.status, error: ai.error || null, at: ai.at || ai.queuedAt || null }
  return {
    status: 'done',
    recommendation: ai.recommendation,
    recommendationLabel: AI_LABEL[ai.recommendation],
    risk: ai.risk,
    riskLabel: AI_LABEL[ai.risk],
    reasonCode: ai.reasonCode,
    reasonLabel: ai.reasonLabel,
    summary: ai.summary,
    issues: ai.issues || [],
    authorMessage: ai.authorMessage || '',
    citedRules: ai.citedRules || [],
    citedPrecedents: ai.citedPrecedents || [],
    model: ai.model,
    at: ai.at
  }
}

const shapePost = (p, { doctors, users, published, reports }) => {
  const doctor = p.doctorId ? doctors.get(String(p.doctorId)) : null
  const authorId = String(p.author?._id || '')
  const user = users.get(authorId)
  return {
    _id: String(p._id),
    kind: kindOf(p),
    status: statusOf(p),
    title: p.title || '',
    content: p.content || '',
    imageUrl: p.imageUrl || '',
    rating: p.rating ?? null,
    tags: p.tags || [],
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    flags: p.moderation?.flags || [],
    reason: p.moderation?.reason || null,
    reasonLabel: REJECT_REASONS[p.moderation?.reason] || null,
    message: p.moderation?.message || '',
    history: (p.moderation?.history || []).map((h) => ({ ...h, label: ACTION_LABEL[h.action] || h.action })),
    reports: reports[String(p._id)] || 0,
    ai: shapeAi(p.moderation?.ai),
    doctor: p.doctorId
      ? {
        _id: String(p.doctorId),
        name: doctor?.doctor || p.doctor,
        title: doctor?.title || '',
        workplace: doctor?.workplace || p.workplace || '',
        specialty: doctor?.specialty || '',
        verification: doctor?.verification || 'pending',
        origin: doctor?.origin || null,
        sources: (doctor?.sources || []).map((s) => ({ label: s.label, url: s.url })),
        sourceUrl: doctor?.sourceUrl || ''
      }
      : null,
    author: {
      _id: authorId,
      name: p.author?.name || 'Người dùng',
      avatar: p.author?.avatar || '',
      joinedAt: user?.createdAt || null,
      banned: Boolean(user?.banned),
      publishedPosts: published[authorId] || 0
    }
  }
}

const queueCounts = async () => {
  const rows = await db()
    .collection('posts')
    .aggregate([{ $match: { status: { $in: QUEUES } } }, { $group: { _id: '$status', count: { $sum: 1 } } }])
    .toArray()
  return Object.fromEntries(QUEUES.map((q) => [q, rows.find((r) => r._id === q)?.count || 0]))
}

// GET /v1/admin/moderation/counts — số bài từng hàng (ô đếm trên thanh quản trị)
router.get('/moderation/counts', async (req, res) => {
  try {
    return res.json({ counts: await queueCounts() })
  } catch (error) {
    console.error('❌ admin moderation counts:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// GET /v1/admin/moderation
router.get('/moderation', async (req, res) => {
  try {
    const status = QUEUES.includes(req.query.status) ? req.query.status : 'pending'
    const posts = await db()
      .collection('posts')
      .find({ status })
      // Hàng chờ: bài cũ nhất trước (ai gửi trước được duyệt trước); các tab khác: mới nhất trước
      .sort({ createdAt: status === 'pending' ? 1 : -1 })
      .limit(200)
      .toArray()

    const doctorIds = [
      ...new Set(
        posts
          .map((p) => p.doctorId)
          .filter(Boolean)
          .map(String)
      )
    ].map((id) => new ObjectId(id))
    const authorIds = [...new Set(posts.map((p) => String(p.author?._id || '')).filter((id) => ObjectId.isValid(id)))]
    const [doctorRows, userRows, publishedRows, reports, counts] = await Promise.all([
      doctorIds.length
        ? db()
          .collection('doctors')
          .find({ _id: { $in: doctorIds } })
          .toArray()
        : [],
      authorIds.length
        ? db()
          .collection('users')
          .find({ _id: { $in: authorIds.map((id) => new ObjectId(id)) } }, { projection: { createdAt: 1, banned: 1 } })
          .toArray()
        : [],
      authorIds.length
        ? db()
          .collection('posts')
          .aggregate([{ $match: { 'author._id': { $in: authorIds }, ...PUBLIC_POST } }, { $group: { _id: { $toString: '$author._id' }, count: { $sum: 1 } } }])
          .toArray()
        : [],
      ReportModel.openCounts(),
      queueCounts()
    ])

    const ctx = {
      doctors: new Map(doctorRows.map((d) => [String(d._id), d])),
      users: new Map(userRows.map((u) => [String(u._id), u])),
      published: Object.fromEntries(publishedRows.map((r) => [r._id, r.count])),
      reports
    }
    return res.json({
      status,
      mode: env.MODERATION_MODE,
      aiEnabled: llmEnabled(),
      reportThreshold: env.REPORT_HIDE_THRESHOLD,
      counts,
      reasons: REJECT_REASONS,
      posts: posts.map((p) => shapePost(p, ctx))
    })
  } catch (error) {
    console.error('❌ admin moderation list:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải hàng chờ duyệt.' })
  }
})

class ModerationError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const loadPost = async (id) => {
  if (!ObjectId.isValid(String(id))) throw new ModerationError(400, 'ID bài viết không hợp lệ.')
  const post = await db()
    .collection('posts')
    .findOne({ _id: new ObjectId(String(id)) })
  if (!post) throw new ModerationError(404, 'Bài viết không tồn tại hoặc đã bị xoá.')
  return post
}

// Đóng các báo cáo đang mở của bài và báo kết quả cho người đã báo cáo
const closeReports = async (post, resolution, admin) => {
  const _id = post._id
  const reporters = await ReportModel.resolveByPost(_id, resolution)
  await db()
    .collection('contacts')
    .updateMany({ topic: 'report_post', postId: _id, status: { $ne: 'resolved' } }, { $set: { status: 'resolved', updatedAt: new Date(), unreadForUser: true } })
  if (!reporters.length) return
  await notify(
    reporters.map((r) => ({
      userId: r._id,
      type: 'report_result',
      ...(resolution === 'dismissed' ? { postId: _id } : {}),
      message:
        resolution === 'dismissed'
          ? `Quản trị viên đã xem báo cáo của bạn về bài “${titleOf(post)}” và quyết định giữ lại bài. Cảm ơn bạn đã báo.`
          : `Bài viết “${titleOf(post)}” bạn báo cáo đã được quản trị viên ẩn khỏi diễn đàn. Cảm ơn bạn đã giúp diễn đàn chính xác hơn.`
    })),
    admin
  )
  emitToAdmins('reports:changed', { postId: String(_id) })
}

async function approveOne(id, admin) {
  const post = await loadPost(id)
  const before = statusOf(post)
  if (before === 'published') return { _id: String(post._id), status: 'published', skipped: true }

  await PostModel.setStatus(post._id, 'published', {
    entry: historyEntry('approved', admin),
    extra: {
      ...(post.publishedAt ? {} : { publishedAt: new Date() }),
      'moderation.reviewedBy': { _id: String(admin._id), name: admin.name },
      'moderation.reviewedAt': new Date(),
      'moderation.reason': null,
      'moderation.message': null
    }
  })
  if (kindOf(post) === 'review') await DoctorModel.syncForPost(post)
  if (before === 'hidden') await closeReports(post, 'dismissed', admin)
  // Quyết định này thành án lệ cho lớp AI (chạy nền)
  indexDecision(post, { action: 'approved' })

  await notify(
    [
      {
        userId: post.author?._id,
        type: 'post_approved',
        postId: post._id,
        message: before === 'hidden' ? `Bài “${titleOf(post)}” đã hiện lại sau khi quản trị viên xem các báo cáo.` : `Bài “${titleOf(post)}” đã được duyệt và hiện trên diễn đàn.`
      }
    ],
    admin
  )
  // Lần đầu bài được công khai: báo bạn bè của người viết như khi đăng bình thường
  if (!post.publishedAt && post.author?._id) await announceToFriends(post, post._id, post.author)
  return { _id: String(post._id), status: 'published' }
}

async function rejectOne(id, admin, { reason, message }) {
  if (!REJECT_REASONS[reason]) throw new ModerationError(400, 'Hãy chọn lý do từ chối.')
  const note = String(message || '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, 500)
  if (reason === 'other' && note.length < 10) throw new ModerationError(400, 'Lý do khác: hãy viết lời nhắn cho người viết (ít nhất 10 ký tự).')
  const post = await loadPost(id)
  const before = statusOf(post)
  if (before === 'rejected') return { _id: String(post._id), status: 'rejected', skipped: true }

  await PostModel.setStatus(post._id, 'rejected', {
    entry: historyEntry('rejected', admin, { reason, message: note }),
    extra: {
      'moderation.reviewedBy': { _id: String(admin._id), name: admin.name },
      'moderation.reviewedAt': new Date(),
      'moderation.reason': reason,
      'moderation.message': note
    }
  })
  if (kindOf(post) === 'review' && before === 'published') await DoctorModel.syncForPost(post)
  await closeReports(post, 'removed', admin)
  indexDecision({ ...post, moderation: { ...post.moderation, reason, message: note } }, { action: 'rejected', reason, message: note })

  await notify(
    [
      {
        userId: post.author?._id,
        type: 'post_rejected',
        postId: post._id,
        message: `Bài “${titleOf(post)}” chưa được đăng. Lý do: ${REJECT_REASONS[reason].toLowerCase()}${note ? ` (${snippet(note, 120)})` : ''}. Bạn có thể sửa bài để gửi duyệt lại.`
      }
    ],
    admin
  )
  return { _id: String(post._id), status: 'rejected' }
}

const handle = (fn) => async (req, res) => {
  try {
    const result = await fn(req)
    emitToAdmins('moderation:changed', {})
    return res.json(result)
  } catch (error) {
    if (error instanceof ModerationError) return res.status(error.status).json({ message: error.message })
    console.error('❌ admin moderation:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi duyệt bài.' })
  }
}

router.post(
  '/moderation/bulk',
  handle(async (req) => {
    const ids = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(String))].slice(0, 100)
    const action = req.body?.action
    if (!ids.length) throw new ModerationError(400, 'Chưa chọn bài nào.')
    if (!['approve', 'reject'].includes(action)) throw new ModerationError(400, 'Thao tác không hợp lệ.')
    if (action === 'reject' && !REJECT_REASONS[req.body?.reason]) throw new ModerationError(400, 'Hãy chọn lý do từ chối.')
    const results = []
    for (const id of ids) {
      try {
        results.push(action === 'approve' ? await approveOne(id, req.user) : await rejectOne(id, req.user, req.body))
      } catch (error) {
        results.push({ _id: id, error: error.message })
      }
    }
    const done = results.filter((r) => !r.error && !r.skipped).length
    return { results, message: `${action === 'approve' ? 'Đã duyệt' : 'Đã từ chối'} ${done}/${ids.length} bài.` }
  })
)

// GET /v1/admin/moderation/ai — trạng thái lớp AI: bật / tắt, model, kho tri thức, hàng đợi
router.get('/moderation/ai', async (req, res) => {
  try {
    return res.json({
      enabled: llmEnabled(),
      mode: env.LLM_REVIEW,
      ...llmInfo(),
      vectorSearch: vectorMode(),
      knowledge: await countByKind(),
      queue: queueState(),
      posts: postIndexState()
    })
  } catch (error) {
    console.error('❌ admin ai status:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// POST /v1/admin/moderation/ai/reindex — nạp lại quy tắc (guidelines.md), hướng dẫn cho trợ lý (siteGuide.js), án lệ và bài viết công khai vào kho vector
router.post(
  '/moderation/ai/reindex',
  handle(async () => {
    if (!llmEnabled()) throw new ModerationError(400, AI_DISABLED)
    const rules = await indexRules()
    const guide = await indexGuide()
    const precedents = await backfillPrecedents()
    const posts = postIndexEnabled() ? await indexPosts() : null
    return {
      rules,
      guide,
      precedents,
      posts,
      message: `Đã cập nhật kho tri thức: ${rules.total} mục quy tắc (${rules.embedded} mục mới / sửa), ${guide.total} mục hướng dẫn cho trợ lý, ${precedents.total} án lệ${posts ? `, ${posts.total} bài viết công khai (${posts.embedded} bài mới / sửa, gỡ ${posts.removed} bài)` : ''}.`
    }
  })
)

// POST /v1/admin/moderation/:id/ai — chạy lại phân tích AI cho một bài (chờ kết quả)
router.post(
  '/moderation/:id/ai',
  handle(async (req) => {
    if (!llmEnabled()) throw new ModerationError(400, AI_DISABLED)
    const post = await loadPost(req.params.id)
    const ai = await reviewPost(post._id, { trigger: 'manual' })
    if (ai?.status === 'error') throw new ModerationError(502, `AI chưa phân tích được: ${ai.error}`)
    return { ai: shapeAi(ai), message: 'AI đã phân tích xong.' }
  })
)

router.post(
  '/moderation/:id/approve',
  handle(async (req) => ({ ...(await approveOne(req.params.id, req.user)), message: 'Đã duyệt bài, bài hiện trên diễn đàn.' }))
)

router.post(
  '/moderation/:id/reject',
  handle(async (req) => ({ ...(await rejectOne(req.params.id, req.user, req.body || {})), message: 'Đã từ chối bài và báo cho người viết.' }))
)

export const adminModerationRouter = router
