// Danh bạ cơ sở khám chữa bệnh (bệnh viện, phòng khám).
// verification: 'verified' = có trong danh mục gốc hoặc quản trị viên đã đối chiếu;
//               'pending'  = người dùng đề xuất khi đăng bài, chờ quản trị viên xem.
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { facilityKey } from '~/utils/textKey'

const COLLECTION = 'facilities'
const col = () => GET_DB().collection(COLLECTION)
const toId = (id) => (id instanceof ObjectId ? id : new ObjectId(String(id)))

const aliasKeysOf = (aliases = []) => [...new Set(aliases.map(facilityKey).filter(Boolean))]

export const publicFacility = (f) =>
  f && {
    _id: String(f._id),
    name: f.name,
    city: f.city,
    aliases: f.aliases || [],
    address: f.address || '',
    verification: f.verification,
    sourceUrl: f.sourceUrl || ''
  }

export const FacilityModel = {
  async list({ city, verification } = {}) {
    const query = {}
    if (city) query.city = city
    if (verification) query.verification = verification
    return col().find(query).sort({ city: 1, name: 1 }).toArray()
  },

  async findById(id) {
    if (!ObjectId.isValid(String(id))) return null
    return col().findOne({ _id: toId(id) })
  },

  // Tìm cơ sở trùng (trong cùng tỉnh nếu biết tỉnh): khớp tên chuẩn hoá hoặc một tên gọi tắt
  async findMatch(name, city) {
    const key = facilityKey(name)
    if (!key) return null
    const query = { $or: [{ nameKey: key }, { aliasKeys: key }] }
    if (city) query.city = city
    return col().findOne(query)
  },

  async create({ name, city, aliases = [], verification = 'pending', origin = 'user', proposedBy = null, sourceUrl = '', address = '' }) {
    const doc = {
      name: String(name).replace(/\s+/g, ' ').trim(),
      nameKey: facilityKey(name),
      city,
      aliases,
      aliasKeys: aliasKeysOf(aliases),
      verification,
      origin,
      sourceUrl,
      address,
      proposedBy: proposedBy ? { _id: toId(proposedBy._id), name: proposedBy.name } : null,
      createdAt: new Date(),
      updatedAt: new Date()
    }
    const { insertedId } = await col().insertOne(doc)
    return { ...doc, _id: insertedId }
  },

  // Người dùng gõ tên nơi khám chưa có trong danh bạ: dùng lại cơ sở trùng nếu có, không thì tạo bản chờ xác minh
  async propose(name, city, user, origin = 'user') {
    const existing = await this.findMatch(name, city)
    if (existing) return { facility: existing, created: false }
    const facility = await this.create({ name, city, verification: 'pending', origin, proposedBy: user })
    return { facility, created: true }
  },

  async update(id, fields) {
    const set = { updatedAt: new Date() }
    if (fields.name !== undefined) {
      set.name = String(fields.name).replace(/\s+/g, ' ').trim()
      set.nameKey = facilityKey(set.name)
    }
    if (fields.city !== undefined) set.city = fields.city
    if (fields.aliases !== undefined) {
      set.aliases = fields.aliases
      set.aliasKeys = aliasKeysOf(fields.aliases)
    }
    if (fields.sourceUrl !== undefined) set.sourceUrl = fields.sourceUrl
    if (fields.address !== undefined) set.address = fields.address
    if (fields.verification !== undefined) {
      set.verification = fields.verification
      if (fields.verification === 'verified') set.verifiedAt = new Date()
    }
    await col().updateOne({ _id: toId(id) }, { $set: set })
    return this.findById(id)
  },

  async remove(id) {
    await col().deleteOne({ _id: toId(id) })
  },

  // Nạp danh mục gốc; chạy lại nhiều lần không tạo bản trùng và không ghi đè chỉnh sửa của quản trị viên
  async seed(list) {
    let inserted = 0
    for (const item of list) {
      const nameKey = facilityKey(item.name)
      const res = await col().updateOne(
        { city: item.city, $or: [{ nameKey }, { aliasKeys: nameKey }] },
        {
          $setOnInsert: {
            name: item.name,
            nameKey,
            city: item.city,
            aliases: item.aliases || [],
            aliasKeys: aliasKeysOf(item.aliases),
            verification: 'verified',
            origin: 'seed',
            sourceUrl: item.sourceUrl || '',
            proposedBy: null,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        },
        { upsert: true }
      )
      if (res.upsertedCount) inserted += 1
    }
    return inserted
  }
}
