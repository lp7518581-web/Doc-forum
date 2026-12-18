// Thông tin đăng nhập của tài khoản bác sĩ (collection doctor_accounts). Mỗi bác sĩ trong danh bạ có đúng một tài khoản,
// do hệ thống tự tạo (services/doctorAccountService.js → ensureDoctorAccounts).
//   doctorId: hồ sơ bác sĩ · userId: bản ghi trong users (role 'doctor', doctorId) dùng cho mọi chức năng như người dùng thường
//   username: tên đăng nhập ("bs.nguyenvanan") · passwordHash: "scrypt$<salt>$<hash>"
//   tempPassword: mật khẩu tạm hệ thống cấp, để quản trị viên trao cho bác sĩ. Xoá ngay khi bác sĩ tự đặt mật khẩu mới.
//   passwordChangedAt, lastLoginAt, createdAt
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const col = () => GET_DB().collection('doctor_accounts')
const users = () => GET_DB().collection('users')
const toId = (v) => (v instanceof ObjectId ? v : new ObjectId(String(v)))

let indexes = null

export const DoctorAccountModel = {
  ensureIndexes() {
    indexes ||= Promise.all([col().createIndex({ username: 1 }, { unique: true }), col().createIndex({ doctorId: 1 }, { unique: true }), col().createIndex({ userId: 1 })]).catch(
      (error) => {
        indexes = null
        throw error
      }
    )
    return indexes
  },

  insert(doc) {
    return col().insertOne({ ...doc, createdAt: new Date() })
  },

  findById(id) {
    if (!ObjectId.isValid(String(id))) return null
    return col().findOne({ _id: toId(id) })
  },

  findByUsername(username) {
    return col().findOne({ username: String(username || '').trim().toLowerCase() })
  },

  findByUserId(userId) {
    if (!ObjectId.isValid(String(userId))) return null
    return col().findOne({ userId: toId(userId) })
  },

  findByDoctorId(doctorId) {
    return col().findOne({ doctorId: toId(doctorId) })
  },

  usernameTaken(username) {
    return col()
      .findOne({ username }, { projection: { _id: 1 } })
      .then(Boolean)
  },

  list() {
    return col().find({}).toArray()
  },

  update(id, set, unset) {
    return col().updateOne({ _id: toId(id) }, { $set: set, ...(unset ? { $unset: unset } : {}) })
  },

  deleteById(id) {
    return col().deleteOne({ _id: toId(id) })
  },

  // Gộp hai hồ sơ bác sĩ: tài khoản của hồ sơ bị gộp chuyển sang hồ sơ đích
  async moveDoctor(sourceDoctorId, targetDoctorId) {
    await col().updateOne({ doctorId: toId(sourceDoctorId) }, { $set: { doctorId: toId(targetDoctorId) } })
  },

  /**
   * Gỡ tài khoản của một hồ sơ (hồ sơ bị xoá, hoặc bị gộp vào hồ sơ đã có tài khoản).
   * Bản ghi trong users vẫn giữ để bình luận cũ còn tên người viết, nhưng mất quyền bác sĩ và không đăng nhập được nữa.
   * Trả về tài khoản vừa gỡ (hoặc null).
   */
  async retire(doctorId) {
    const account = await col().findOne({ doctorId: toId(doctorId) })
    if (account) await col().deleteOne({ _id: account._id })
    await users().updateMany({ doctorId: toId(doctorId) }, { $unset: { role: '', doctorId: '' }, $set: { doctorRetiredAt: new Date(), updatedAt: new Date() } })
    return account
  }
}
