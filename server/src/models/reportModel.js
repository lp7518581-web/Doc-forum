import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

// Báo cáo bài viết (cả bài đánh giá và bài thảo luận), gửi ngay trên bài.
// Mỗi người chỉ báo cáo một bài một lần. status: open → resolved (resolution: removed | dismissed).
const COLLECTION = 'post_reports'
export const REPORT_REASONS = ['wrong_info', 'offensive', 'spam', 'personal_info', 'dangerous', 'other']

const col = () => GET_DB().collection(COLLECTION)
const toId = (value) => new ObjectId(String(value))

const shape = (r) => ({
  _id: String(r._id),
  postId: String(r.postId),
  reporter: { _id: String(r.reporter._id), name: r.reporter.name, avatar: r.reporter.avatar || '' },
  reason: r.reason,
  detail: r.detail || '',
  status: r.status,
  resolution: r.resolution || null,
  createdAt: r.createdAt,
  resolvedAt: r.resolvedAt || null
})

export const ReportModel = {
  async findByReporter(postId, userId) {
    const r = await col().findOne({ postId: toId(postId), 'reporter._id': toId(userId) })
    return r ? shape(r) : null
  },

  async create({ postId, reporter, reason, detail }) {
    if (await this.findByReporter(postId, reporter._id)) throw new Error('DUPLICATE')
    const doc = {
      postId: toId(postId),
      reporter: { _id: toId(reporter._id), name: reporter.name, avatar: reporter.avatar || '' },
      reason,
      detail,
      status: 'open',
      createdAt: new Date()
    }
    const { insertedId } = await col().insertOne(doc)
    return shape({ ...doc, _id: insertedId })
  },

  // { postId: số báo cáo đang mở } cho bảng quản trị
  async openCounts() {
    const rows = await col()
      .aggregate([{ $match: { status: 'open' } }, { $group: { _id: '$postId', count: { $sum: 1 } } }])
      .toArray()
    return Object.fromEntries(rows.map((r) => [String(r._id), r.count]))
  },

  async countOpen(postId) {
    return col().countDocuments({ postId: toId(postId), status: 'open' })
  },

  async listByPost(postId) {
    const rows = await col().find({ postId: toId(postId) }).sort({ createdAt: -1 }).toArray()
    return rows.map(shape)
  },

  // Đóng mọi báo cáo đang mở của một bài; trả về người đã báo cáo để gửi thông báo kết quả
  async resolveByPost(postId, resolution) {
    const open = await col().find({ postId: toId(postId), status: 'open' }).toArray()
    if (!open.length) return []
    await col().updateMany({ postId: toId(postId), status: 'open' }, { $set: { status: 'resolved', resolution, resolvedAt: new Date() } })
    return open.map((r) => r.reporter)
  }
}
