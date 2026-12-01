import express from 'express'
import { requireAdmin, verifyFirebaseToken } from '~/middlewares/firebaseAuth'
import { CONTACT_STATUSES, CONTACT_TOPICS, ContactModel } from '~/models/contactModel'
import { UserModel } from '~/models/user'
import { env } from '~/config/environment.js'
import { notify, snippet } from '~/services/notificationService'
import { emitToAdmins, emitToUser } from '~/sockets/realtime'

const router = express.Router()
router.use(verifyFirebaseToken)

const STATUS_LABEL = { new: 'Mới', in_progress: 'Đang xử lý', resolved: 'Đã xong' }
const clean = (value, max) => String(value || '').replace(/\r\n/g, '\n').trim().slice(0, max)

// Người dùng xem được yêu cầu của mình; quản trị viên xem được tất cả
const canSee = (ticket, user) => ticket && (user.isAdmin || ticket.userId === String(user._id))

// Báo cho các quản trị viên (lưu thông báo + đẩy realtime)
const notifyAdmins = async (items, fromUser) => {
  if (!env.ADMIN_EMAILS.length) return
  const admins = await UserModel.findManyByEmails(env.ADMIN_EMAILS)
  await notify(
    admins.map((a) => ({ ...items, userId: a._id })),
    fromUser
  )
}

// Báo cho hai phía làm mới danh sách
const broadcast = (ticket) => {
  emitToAdmins('contacts:changed', { _id: ticket._id })
  emitToUser(ticket.userId, 'contacts:changed', { _id: ticket._id })
}

// POST /v1/contacts — gửi yêu cầu mới cho quản trị viên
router.post('/', async (req, res) => {
  try {
    const topic = CONTACT_TOPICS.includes(req.body.topic) ? req.body.topic : 'other'
    const subject = clean(req.body.subject, 120)
    const message = clean(req.body.message, 4000)
    if (subject.length < 3) return res.status(400).json({ message: 'Tiêu đề cần ít nhất 3 ký tự.' })
    if (message.length < 10) return res.status(400).json({ message: 'Nội dung cần ít nhất 10 ký tự.' })

    const ticket = await ContactModel.create({ user: req.user, topic, subject, message, postId: req.body.postId })
    await notifyAdmins(
      { type: 'contact_new', link: `/admin/yeu-cau?ticket=${ticket._id}`, message: `${req.user.name} gửi yêu cầu liên hệ: “${snippet(subject, 50)}”` },
      req.user
    )
    broadcast(ticket)
    return res.status(201).json({ ticket })
  } catch (error) {
    console.error('❌ Lỗi gửi liên hệ:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi gửi liên hệ.' })
  }
})

// GET /v1/contacts/mine — yêu cầu của chính mình
router.get('/mine', async (req, res) => {
  try {
    return res.json({ tickets: await ContactModel.listByUser(req.user._id) })
  } catch (error) {
    console.error('❌ Lỗi tải liên hệ:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// GET /v1/contacts?status= — hộp thư của quản trị viên, kèm số lượng theo trạng thái
router.get('/', requireAdmin, async (req, res) => {
  try {
    const [tickets, counts] = await Promise.all([ContactModel.listAll({ status: req.query.status }), ContactModel.countByStatus()])
    return res.json({ tickets, counts })
  } catch (error) {
    console.error('❌ Lỗi tải hộp thư quản trị:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// GET /v1/contacts/:id — một cuộc trao đổi; mở ra thì đánh dấu đã đọc cho phía đang xem
router.get('/:id', async (req, res) => {
  try {
    const ticket = await ContactModel.findById(req.params.id)
    if (!canSee(ticket, req.user)) return res.status(404).json({ message: 'Không tìm thấy yêu cầu liên hệ.' })
    const side = req.user.isAdmin && ticket.userId !== String(req.user._id) ? 'admin' : 'user'
    await ContactModel.markRead(ticket._id, side)
    return res.json({ ticket: { ...ticket, [side === 'admin' ? 'unreadForAdmin' : 'unreadForUser']: false } })
  } catch (error) {
    console.error('❌ Lỗi tải liên hệ:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// POST /v1/contacts/:id/replies — người gửi hoặc quản trị viên trả lời
router.post('/:id/replies', async (req, res) => {
  try {
    const ticket = await ContactModel.findById(req.params.id)
    if (!canSee(ticket, req.user)) return res.status(404).json({ message: 'Không tìm thấy yêu cầu liên hệ.' })
    const content = clean(req.body.content, 4000)
    if (!content) return res.status(400).json({ message: 'Nội dung trả lời không được để trống.' })

    const fromAdmin = req.user.isAdmin && ticket.userId !== String(req.user._id)
    let updated = await ContactModel.addReply(ticket._id, { fromAdmin, authorName: req.user.name, content })
    if (fromAdmin && updated.status === 'new') updated = await ContactModel.setStatus(ticket._id, 'in_progress')

    if (fromAdmin) {
      await notify(
        [{ userId: ticket.userId, type: 'contact_reply', link: `/lien-he?ticket=${ticket._id}`, message: `Quản trị viên đã trả lời yêu cầu “${snippet(ticket.subject, 50)}”: “${snippet(content)}”` }],
        req.user
      )
    } else {
      await notifyAdmins(
        { type: 'contact_reply', link: `/admin/yeu-cau?ticket=${ticket._id}`, message: `${req.user.name} trả lời trong yêu cầu “${snippet(ticket.subject, 50)}”` },
        req.user
      )
    }
    broadcast(updated)
    return res.status(201).json({ ticket: updated })
  } catch (error) {
    console.error('❌ Lỗi trả lời liên hệ:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi trả lời.' })
  }
})

// PATCH /v1/contacts/:id/status — quản trị viên đổi trạng thái
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body
    if (!CONTACT_STATUSES.includes(status)) return res.status(400).json({ message: 'Trạng thái không hợp lệ.' })
    const ticket = await ContactModel.findById(req.params.id)
    if (!ticket) return res.status(404).json({ message: 'Không tìm thấy yêu cầu liên hệ.' })

    const updated = await ContactModel.setStatus(ticket._id, status)
    if (status !== ticket.status) {
      await notify(
        [{ userId: ticket.userId, type: 'contact_status', link: `/lien-he?ticket=${ticket._id}`, message: `Yêu cầu “${snippet(ticket.subject, 50)}” chuyển sang: ${STATUS_LABEL[status]}` }],
        req.user
      )
    }
    broadcast(updated)
    return res.json({ ticket: updated })
  } catch (error) {
    console.error('❌ Lỗi đổi trạng thái liên hệ:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

export const contactRouter = router
