import express from 'express'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb.js'
import { requireAdmin, verifyFirebaseToken } from '~/middlewares/firebaseAuth'
import { DoctorModel } from '~/models/doctorModel'
import { ReportModel } from '~/models/reportModel'
import { isAdminEmail } from '~/utils/admin'
import { notify, snippet } from '~/services/notificationService'
import { postChanged } from '~/services/postChanges'
import { emitToUser } from '~/sockets/realtime'
import { adminDirectoryRouter } from './adminDirectoryRouters.js'
import { adminModerationRouter } from './adminModerationRouters.js'
import { adminDoctorAccountRouter } from './adminDoctorAccountRouters.js'
import { adminKnowledgeRouter } from './adminKnowledgeRouters.js'
import { DOCTOR_EMAIL_DOMAIN, DOCTOR_ROLE } from '~/services/doctorAccountService'

// API riêng cho trang quản trị: mọi route đều yêu cầu đăng nhập + quyền quản trị viên
const router = express.Router()
router.use(verifyFirebaseToken, requireAdmin)
// Danh bạ bác sĩ, bệnh viện: /directory, /doctors/*, /facilities/*
router.use(adminDirectoryRouter)
// Hàng chờ duyệt bài: /moderation, /moderation/:id/approve|reject, /moderation/bulk
router.use(adminModerationRouter)
// Tài khoản bác sĩ: /doctor-accounts/*, /doctors/:id/own-photo
router.use(adminDoctorAccountRouter)
// Kho tri thức của trợ lý (RAG): /knowledge, /knowledge/sync
router.use(adminKnowledgeRouter)

const db = () => GET_DB()

// GET /v1/admin/posts — mọi bài viết (bản gọn) + số báo cáo chưa xử lý của từng bài
router.get('/posts', async (req, res) => {
  try {
    const [posts, reports, postReports] = await Promise.all([
      db()
        .collection('posts')
        .aggregate([
          { $sort: { createdAt: -1 } },
          {
            $project: {
              title: 1,
              doctor: 1,
              workplace: 1,
              city: 1,
              rating: 1,
              kind: 1,
              tags: 1,
              status: 1,
              createdAt: 1,
              author: 1,
              likesCount: { $size: { $ifNull: ['$likes', []] } },
              commentsCount: { $size: { $ifNull: ['$comments', []] } }
            }
          }
        ])
        .toArray(),
      db()
        .collection('contacts')
        .aggregate([{ $match: { topic: 'report_post', postId: { $exists: true }, status: { $ne: 'resolved' } } }, { $group: { _id: '$postId', count: { $sum: 1 } } }])
        .toArray(),
      ReportModel.openCounts()
    ])
    // Báo cáo gửi ngay trên bài (post_reports) + báo cáo cũ gửi qua trang Liên hệ
    const reportMap = { ...postReports }
    reports.forEach((r) => (reportMap[String(r._id)] = (reportMap[String(r._id)] || 0) + r.count))
    return res.json({
      posts: posts.map((p) => ({
        ...p,
        _id: String(p._id),
        author: p.author ? { ...p.author, _id: String(p.author._id) } : null,
        reports: reportMap[String(p._id)] || 0
      }))
    })
  } catch (error) {
    console.error('❌ admin posts:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải bài viết.' })
  }
})

// DELETE /v1/admin/posts/:id — gỡ bài (bất kể tác giả), báo cho tác giả kèm lý do
router.delete('/posts/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID bài viết không hợp lệ.' })
    const _id = new ObjectId(req.params.id)
    const post = await db().collection('posts').findOne({ _id })
    if (!post) return res.status(404).json({ message: 'Bài viết không tồn tại.' })

    await db().collection('posts').deleteOne({ _id })
    postChanged(_id)
    if (post.kind !== 'discussion') await DoctorModel.syncForPost(post)
    // Báo cáo về bài này coi như đã xử lý xong; người báo cáo được báo kết quả
    await db()
      .collection('contacts')
      .updateMany({ topic: 'report_post', postId: _id, status: { $ne: 'resolved' } }, { $set: { status: 'resolved', updatedAt: new Date(), unreadForUser: true } })
    const reporters = await ReportModel.resolveByPost(_id, 'removed')
    await notify(
      reporters.map((r) => ({
        userId: r._id,
        type: 'report_result',
        message: `Bài viết “${snippet(post.title, 50)}” bạn báo cáo đã được quản trị viên gỡ. Cảm ơn bạn đã giúp diễn đàn chính xác hơn.`
      })),
      req.user
    )

    const reason = String(req.body?.reason || '')
      .trim()
      .slice(0, 300)
    if (post.author?._id) {
      await notify(
        [
          {
            userId: post.author._id,
            type: 'post_removed',
            link: '/lien-he',
            message: `Quản trị viên đã gỡ bài viết “${snippet(post.title, 50)}”${reason ? `. Lý do: ${reason}` : ''}. Nếu bạn thấy chưa đúng, hãy liên hệ quản trị viên.`
          }
        ],
        req.user
      )
    }
    return res.json({ message: 'Đã gỡ bài viết.' })
  } catch (error) {
    console.error('❌ admin delete post:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi gỡ bài viết.' })
  }
})

// GET /v1/admin/posts/:id/reports — mọi báo cáo về một bài (gửi trên bài + gửi qua Liên hệ trước đây)
router.get('/posts/:id/reports', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID bài viết không hợp lệ.' })
    const _id = new ObjectId(req.params.id)
    const [reports, tickets] = await Promise.all([
      ReportModel.listByPost(_id),
      db().collection('contacts').find({ topic: 'report_post', postId: _id }).sort({ createdAt: -1 }).toArray()
    ])
    const legacy = tickets.map((t) => ({
      _id: String(t._id),
      postId: String(t.postId),
      reporter: { _id: String(t.userId), name: t.user?.name || 'Người dùng', avatar: t.user?.avatar || '' },
      reason: 'contact',
      detail: [t.subject, t.message].filter(Boolean).join(': '),
      status: t.status === 'resolved' ? 'resolved' : 'open',
      createdAt: t.createdAt,
      ticketId: String(t._id)
    }))
    return res.json({ reports: [...reports, ...legacy].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) })
  } catch (error) {
    console.error('❌ admin post reports:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải báo cáo.' })
  }
})

// POST /v1/admin/posts/:id/reports/dismiss — xem xong, giữ bài: đóng báo cáo và báo cho người đã báo cáo
router.post('/posts/:id/reports/dismiss', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID bài viết không hợp lệ.' })
    const _id = new ObjectId(req.params.id)
    const post = await db()
      .collection('posts')
      .findOne({ _id }, { projection: { title: 1 } })
    const reporters = await ReportModel.resolveByPost(_id, 'dismissed')
    await db()
      .collection('contacts')
      .updateMany({ topic: 'report_post', postId: _id, status: { $ne: 'resolved' } }, { $set: { status: 'resolved', updatedAt: new Date(), unreadForUser: true } })
    await notify(
      reporters.map((r) => ({
        userId: r._id,
        type: 'report_result',
        postId: _id,
        message: `Quản trị viên đã xem báo cáo của bạn về bài “${snippet(post?.title || 'bài viết', 50)}” và quyết định giữ lại bài. Cảm ơn bạn đã báo.`
      })),
      req.user
    )
    return res.json({ message: 'Đã đóng các báo cáo, bài viết được giữ lại.' })
  } catch (error) {
    console.error('❌ admin dismiss reports:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

// GET /v1/admin/users — mọi người dùng + số bài, số bạn, quyền và trạng thái khoá
router.get('/users', async (req, res) => {
  try {
    const [users, postCounts] = await Promise.all([
      db()
        .collection('users')
        .find({}, { projection: { name: 1, email: 1, avatar: 1, createdAt: 1, friends: 1, banned: 1, bannedAt: 1, banReason: 1, role: 1, doctorId: 1, doctorRetiredAt: 1 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db()
        .collection('posts')
        .aggregate([{ $group: { _id: { $toString: '$author._id' }, count: { $sum: 1 } } }])
        .toArray()
    ])
    const postMap = Object.fromEntries(postCounts.map((p) => [p._id, p.count]))
    // Tài khoản bác sĩ (tự tạo, services/doctorAccountService.js): kèm tên đăng nhập + hồ sơ để hiện ở tab Bác sĩ
    const doctorUsers = users.filter((u) => u.role === DOCTOR_ROLE || String(u.email || '').endsWith(`@${DOCTOR_EMAIL_DOMAIN}`))
    const doctorUserIds = doctorUsers.map((u) => u._id)
    const [accounts, doctorDocs] = doctorUserIds.length
      ? await Promise.all([
        db().collection('doctor_accounts').find({ userId: { $in: doctorUserIds } }, { projection: { userId: 1, username: 1, lastLoginAt: 1, tempPassword: 1 } }).toArray(),
        db()
          .collection('doctors')
          .find({ _id: { $in: doctorUsers.map((u) => u.doctorId).filter(Boolean) } }, { projection: { doctor: 1, title: 1, workplace: 1, photoUrl: 1, ownPhotoUrl: 1 } })
          .toArray()
      ])
      : [[], []]
    const accountByUser = new Map(accounts.map((a) => [String(a.userId), a]))
    const doctorById = new Map(doctorDocs.map((d) => [String(d._id), d]))
    const doctorInfo = (u) => {
      const account = accountByUser.get(String(u._id))
      const d = u.doctorId ? doctorById.get(String(u.doctorId)) : null
      return {
        // Tài khoản bác sĩ đã gỡ (hồ sơ bị xoá / gộp): không đăng nhập được nữa, chỉ còn để giữ tên trên bình luận cũ
        retired: !(u.role === DOCTOR_ROLE && u.doctorId),
        username: account?.username || String(u.email || '').split('@')[0],
        usesTempPassword: Boolean(account?.tempPassword),
        lastLoginAt: account?.lastLoginAt || null,
        doctorId: u.doctorId ? String(u.doctorId) : null,
        title: d?.title || '',
        workplace: d?.workplace || '',
        photoUrl: d ? d.ownPhotoUrl || d.photoUrl || '' : '',
        ownPhoto: Boolean(d?.ownPhotoUrl)
      }
    }
    const isDoctorUser = new Set(doctorUserIds.map(String))
    return res.json({
      users: users.map((u) => ({
        kind: isDoctorUser.has(String(u._id)) ? 'doctor' : 'user',
        ...(isDoctorUser.has(String(u._id)) ? { doctor: doctorInfo(u) } : {}),
        _id: String(u._id),
        name: u.name,
        email: u.email,
        avatar: u.avatar || '',
        createdAt: u.createdAt,
        friendsCount: (u.friends || []).length,
        postCount: postMap[String(u._id)] || 0,
        isAdmin: isAdminEmail(u.email),
        banned: Boolean(u.banned),
        bannedAt: u.bannedAt,
        banReason: u.banReason || ''
      }))
    })
  } catch (error) {
    console.error('❌ admin users:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải người dùng.' })
  }
})

// PATCH /v1/admin/users/:id/ban — khoá / mở khoá tài khoản (không khoá quản trị viên)
router.patch('/users/:id/ban', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID người dùng không hợp lệ.' })
    const _id = new ObjectId(req.params.id)
    const target = await db().collection('users').findOne({ _id })
    if (!target) return res.status(404).json({ message: 'Người dùng không tồn tại.' })
    if (isAdminEmail(target.email)) return res.status(400).json({ message: 'Không thể khoá tài khoản quản trị viên.' })

    const banned = Boolean(req.body?.banned)
    const reason = String(req.body?.reason || '')
      .trim()
      .slice(0, 300)
    const update = banned ? { $set: { banned: true, bannedAt: new Date(), banReason: reason } } : { $set: { banned: false }, $unset: { bannedAt: '', banReason: '' } }
    await db().collection('users').updateOne({ _id }, update)

    // Đang online thì báo để client đăng xuất / tải lại
    emitToUser(String(_id), 'account:status', { banned, reason })
    return res.json({ message: banned ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.' })
  } catch (error) {
    console.error('❌ admin ban user:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
})

export const adminRouter = router
