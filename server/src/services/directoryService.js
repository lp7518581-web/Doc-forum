// Gắn bài đánh giá với một bác sĩ trong danh bạ.
// Người viết chọn bác sĩ có sẵn (doctorId) hoặc đề xuất bác sĩ mới (newDoctor); tên gõ tự do không còn được nhận.
import { ObjectId } from 'mongodb'
import { DoctorModel, isPickable } from '~/models/doctorModel'
import { FacilityModel } from '~/models/facilityModel'
import { CITY, SPECIALTIES } from '~/data/facilities'
import { cleanDoctorName, doctorNameKey } from '~/utils/textKey'
import { notifyAdmins } from '~/services/notificationService'
import { emitToAdmins } from '~/sockets/realtime'

export class DirectoryError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export const cleanSpecialty = (value) => (SPECIALTIES.includes(value) ? value : '')

// Kiểm tra tên bác sĩ: phải đủ họ và tên (ít nhất hai từ), không chứa số
export const validDoctorName = (raw) => {
  const name = cleanDoctorName(raw)
  const key = doctorNameKey(name)
  if (!name || key.split(' ').filter(Boolean).length < 2) throw new DirectoryError('Hãy ghi đủ họ và tên bác sĩ (ít nhất hai chữ).')
  if (/\d/.test(name)) throw new DirectoryError('Tên bác sĩ không được chứa số.')
  return name
}

// Lấy nơi làm việc ở Hà Nội: chọn trong danh bạ (facilityId) hoặc gõ tên nơi khác
async function resolveFacility(input = {}, user) {
  if (input.facilityId) {
    const facility = await FacilityModel.findById(input.facilityId)
    if (!facility) throw new DirectoryError('Bệnh viện đã chọn không còn trong danh bạ. Hãy chọn lại.')
    if (facility.city !== CITY) throw new DirectoryError('Doc Forum hiện chỉ nhận bác sĩ ở Hà Nội. Hãy chọn một bệnh viện ở Hà Nội.')
    return { facility, created: false }
  }
  const name = String(input.facilityName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  if (name.length < 5) throw new DirectoryError('Hãy chọn bệnh viện hoặc ghi rõ tên nơi khám.')
  return FacilityModel.propose(name, CITY, user)
}

/**
 * Trả về bác sĩ (bản ghi danh bạ) cho bài đánh giá.
 * body.doctorId: chọn bác sĩ có sẵn.
 * body.newDoctor: { name, facilityId | facilityName, specialty } — đề xuất bác sĩ mới, chờ xác minh.
 * Trả về null nếu body không nói gì về bác sĩ (sửa bài mà không đổi bác sĩ).
 * currentDoctorId: bác sĩ của bài đang sửa — giữ nguyên thì không kiểm tra lại khu vực.
 */
export async function resolveReviewDoctor(body = {}, user, currentDoctorId = null) {
  if (body.doctorId) {
    if (!ObjectId.isValid(String(body.doctorId))) throw new DirectoryError('Bác sĩ không hợp lệ.')
    const doctor = await DoctorModel.findById(body.doctorId)
    if (!doctor?.origin) throw new DirectoryError('Bác sĩ đã chọn không còn trong danh bạ. Hãy chọn lại.')
    const unchanged = currentDoctorId && String(currentDoctorId) === String(doctor._id)
    if (!unchanged && user?.doctorId && String(user.doctorId) === String(doctor._id)) throw new DirectoryError('Bạn không thể tự đánh giá hồ sơ của chính mình.')
    if (!unchanged && !isPickable(doctor)) throw new DirectoryError('Bác sĩ đã chọn không còn trong danh bạ. Hãy chọn lại.')
    if (!unchanged && doctor.city !== CITY) throw new DirectoryError('Doc Forum hiện chỉ nhận đánh giá bác sĩ ở Hà Nội.')
    return doctor
  }
  if (!body.newDoctor) return null

  const input = body.newDoctor
  const name = validDoctorName(input.name)
  const { facility, created: facilityCreated } = await resolveFacility(input, user)

  // Đã có người đề xuất cùng bác sĩ ở cùng nơi: dùng lại, không tạo bản trùng
  const duplicate = await DoctorModel.findDuplicate(doctorNameKey(name), facility._id)
  if (duplicate) return duplicate

  const doctor = await DoctorModel.create({
    name,
    facility,
    specialty: cleanSpecialty(input.specialty),
    verification: 'pending',
    origin: 'user',
    proposedBy: user
  })
  await notifyAdmins(
    {
      type: 'doctor_proposed',
      link: '/admin/danh-ba?loc=cho-xac-minh',
      message: `${user.name} đề xuất bác sĩ mới “BS. ${name}” (${facility.name}${facilityCreated ? ', nơi khám mới' : ''}). Hãy đối chiếu để xác minh.`
    },
    user
  )
  emitToAdmins('directory:changed', { doctorId: String(doctor._id) })
  return doctor
}
