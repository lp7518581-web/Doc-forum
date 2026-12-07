// src/models/doctor.js
import { GET_DB } from '~/config/mongodb'
import { ObjectId } from 'mongodb'

const DOCTOR_COLLECTION_NAME = 'doctors'
const POST_COLLECTION_NAME = 'posts'

export const DoctorModel = {
  // Hồ sơ bác sĩ là dữ liệu dẫn xuất từ các bài viết: tính lại toàn bộ mỗi khi bài về bác sĩ này
  // được tạo, sửa hoặc xoá, để điểm trung bình và số lượt chấm luôn khớp với bài đang tồn tại.
  async recompute(doctorName) {
    const name = typeof doctorName === 'string' ? doctorName.trim() : ''
    if (!name) return null

    const db = GET_DB()
    const collection = db.collection(DOCTOR_COLLECTION_NAME)
    const posts = await db.collection(POST_COLLECTION_NAME)
      .find({ doctor: name, kind: { $ne: 'discussion' } })
      .sort({ createdAt: -1 })
      .toArray()

    if (!posts.length) {
      await collection.deleteOne({ doctor: name })
      return null
    }

    // Bài không chấm sao (0 / rỗng) không được kéo điểm trung bình xuống
    const ratings = posts.map((p) => Number(p.rating)).filter((r) => Number.isFinite(r) && r > 0)
    const rating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0
    const tags = Array.from(new Set(posts.flatMap((p) => p.tags || [])))
    const latestWithPlace = posts.find((p) => p.workplace || p.city) || {}

    await collection.updateOne(
      { doctor: name },
      {
        $set: {
          workplace: latestWithPlace.workplace || '',
          city: latestWithPlace.city || '',
          rating,
          ratings,
          tags,
          updatedAt: new Date()
        },
        $setOnInsert: { doctor: name, createdAt: new Date() }
      },
      { upsert: true }
    )
    return collection.findOne({ doctor: name })
  },

  async getRanking(limit = 5) {
    const db = GET_DB()
    return db.collection(DOCTOR_COLLECTION_NAME)
      .find()
      .sort({ rating: -1, createdAt: -1 })
      .limit(limit)
      .toArray()
  },

  async findByName(name) {
    const db = GET_DB()
    return db.collection(DOCTOR_COLLECTION_NAME).findOne({ doctor: name })
  },

  async getByFilter(city, tags = []) {
    const db = GET_DB()
    const query = {}

    if (city) {
      query.city = city
    }

    if (tags.length > 0) {
      query.tags = { $in: tags }
    }

    return db.collection(DOCTOR_COLLECTION_NAME)
      .find(query)
      .sort({ rating: -1, createdAt: -1 })
      .toArray()
  },

  // 🆕 lấy danh sách bài viết của 1 bác sĩ theo id
  async getPostsByDoctorId(doctorId) {
    const db = GET_DB() // 👈 thêm dòng này

    const doctor = await db.collection(DOCTOR_COLLECTION_NAME).findOne({ _id: new ObjectId(doctorId) })
    if (!doctor) return []

    return await db.collection(POST_COLLECTION_NAME).find({ doctor: doctor.doctor, kind: { $ne: 'discussion' } }).toArray()
  }
}
