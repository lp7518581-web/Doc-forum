import express from 'express'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb.js'
import { requireAdmin, verifyFirebaseToken } from '~/middlewares/firebaseAuth'
import { DoctorModel } from '~/models/doctorModel'
import { isAdminEmail } from '~/utils/admin'
import { notify, snippet } from '~/services/notificationService'
import { emitToUser } from '~/sockets/realtime'

// API riêng cho trang quản trị: mọi route đều yêu cầu đăng nhập + quyền quản trị viên
const router = express.Router()
router.use(verifyFirebaseToken, requireAdmin)

const db = () => GET_DB()

// GET /v1/admin/posts — mọi bài viết (bản gọn) + số báo cáo chưa xử lý của từng bài
router.get('/posts', async (req, res) => {
  try {
    const [posts, reports] = await Promise.all([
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
              tags: 1,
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
        .aggregate([
          { $match: { topic: 'report_post', postId: { $exists: true }, status: { $ne: 'resolved' } } },
          { $group: { _id: '$postId', count: { $sum: 1 } } }
        ])
        .toArray()
    ])
    const reportMap = Object.fromEntries(reports.map((r) => [String(r._id), r.count]))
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
    await DoctorModel.recompute(post.doctor)
    // Báo cáo về bài này coi như đã xử lý xong
    await db()
      .collection('contacts')
      .updateMany({ topic: 'report_post', postId: _id, status: { $ne: 'resolved' } }, { $set: { status: 'resolved', updatedAt: new Date(), unreadForUser: true } })

    const reason = String(req.body?.reason || '').trim().slice(0, 300)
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

// GET /v1/admin/users — mọi người dùng + số bài, số bạn, quyền và trạng thái khoá
router.get('/users', async (req, res) => {
  try {
    const [users, postCounts] = await Promise.all([
      db()
        .collection('users')
        .find({}, { projection: { name: 1, email: 1, avatar: 1, createdAt: 1, friends: 1, banned: 1, bannedAt: 1, banReason: 1 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db()
        .collection('posts')
        .aggregate([{ $group: { _id: { $toString: '$author._id' }, count: { $sum: 1 } } }])
        .toArray()
    ])
    const postMap = Object.fromEntries(postCounts.map((p) => [p._id, p.count]))
    return res.json({
      users: users.map((u) => ({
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
    const reason = String(req.body?.reason || '').trim().slice(0, 300)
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
