import { CITY } from '~/utils/constants'

// Lựa chọn bác sĩ trong form đăng bài (DoctorPicker):
//   null                                              chưa chọn
//   { mode: 'existing', doctor }                      bác sĩ có trong danh bạ
//   { mode: 'new', name, city, facilityId, facilityName, other } đề xuất bác sĩ mới (other = nơi khác, tự gõ tên; city luôn là Hà Nội)
//   { mode: 'legacy', name, workplace, city }         bài cũ ghi tên gõ tay, chưa gắn danh bạ (chỉ khi sửa bài)

const words = (text = '') =>
  String(text)
    .replace(/^((bác\s*sĩ|bac\s*si|bs|ths|ts|pgs|gs|ck\s*(ii|i|1|2))[\s.,:-]*)+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

export const selectionFromPost = (post) => {
  if (post?.doctorId) {
    return {
      mode: 'existing',
      doctor: { _id: String(post.doctorId), doctor: post.doctor, workplace: post.workplace, city: post.city, verification: post.doctorVerified ? 'verified' : 'pending' }
    }
  }
  if (post?.doctor) return { mode: 'legacy', name: post.doctor, workplace: post.workplace || '', city: post.city || '' }
  return null
}

export const newDoctorDraft = (name = '') => ({ mode: 'new', name, city: CITY, facilityId: '', facilityName: '', other: false })

// Câu báo lỗi cho người dùng, '' nếu hợp lệ
export const selectionError = (sel) => {
  if (!sel) return 'Hãy chọn bác sĩ trong danh bạ, hoặc thêm bác sĩ mới nếu chưa có.'
  if (sel.mode !== 'new') return ''
  if (words(sel.name).length < 2) return 'Hãy ghi đủ họ và tên bác sĩ (ít nhất hai chữ).'
  if (/\d/.test(sel.name)) return 'Tên bác sĩ không được chứa số.'
  if (!sel.facilityId && String(sel.facilityName || '').trim().length < 5) return 'Hãy chọn bệnh viện, hoặc ghi rõ tên nơi khám.'
  return ''
}

// Phần bác sĩ trong dữ liệu gửi máy chủ. Bài cũ chưa gắn danh bạ: không gửi gì (giữ nguyên).
export const selectionPayload = (sel, specialty = '') => {
  if (sel?.mode === 'existing') return { doctorId: sel.doctor._id }
  if (sel?.mode === 'new') {
    return {
      newDoctor: {
        name: sel.name.trim(),
        specialty,
        ...(sel.facilityId ? { facilityId: sel.facilityId } : { facilityName: sel.facilityName.trim(), city: CITY })
      }
    }
  }
  return {}
}

// Bác sĩ, nơi khám hiển thị ở bản xem trước
export const selectionPreview = (sel) => {
  if (sel?.mode === 'existing') return { doctor: sel.doctor.doctor, workplace: sel.doctor.workplace, city: sel.doctor.city, doctorVerified: sel.doctor.verification === 'verified' }
  if (sel?.mode === 'legacy') return { doctor: sel.name, workplace: sel.workplace, city: sel.city, doctorVerified: false }
  if (sel?.mode === 'new') return { doctor: sel.name.trim(), workplace: sel.facilityName.trim(), city: sel.city, doctorVerified: false }
  return { doctor: '', workplace: '', city: '', doctorVerified: false }
}
