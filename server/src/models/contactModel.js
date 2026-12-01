import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const CONTACT_COLLECTION = 'contacts'

export const CONTACT_TOPICS = ['feedback', 'report_post', 'bug', 'account', 'other']
export const CONTACT_STATUSES = ['new', 'in_progress', 'resolved']

const col = () => GET_DB().collection(CONTACT_COLLECTION)

// Chuẩn hoá ObjectId → chuỗi để client so sánh dễ dàng
const serialize = (ticket) =>
  ticket && {
    ...ticket,
    _id: String(ticket._id),
    userId: String(ticket.userId),
    postId: ticket.postId ? String(ticket.postId) : undefined,
    replies: (ticket.replies || []).map((r) => ({ ...r, _id: String(r._id) }))
  }

/**
 * Một yêu cầu liên hệ = một cuộc trao đổi giữa người dùng và quản trị viên.
 * { userId, user: { name, email, avatar }, topic, subject, message, postId?,
 *   status: new | in_progress | resolved, replies: [{ _id, fromAdmin, authorName, content, createdAt }],
 *   unreadForUser, unreadForAdmin, createdAt, updatedAt }
 */
export const ContactModel = {
  async create({ user, topic, subject, message, postId }) {
    const now = new Date()
    const doc = {
      userId: new ObjectId(String(user._id)),
      user: { name: user.name, email: user.email, avatar: user.avatar || '' },
      topic,
      subject,
      message,
      status: 'new',
      replies: [],
      unreadForUser: false,
      unreadForAdmin: true,
      createdAt: now,
      updatedAt: now
    }
    if (postId && ObjectId.isValid(postId)) doc.postId = new ObjectId(String(postId))
    const result = await col().insertOne(doc)
    return serialize({ ...doc, _id: result.insertedId })
  },

  async findById(id) {
    if (!ObjectId.isValid(id)) return null
    return serialize(await col().findOne({ _id: new ObjectId(String(id)) }))
  },

  async listByUser(userId) {
    const rows = await col()
      .find({ userId: new ObjectId(String(userId)) })
      .sort({ updatedAt: -1 })
      .limit(50)
      .toArray()
    return rows.map(serialize)
  },

  async listAll({ status } = {}) {
    const filter = CONTACT_STATUSES.includes(status) ? { status } : {}
    const rows = await col().find(filter).sort({ updatedAt: -1 }).limit(200).toArray()
    return rows.map(serialize)
  },

  async countByStatus() {
    const rows = await col()
      .aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
      .toArray()
    const counts = { new: 0, in_progress: 0, resolved: 0 }
    rows.forEach((r) => {
      if (r._id in counts) counts[r._id] = r.count
    })
    return counts
  },

  async addReply(id, { fromAdmin, authorName, content }) {
    const reply = { _id: new ObjectId(), fromAdmin: Boolean(fromAdmin), authorName, content, createdAt: new Date() }
    const set = { updatedAt: reply.createdAt }
    if (fromAdmin) {
      set.unreadForUser = true
      set.unreadForAdmin = false
    } else {
      set.unreadForAdmin = true
      set.unreadForUser = false
    }
    const updated = await col().findOneAndUpdate(
      { _id: new ObjectId(String(id)) },
      { $push: { replies: reply }, $set: set },
      { returnDocument: 'after' }
    )
    return serialize(updated)
  },

  async setStatus(id, status) {
    const updated = await col().findOneAndUpdate(
      { _id: new ObjectId(String(id)) },
      { $set: { status, updatedAt: new Date(), unreadForUser: true } },
      { returnDocument: 'after' }
    )
    return serialize(updated)
  },

  async markRead(id, side) {
    const field = side === 'admin' ? 'unreadForAdmin' : 'unreadForUser'
    await col().updateOne({ _id: new ObjectId(String(id)) }, { $set: { [field]: false } })
  }
}
