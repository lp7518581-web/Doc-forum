import { ObjectId } from 'mongodb'
import { NotificationModel } from '~/models/notification'
import { emitToUser } from '~/sockets/realtime'
import { UserModel } from '~/models/user'
import { env } from '~/config/environment.js'

const toId = (value) => (value instanceof ObjectId ? value : new ObjectId(String(value)))

// Rút gọn một đoạn chữ để đưa vào câu thông báo
export const snippet = (text = '', max = 60) => {
  const clean = String(text).replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

// Người gửi cho thông báo do hệ thống tự sinh (vd. bài tự tạm ẩn vì nhiều báo cáo): không lộ ai đã báo cáo
export const SYSTEM_SENDER = { _id: null, name: 'Doc Forum', avatar: '' }

/**
 * Lưu thông báo và đẩy ngay tới người nhận đang online.
 * items: [{ userId, type, message, postId?, link? }] — link: đường dẫn trong app mở khi bấm thông báo; fromUser: { _id, name, avatar }
 * Bỏ qua thông báo gửi cho chính mình và người nhận trùng lặp. Không bao giờ ném lỗi:
 * thông báo hỏng không được làm hỏng thao tác chính (thích, bình luận…).
 */
export const notify = async (items, fromUser = SYSTEM_SENDER) => {
  try {
    const seen = new Set()
    const docs = []
    for (const item of items) {
      if (!item?.userId) continue
      const to = String(item.userId)
      const key = `${to}:${item.type}`
      if ((fromUser._id && to === String(fromUser._id)) || seen.has(key)) continue
      seen.add(key)
      const doc = {
        userId: toId(to),
        ...(fromUser._id ? { fromUserId: toId(fromUser._id) } : {}),
        type: item.type,
        message: item.message,
        isRead: false,
        createdAt: new Date()
      }
      if (item.postId) doc.postId = toId(item.postId)
      if (item.link) doc.link = item.link
      docs.push(doc)
    }
    if (!docs.length) return

    const result = await NotificationModel.createMany(docs)
    docs.forEach((doc, i) => {
      emitToUser(doc.userId, 'notification', {
        _id: String(result.insertedIds[i]),
        type: doc.type,
        message: doc.message,
        postId: doc.postId ? String(doc.postId) : undefined,
        link: doc.link,
        isRead: false,
        createdAt: doc.createdAt,
        fromUserInfo: { name: fromUser.name, avatar: fromUser.avatar }
      })
    })
  } catch (error) {
    console.error('❌ Lỗi tạo thông báo:', error)
  }
}

// Báo client tải lại hộp thông báo (vd. có lời mời kết bạn mới, không lưu thành thông báo)
// Gửi cùng một thông báo cho mọi quản trị viên (danh sách email trong ADMIN_EMAILS)
export const notifyAdmins = async (item, fromUser) => {
  if (!env.ADMIN_EMAILS?.length) return
  const admins = await UserModel.findManyByEmails(env.ADMIN_EMAILS)
  await notify(
    admins.map((a) => ({ ...item, userId: a._id })),
    fromUser
  )
}

export const pingInbox = (userId) => emitToUser(userId, 'inbox:refresh', {})
