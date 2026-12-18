// Danh bạ bác sĩ. Mỗi bác sĩ là một bản ghi gốc; bài đánh giá trỏ tới bác sĩ bằng doctorId.
//   verification: 'verified' = quản trị viên đã đối chiếu với nguồn công khai (sourceUrl)
//                 'pending'  = người dùng đề xuất hoặc chuyển từ bài cũ, chưa đối chiếu
//   origin: 'admin' | 'user' | 'legacy' (từ tên gõ tay trong bài cũ) | 'crawl' (đồng bộ từ nguồn công khai, src/crawlers)
//   sources: [{ key, label, externalId, url, seenAt }] — các nguồn công khai có hồ sơ bác sĩ này (lần đồng bộ gần nhất còn thấy)
//   title: học hàm / học vị như nguồn ghi ("PGS.TS.BS", "BS.CKII"), tách khỏi họ tên
//   photoUrl: đường dẫn ảnh hồ sơ trên nguồn (Hello Bacsi); diễn đàn không tải ảnh về
//   specialtyLabels: tên khoa đúng như nguồn ghi, để hiển thị ("Ung thư - Ung bướu"); specialty vẫn là khoa của diễn đàn (để lọc)
//   accountId: tài khoản bác sĩ (users._id) hệ thống tự tạo cho hồ sơ này, xem services/doctorAccountService.js
//   ownPhotoUrl: ảnh bác sĩ tự tải lên; hiện thay cho photoUrl, đồng bộ nguồn không ghi đè
// Điểm, số lượt chấm, chuyên khoa từ bài viết vẫn được tính lại mỗi khi bài thay đổi.
//
// Bản ghi không có trường origin là hồ sơ kiểu cũ (dẫn xuất từ tên gõ tay) còn sót lại
// khi chưa chạy `npm run migrate:directory`; chúng không hiện trong tìm kiếm và xếp hạng.
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { postChanged } from '~/services/postChanges'
import { CITY } from '~/data/facilities'
import { PUBLIC_POST } from '~/models/postModel'
import { ACTIVE_SOURCE_KEYS } from '~/crawlers'
import { DoctorAccountModel } from '~/models/doctorAccountModel'
import { doctorNameKey, escapeRegex, facilityKey, plainKey, searchTokens } from '~/utils/textKey'

const DOCTOR_COLLECTION_NAME = 'doctors'
const POST_COLLECTION_NAME = 'posts'
const col = () => GET_DB().collection(DOCTOR_COLLECTION_NAME)
const posts = () => GET_DB().collection(POST_COLLECTION_NAME)
const toId = (id) => (id instanceof ObjectId ? id : new ObjectId(String(id)))
// Bài đánh giá đã công khai: bài chờ duyệt / bị từ chối / tạm ẩn không tính vào điểm và không hiện trên hồ sơ
const REVIEW = { kind: { $ne: 'discussion' }, ...PUBLIC_POST }
// Bác sĩ được chọn khi đăng bài: hồ sơ từ nguồn đang dùng (Hello Bacsi) hoặc do người dùng / quản trị viên thêm.
// Hồ sơ do nguồn đã gỡ (Tâm Anh, Vinmec) tạo ra bị ẩn khỏi ô chọn; bài cũ về họ vẫn hiện bình thường.
export const STALE_SOURCE = { origin: 'crawl', 'sources.key': { $nin: ACTIVE_SOURCE_KEYS } }
export const PICKABLE = { $nor: [STALE_SOURCE] }
export const isPickable = (d) => Boolean(d?.origin) && !(d.origin === 'crawl' && !(d.sources || []).some((s) => ACTIVE_SOURCE_KEYS.includes(s.key)))
const https = (url) => (/^https:\/\/\S+$/.test(url || '') ? url : '')
// Ảnh hiển thị: ảnh bác sĩ tự tải lên (tài khoản bác sĩ) trước, rồi mới đến ảnh từ nguồn công khai
export const photoOf = (d) => d?.ownPhotoUrl || d?.photoUrl || ''

// Chuỗi dùng cho ô tìm: tên + nơi làm việc + chuyên khoa, đã bỏ dấu
const searchKeyOf = (d) =>
  [doctorNameKey(d.doctor), facilityKey(d.workplace), plainKey(d.city), plainKey(d.specialty), ...(d.specialtyLabels || []).map(plainKey)].filter(Boolean).join(' ')

// Các trường bác sĩ chép sang bài viết để bảng tin, bộ lọc và tìm kiếm không phải tra thêm
export const doctorFieldsForPost = (d) => ({
  doctorId: d._id,
  doctor: d.doctor,
  workplace: d.workplace || '',
  city: d.city || '',
  doctorVerified: d.verification === 'verified',
  doctorPhotoUrl: photoOf(d),
  // Ảnh bác sĩ tự tải lên (chân dung) hay ảnh nửa người từ nguồn: giao diện cắt khung khác nhau
  doctorPhotoOwn: Boolean(d.ownPhotoUrl)
})

export const publicDoctor = (d) =>
  d && {
    _id: String(d._id),
    doctor: d.doctor,
    title: d.title || '',
    specialty: d.specialty || '',
    specialtyLabels: d.specialtyLabels || [],
    photoUrl: photoOf(d),
    ownPhoto: Boolean(d.ownPhotoUrl),
    hasAccount: Boolean(d.accountId),
    facilityId: d.facilityId ? String(d.facilityId) : null,
    workplace: d.workplace || '',
    city: d.city || '',
    verification: d.verification || 'pending',
    sourceUrl: d.verification === 'verified' ? d.sourceUrl || '' : '',
    sources: d.verification === 'verified' ? (d.sources || []).map((s) => ({ label: s.label, url: s.url })) : [],
    verifiedAt: d.verifiedAt || null,
    rating: d.rating || 0,
    ratings: d.ratings || [],
    tags: d.tags || [],
    postCount: d.postCount || 0
  }

// id các bài gắn với một bác sĩ (để báo kho tri thức khi tên / nơi làm việc của bác sĩ đổi)
const postIdsOf = async (doctorId) =>
  (
    await posts()
      .find({ doctorId }, { projection: { _id: 1 } })
      .toArray()
  ).map((p) => p._id)

export const DoctorModel = {
  async findById(id) {
    if (!ObjectId.isValid(String(id))) return null
    return col().findOne({ _id: toId(id) })
  },

  // Bác sĩ cùng tên (đã chuẩn hoá) ở cùng nơi làm việc coi là một người
  async findDuplicate(nameKey, facilityId, excludeId) {
    const query = { nameKey, facilityId: facilityId ? toId(facilityId) : null, origin: { $exists: true } }
    if (excludeId) query._id = { $ne: toId(excludeId) }
    return col().findOne(query)
  },

  async create({
    name,
    title = '',
    facility,
    specialty = '',
    specialtyLabels = [],
    photoUrl = '',
    verification = 'pending',
    origin = 'user',
    proposedBy = null,
    sourceUrl = '',
    verifiedBy = null,
    sources = []
  }) {
    const doc = {
      doctor: name,
      nameKey: doctorNameKey(name),
      title,
      specialty,
      specialtyLabels,
      photoUrl: https(photoUrl),
      facilityId: facility?._id || null,
      workplace: facility?.name || '',
      city: facility?.city || '',
      verification,
      origin,
      sourceUrl,
      sources,
      proposedBy: proposedBy ? { _id: toId(proposedBy._id), name: proposedBy.name } : null,
      verifiedBy: verifiedBy ? { _id: toId(verifiedBy._id), name: verifiedBy.name } : null,
      verifiedAt: verification === 'verified' ? new Date() : null,
      rating: 0,
      ratings: [],
      tags: specialty ? [specialty] : [],
      postCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    }
    doc.searchKey = searchKeyOf(doc)
    const { insertedId } = await col().insertOne(doc)
    return { ...doc, _id: insertedId }
  },

  // Sửa thông tin bác sĩ; nơi làm việc lấy từ danh bạ cơ sở. Bài viết về bác sĩ này được cập nhật theo.
  async update(id, { name, title, facility, specialty, specialtyLabels, photoUrl, ownPhotoUrl, sourceUrl, verification, verifiedBy }) {
    const current = await this.findById(id)
    if (!current) return null
    const next = { ...current }
    if (name !== undefined) {
      next.doctor = name
      next.nameKey = doctorNameKey(name)
    }
    if (facility !== undefined) {
      next.facilityId = facility?._id || null
      next.workplace = facility?.name || ''
      next.city = facility?.city || ''
    }
    if (title !== undefined) next.title = title
    if (specialty !== undefined) next.specialty = specialty
    if (specialtyLabels !== undefined) next.specialtyLabels = specialtyLabels
    if (photoUrl !== undefined) next.photoUrl = https(photoUrl)
    if (ownPhotoUrl !== undefined) next.ownPhotoUrl = https(ownPhotoUrl)
    if (sourceUrl !== undefined) next.sourceUrl = sourceUrl
    if (verification !== undefined && verification !== current.verification) {
      next.verification = verification
      next.verifiedAt = verification === 'verified' ? new Date() : null
      next.verifiedBy = verification === 'verified' && verifiedBy ? { _id: toId(verifiedBy._id), name: verifiedBy.name } : null
    }
    next.searchKey = searchKeyOf(next)
    next.updatedAt = new Date()
    const { _id, ...set } = next
    await col().updateOne({ _id }, { $set: set })
    await posts().updateMany({ doctorId: _id }, { $set: doctorFieldsForPost(next) })
    postChanged(await postIdsOf(_id))
    return next
  },

  // Tính lại điểm trung bình, lượt chấm, chuyên khoa, số bài từ các bài đánh giá đang tồn tại
  async recompute(doctorId) {
    if (!doctorId || !ObjectId.isValid(String(doctorId))) return null
    const _id = toId(doctorId)
    const list = await posts()
      .find({ doctorId: _id, ...REVIEW }, { projection: { rating: 1, tags: 1 } })
      .toArray()
    // Bài không chấm sao (0 / rỗng) không kéo điểm trung bình xuống
    const ratings = list.map((p) => Number(p.rating)).filter((r) => Number.isFinite(r) && r > 0)
    const rating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0
    const current = await col().findOne({ _id }, { projection: { specialty: 1 } })
    const tags = Array.from(new Set([current?.specialty, ...list.flatMap((p) => p.tags || [])].filter(Boolean)))
    await col().updateOne({ _id }, { $set: { rating, ratings, tags, postCount: list.length, updatedAt: new Date() } })
    return col().findOne({ _id })
  },

  // Hồ sơ kiểu cũ (dẫn xuất theo tên gõ tay) cho bài chưa được chuyển sang danh bạ
  async recomputeLegacy(doctorName) {
    const name = typeof doctorName === 'string' ? doctorName.trim() : ''
    if (!name) return null
    const filter = { doctor: name, origin: { $exists: false } }
    const list = await posts()
      .find({ doctor: name, doctorId: { $exists: false }, ...REVIEW })
      .sort({ createdAt: -1 })
      .toArray()
    if (!list.length) {
      await col().deleteOne(filter)
      return null
    }
    const ratings = list.map((p) => Number(p.rating)).filter((r) => Number.isFinite(r) && r > 0)
    const rating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0
    const latestWithPlace = list.find((p) => p.workplace || p.city) || {}
    await col().updateOne(
      filter,
      {
        $set: {
          workplace: latestWithPlace.workplace || '',
          city: latestWithPlace.city || '',
          rating,
          ratings,
          tags: Array.from(new Set(list.flatMap((p) => p.tags || []))),
          updatedAt: new Date()
        },
        $setOnInsert: { createdAt: new Date() }
      },
      { upsert: true }
    )
    return col().findOne(filter)
  },

  // Gọi sau khi một bài đánh giá được tạo / sửa / xoá
  async syncForPost(post) {
    if (!post) return null
    if (post.doctorId) return this.recompute(post.doctorId)
    return this.recomputeLegacy(post.doctor)
  },

  // Bảng xếp hạng chỉ gồm bác sĩ ở Hà Nội, đã xác minh và đã có người chấm sao
  async getRanking(limit = 5) {
    return col()
      .find({ verification: 'verified', city: CITY, rating: { $gt: 0 } })
      .sort({ rating: -1, postCount: -1, createdAt: -1 })
      .limit(limit)
      .toArray()
  },

  // Ô gợi ý khi đăng bài: tìm theo tên, nơi làm việc, chuyên khoa (không dấu); đã xác minh lên trước
  async search({ q = '', city = '', facilityId = '', limit = 20 } = {}) {
    const query = { origin: { $exists: true }, ...PICKABLE }
    if (city) query.city = city
    if (facilityId && ObjectId.isValid(String(facilityId))) query.facilityId = toId(facilityId)
    const tokens = searchTokens(q)
    // Khớp đầu từ: "an" tìm ra "Nguyễn Văn An" nhưng không ra "Hoàng"
    if (tokens.length) query.$and = tokens.map((t) => ({ searchKey: { $regex: `(^| )${escapeRegex(t)}` } }))
    return col()
      .find(query)
      .sort({ verification: -1, postCount: -1, doctor: 1 })
      .limit(Math.min(Number(limit) || 20, 50))
      .toArray()
  },

  // Bác sĩ đã được một nguồn công khai ghi nhận (theo mã hồ sơ bên nguồn, hoặc theo đường dẫn hồ sơ)
  async findBySource(key, externalId, url) {
    return col().findOne({ $or: [{ sources: { $elemMatch: { key, externalId } } }, ...(url ? [{ sourceUrl: url }] : [])] })
  },

  // Ghi nhận / làm mới một nguồn trên hồ sơ bác sĩ (mỗi nguồn một mục)
  async touchSource(id, entry) {
    const _id = toId(id)
    await col().updateOne({ _id }, { $pull: { sources: { key: entry.key } } })
    await col().updateOne({ _id }, { $push: { sources: entry }, $set: { updatedAt: new Date() } })
  },

  async listAll() {
    return col()
      .find({ origin: { $exists: true } })
      .sort({ verification: 1, createdAt: -1 })
      .toArray()
  },

  // Gộp bác sĩ trùng: chuyển mọi bài sang bác sĩ đích rồi xoá bản ghi nguồn
  async merge(sourceId, targetId) {
    const target = await this.findById(targetId)
    const moved = await postIdsOf(toId(sourceId))
    await posts().updateMany({ doctorId: toId(sourceId) }, { $set: doctorFieldsForPost(target) })
    postChanged(moved)
    // Tài khoản bác sĩ của hồ sơ bị gộp: chuyển sang hồ sơ đích nếu hồ sơ đích chưa có tài khoản, không thì gỡ
    const source = await this.findById(sourceId)
    if (source?.accountId && !target.accountId) {
      await col().updateOne({ _id: target._id }, { $set: { accountId: source.accountId, ...(source.ownPhotoUrl && !target.ownPhotoUrl ? { ownPhotoUrl: source.ownPhotoUrl } : {}) } })
      await GET_DB().collection('users').updateOne({ _id: source.accountId }, { $set: { doctorId: target._id, updatedAt: new Date() } })
      await DoctorAccountModel.moveDoctor(source._id, target._id)
    } else if (source?.accountId) {
      await DoctorAccountModel.retire(source._id)
    }
    await col().deleteOne({ _id: toId(sourceId) })
    return this.recompute(targetId)
  },

  async remove(id) {
    await col().deleteOne({ _id: toId(id) })
  },

  // Đổi thông tin cơ sở (tên, tỉnh) hoặc gộp cơ sở: cập nhật mọi bác sĩ làm ở đó và bài viết về họ
  async moveFacility(fromFacilityId, facility) {
    const list = await col()
      .find({ facilityId: toId(fromFacilityId) })
      .toArray()
    for (const d of list) {
      await this.update(d._id, { facility })
    }
    return list.length
  },

  async countByFacility(facilityId) {
    return col().countDocuments({ facilityId: toId(facilityId) })
  },

  // Hồ sơ + các bài đánh giá về bác sĩ (bài mới trước)
  async getPostsByDoctorId(doctorId) {
    const doctor = await this.findById(doctorId)
    if (!doctor) return []
    const query = doctor.origin ? { doctorId: doctor._id, ...REVIEW } : { doctor: doctor.doctor, ...REVIEW }
    return posts().find(query).sort({ createdAt: -1 }).toArray()
  }
}
