// Quản trị danh bạ: xác minh, sửa, gộp, xoá bác sĩ và bệnh viện.
// Được gắn vào adminRouter nên mọi route đã yêu cầu đăng nhập + quyền quản trị viên.
import express from 'express'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb.js'
import { DoctorModel, publicDoctor } from '~/models/doctorModel'
import { FacilityModel, publicFacility } from '~/models/facilityModel'
import { CITIES, CITY } from '~/data/facilities'
import { DirectoryError, cleanSpecialty, validDoctorName } from '~/services/directoryService'
import { notify } from '~/services/notificationService'
import { emitToAdmins } from '~/sockets/realtime'
import { runSync, sourcesOverview, stopSync } from '~/services/directorySync'
import { sourceByKey } from '~/crawlers'
import { doctorNameKey } from '~/utils/textKey'
import { ensureDoctorAccountsQuietly, retireDoctorAccount, syncDoctorAccountProfile } from '~/services/doctorAccountService'

const router = express.Router()

const isHttpUrl = (value) => {
  try {
    const url = new URL(String(value))
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
const cleanUrl = (value) => String(value || '').trim().slice(0, 500)
const ref = (person) => (person ? { _id: String(person._id), name: person.name } : null)

const adminDoctor = (d) => ({
  ...publicDoctor(d),
  sourceUrl: d.sourceUrl || '',
  origin: d.origin,
  sources: (d.sources || []).map((x) => ({ key: x.key, label: x.label, url: x.url, seenAt: x.seenAt })),
  proposedBy: ref(d.proposedBy),
  verifiedBy: ref(d.verifiedBy),
  createdAt: d.createdAt
})

const adminFacility = (f, doctorCount = 0) => ({
  ...publicFacility(f),
  origin: f.origin,
  proposedBy: ref(f.proposedBy),
  doctorCount,
  createdAt: f.createdAt
})

// Bọc handler: lỗi nghiệp vụ trả 4xx kèm thông điệp, lỗi khác trả 500
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res)
  } catch (error) {
    if (error instanceof DirectoryError) return res.status(error.status).json({ message: error.message })
    console.error('❌ admin directory:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
}

const needId = (id, what) => {
  if (!ObjectId.isValid(String(id))) throw new DirectoryError(`ID ${what} không hợp lệ.`)
}

async function loadFacility(facilityId) {
  needId(facilityId, 'bệnh viện')
  const facility = await FacilityModel.findById(facilityId)
  if (!facility) throw new DirectoryError('Bệnh viện không còn trong danh bạ.', 404)
  return facility
}

async function loadDoctor(id) {
  needId(id, 'bác sĩ')
  const doctor = await DoctorModel.findById(id)
  if (!doctor?.origin) throw new DirectoryError('Bác sĩ không còn trong danh bạ.', 404)
  return doctor
}

// GET /v1/admin/directory — toàn bộ danh bạ cho trang quản trị
router.get(
  '/directory',
  handle(async (req, res) => {
    const [doctors, facilities, counts] = await Promise.all([
      DoctorModel.listAll(),
      FacilityModel.list(),
      GET_DB()
        .collection('doctors')
        .aggregate([{ $match: { origin: { $exists: true }, facilityId: { $ne: null } } }, { $group: { _id: '$facilityId', count: { $sum: 1 } } }])
        .toArray()
    ])
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]))
    return res.json({
      doctors: doctors.map(adminDoctor),
      facilities: facilities.map((f) => adminFacility(f, countMap[String(f._id)] || 0)),
      cities: CITIES
    })
  })
)

// GET /v1/admin/directory/sources — các nguồn công khai và lần đồng bộ gần nhất
router.get(
  '/directory/sources',
  handle(async (req, res) => res.json(await sourcesOverview()))
)

// POST /v1/admin/directory/sync { source: 'all' | key } — chạy đồng bộ ở nền, trả về ngay
router.post(
  '/directory/sync',
  handle(async (req, res) => {
    const source = String(req.body?.source || 'all')
    if (source !== 'all' && !sourceByKey(source)) throw new DirectoryError('Nguồn không hợp lệ.')
    const overview = await sourcesOverview()
    if (overview.running) throw new DirectoryError('Đang có một lần đồng bộ chạy. Hãy đợi lần đó xong.', 409)
    runSync(source, { trigger: 'admin', startedBy: req.user })
      .catch((error) => console.error('❌ Đồng bộ danh bạ lỗi:', error))
      .finally(() => emitToAdmins('directory:changed', { sync: true }))
    return res.status(202).json({ message: 'Đã bắt đầu đồng bộ. Việc này mất vài phút; trang sẽ tự cập nhật khi xong.' })
  })
)

// POST /v1/admin/directory/sync/stop — dừng lần đồng bộ đang chạy
router.post(
  '/directory/sync/stop',
  handle(async (req, res) => {
    if (!stopSync()) throw new DirectoryError('Không có lần đồng bộ nào đang chạy trên máy chủ này.', 404)
    return res.json({ message: 'Đã yêu cầu dừng. Phần đã đồng bộ vẫn được giữ.' })
  })
)

// POST /v1/admin/doctors — quản trị viên thêm bác sĩ, bắt buộc kèm nguồn đối chiếu nên được xác minh ngay
router.post(
  '/doctors',
  handle(async (req, res) => {
    const name = validDoctorName(req.body?.name)
    const facility = await loadFacility(req.body?.facilityId)
    const sourceUrl = cleanUrl(req.body?.sourceUrl)
    if (!isHttpUrl(sourceUrl)) throw new DirectoryError('Hãy dán đường dẫn nguồn công khai (trang đội ngũ bác sĩ của bệnh viện, cổng Sở Y tế…).')
    const duplicate = await DoctorModel.findDuplicate(doctorNameKey(name), facility._id)
    if (duplicate) throw new DirectoryError(`BS. ${duplicate.doctor} ở ${facility.name} đã có trong danh bạ.`, 409)
    const doctor = await DoctorModel.create({
      name,
      facility,
      specialty: cleanSpecialty(req.body?.specialty),
      verification: 'verified',
      origin: 'admin',
      sourceUrl,
      verifiedBy: req.user
    })
    // Bác sĩ mới đã xác minh: tự có tài khoản bác sĩ
    await ensureDoctorAccountsQuietly()
    return res.status(201).json({ doctor: adminDoctor(doctor), message: `Đã thêm BS. ${name} vào danh bạ.` })
  })
)

// PATCH /v1/admin/doctors/:id — sửa thông tin, xác minh hoặc bỏ xác minh
router.patch(
  '/doctors/:id',
  handle(async (req, res) => {
    const current = await loadDoctor(req.params.id)
    const body = req.body || {}
    const changes = {}
    if (body.name !== undefined) changes.name = validDoctorName(body.name)
    if (body.facilityId !== undefined) changes.facility = await loadFacility(body.facilityId)
    if (body.specialty !== undefined) changes.specialty = cleanSpecialty(body.specialty)
    if (body.sourceUrl !== undefined) {
      changes.sourceUrl = cleanUrl(body.sourceUrl)
      if (changes.sourceUrl && !isHttpUrl(changes.sourceUrl)) throw new DirectoryError('Đường dẫn nguồn phải bắt đầu bằng http:// hoặc https://')
    }
    if (body.verification !== undefined) {
      if (!['verified', 'pending'].includes(body.verification)) throw new DirectoryError('Trạng thái xác minh không hợp lệ.')
      changes.verification = body.verification
      changes.verifiedBy = req.user
    }
    const nextSource = changes.sourceUrl !== undefined ? changes.sourceUrl : current.sourceUrl
    const nextVerification = changes.verification || current.verification
    if (nextVerification === 'verified' && !isHttpUrl(nextSource)) {
      throw new DirectoryError('Muốn xác minh, hãy dán đường dẫn nguồn công khai có tên bác sĩ này.')
    }

    // Đổi tên / nơi làm việc trùng một bác sĩ khác: gợi ý gộp thay vì tạo hai hồ sơ
    if (changes.name || changes.facility) {
      const duplicate = await DoctorModel.findDuplicate(
        doctorNameKey(changes.name || current.doctor),
        (changes.facility || { _id: current.facilityId })._id,
        current._id
      )
      if (duplicate) throw new DirectoryError(`Trùng với BS. ${duplicate.doctor} đã có trong danh bạ. Hãy dùng “Gộp vào” thay vì sửa.`, 409)
    }

    const updated = await DoctorModel.update(current._id, changes)
    // Quản trị viên đã sửa tay: lần đồng bộ sau không ghi đè học hàm / khoa / nơi làm việc theo nguồn
    const edited =
      (changes.name !== undefined && changes.name !== current.doctor) ||
      (changes.facility !== undefined && String(changes.facility?._id || '') !== String(current.facilityId || '')) ||
      (changes.specialty !== undefined && changes.specialty !== (current.specialty || ''))
    if (edited) {
      await GET_DB().collection('doctors').updateOne({ _id: current._id }, { $set: { adminEditedAt: new Date() } })
    }
    // Vừa xác minh: tạo tài khoản bác sĩ; đổi tên: tên tài khoản đổi theo
    if (updated.verification === 'verified' && !updated.accountId) await ensureDoctorAccountsQuietly()
    if (changes.name) await syncDoctorAccountProfile(updated)
    if (current.verification !== 'verified' && updated.verification === 'verified' && current.proposedBy?._id) {
      await notify(
        [
          {
            userId: current.proposedBy._id,
            type: 'doctor_verified',
            message: `BS. ${updated.doctor} (${updated.workplace}) bạn đề xuất đã được quản trị viên xác minh. Cảm ơn bạn đã giúp danh bạ đầy đủ hơn.`
          }
        ],
        req.user
      )
    }
    return res.json({ doctor: adminDoctor(updated), message: 'Đã lưu thông tin bác sĩ.' })
  })
)

// POST /v1/admin/doctors/:id/merge { targetId } — gộp bác sĩ trùng, chuyển mọi bài sang bác sĩ đích
router.post(
  '/doctors/:id/merge',
  handle(async (req, res) => {
    const source = await loadDoctor(req.params.id)
    const target = await loadDoctor(req.body?.targetId)
    if (String(source._id) === String(target._id)) throw new DirectoryError('Hãy chọn một bác sĩ khác để gộp vào.')
    const merged = await DoctorModel.merge(source._id, target._id)
    await ensureDoctorAccountsQuietly()
    return res.json({ doctor: adminDoctor(merged), message: `Đã gộp vào BS. ${target.doctor}.` })
  })
)

// DELETE /v1/admin/doctors/:id — chỉ xoá được khi chưa có bài nào về bác sĩ này
router.delete(
  '/doctors/:id',
  handle(async (req, res) => {
    const doctor = await loadDoctor(req.params.id)
    const count = await GET_DB().collection('posts').countDocuments({ doctorId: doctor._id })
    if (count) throw new DirectoryError(`Đang có ${count} bài viết về bác sĩ này. Hãy gộp vào bác sĩ đúng thay vì xoá.`)
    await DoctorModel.remove(doctor._id)
    // Hồ sơ không còn: tài khoản bác sĩ của hồ sơ đó cũng không đăng nhập được nữa
    await retireDoctorAccount(doctor._id)
    return res.json({ message: `Đã xoá BS. ${doctor.doctor} khỏi danh bạ.` })
  })
)

const cleanFacilityName = (value) => {
  const name = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  if (name.length < 5) throw new DirectoryError('Hãy ghi đầy đủ tên bệnh viện / phòng khám.')
  return name
}
// Chỉ phục vụ Hà Nội: mọi cơ sở thêm / sửa đều ở Hà Nội
const cleanCity = (value) => {
  if (value && !CITIES.includes(value)) throw new DirectoryError('Doc Forum hiện chỉ nhận bệnh viện ở Hà Nội.')
  return CITY
}
const cleanAliases = (value) =>
  (Array.isArray(value) ? value : String(value || '').split(','))
    .map((a) => String(a).trim())
    .filter(Boolean)
    .slice(0, 10)

// POST /v1/admin/facilities — thêm bệnh viện (đã xác minh)
router.post(
  '/facilities',
  handle(async (req, res) => {
    const name = cleanFacilityName(req.body?.name)
    const city = cleanCity(req.body?.city || CITY)
    const sourceUrl = cleanUrl(req.body?.sourceUrl)
    if (sourceUrl && !isHttpUrl(sourceUrl)) throw new DirectoryError('Đường dẫn nguồn phải bắt đầu bằng http:// hoặc https://')
    const existing = await FacilityModel.findMatch(name, city)
    if (existing) throw new DirectoryError(`“${existing.name}” đã có trong danh bạ.`, 409)
    const facility = await FacilityModel.create({ name, city, aliases: cleanAliases(req.body?.aliases), verification: 'verified', origin: 'admin', sourceUrl })
    return res.status(201).json({ facility: adminFacility(facility), message: `Đã thêm ${name}.` })
  })
)

// PATCH /v1/admin/facilities/:id — sửa tên, tỉnh, tên gọi tắt, xác minh; bác sĩ và bài viết cập nhật theo
router.patch(
  '/facilities/:id',
  handle(async (req, res) => {
    const current = await loadFacility(req.params.id)
    const body = req.body || {}
    const changes = {}
    if (body.name !== undefined) changes.name = cleanFacilityName(body.name)
    if (body.city !== undefined) changes.city = cleanCity(body.city)
    if (body.aliases !== undefined) changes.aliases = cleanAliases(body.aliases)
    if (body.sourceUrl !== undefined) {
      changes.sourceUrl = cleanUrl(body.sourceUrl)
      if (changes.sourceUrl && !isHttpUrl(changes.sourceUrl)) throw new DirectoryError('Đường dẫn nguồn phải bắt đầu bằng http:// hoặc https://')
    }
    if (body.verification !== undefined) {
      if (!['verified', 'pending'].includes(body.verification)) throw new DirectoryError('Trạng thái xác minh không hợp lệ.')
      changes.verification = body.verification
    }
    if (changes.name || changes.city) {
      const clash = await FacilityModel.findMatch(changes.name || current.name, changes.city || current.city)
      if (clash && String(clash._id) !== String(current._id)) throw new DirectoryError(`Trùng với “${clash.name}”. Hãy dùng “Gộp vào” thay vì sửa.`, 409)
    }
    const updated = await FacilityModel.update(current._id, changes)
    if (changes.name || changes.city) await DoctorModel.moveFacility(current._id, updated)
    return res.json({ facility: adminFacility(updated, await DoctorModel.countByFacility(current._id)), message: 'Đã lưu thông tin bệnh viện.' })
  })
)

// POST /v1/admin/facilities/:id/merge { targetId } — gộp cơ sở trùng: bác sĩ chuyển sang cơ sở đích
router.post(
  '/facilities/:id/merge',
  handle(async (req, res) => {
    const source = await loadFacility(req.params.id)
    const target = await loadFacility(req.body?.targetId)
    if (String(source._id) === String(target._id)) throw new DirectoryError('Hãy chọn một bệnh viện khác để gộp vào.')
    const moved = await DoctorModel.moveFacility(source._id, target)
    await FacilityModel.remove(source._id)
    return res.json({ message: `Đã gộp vào ${target.name}${moved ? ` (${moved} bác sĩ chuyển theo)` : ''}.` })
  })
)

// DELETE /v1/admin/facilities/:id — chỉ xoá khi không còn bác sĩ nào làm ở đây
router.delete(
  '/facilities/:id',
  handle(async (req, res) => {
    const facility = await loadFacility(req.params.id)
    const count = await DoctorModel.countByFacility(facility._id)
    if (count) throw new DirectoryError(`Còn ${count} bác sĩ làm ở đây. Hãy gộp vào bệnh viện đúng thay vì xoá.`)
    await FacilityModel.remove(facility._id)
    return res.json({ message: `Đã xoá ${facility.name} khỏi danh bạ.` })
  })
)

export const adminDirectoryRouter = router
