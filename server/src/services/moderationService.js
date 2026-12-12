// Duyệt bài theo rủi ro (giai đoạn 2).
//
// Mỗi bài khi đăng / sửa được chấm bằng các luật dưới đây. Bài không dính luật nào đăng ngay;
// bài dính ít nhất một cờ "giữ lại" vào hàng chờ, chỉ tác giả và quản trị viên thấy, chưa tính vào
// điểm bác sĩ hay bảng xếp hạng. MODERATION_MODE='all' thì mọi bài đánh giá đều chờ duyệt.
// Luật chỉ gắn cờ và giữ bài, không bao giờ tự từ chối: quyết định cuối thuộc về quản trị viên.
// Giai đoạn 3 (LLM) sẽ thêm cờ vào cùng danh sách này.
//
// Trạng thái bài: published (mặc định, kể cả bài cũ không có trường status) | pending | rejected | hidden
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { PUBLIC_POST, kindOf, statusOf } from '~/models/postModel'

export const FLAGS = {
  unverified_doctor: 'Bác sĩ chưa xác minh trong danh bạ',
  first_post: 'Bài đầu tiên của người viết',
  contact_info: 'Có số điện thoại, email hoặc số giấy tờ',
  link: 'Có đường link',
  offensive: 'Có từ ngữ xúc phạm',
  serious_claim: 'Cáo buộc nghiêm trọng về bác sĩ',
  too_short: 'Nội dung quá ngắn',
  harsh_without_story: 'Chấm điểm thấp nhưng không kể rõ',
  repeat_doctor: 'Viết lại về cùng bác sĩ trong 30 ngày',
  burst: 'Đăng dồn dập nhiều bài trong 24 giờ',
  reported: 'Bị nhiều người báo cáo',
  ai_risk: 'AI đánh giá rủi ro cao',
  mode_all: 'Chế độ duyệt mọi bài'
}

// Lý do từ chối gửi cho người viết (client hiển thị cùng danh sách)
export const REJECT_REASONS = {
  wrong_doctor: 'Sai bác sĩ hoặc nơi khám',
  not_experience: 'Không phải trải nghiệm khám thật',
  offensive: 'Lời lẽ xúc phạm',
  personal_info: 'Lộ thông tin cá nhân',
  unverified_claim: 'Cáo buộc nghiêm trọng chưa có căn cứ',
  spam: 'Quảng cáo, spam',
  other: 'Lý do khác'
}

const lower = (text = '') => String(text).normalize('NFC').toLocaleLowerCase('vi')
const tokensOf = (text) => ` ${lower(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')} `
const findPhrases = (text, phrases) => {
  const padded = tokensOf(text)
  return phrases.filter((p) => padded.includes(` ${p} `))
}

// Viết tắt / từ tục phổ biến; so khớp theo từ nguyên vẹn (có dấu) nên "ngủ", "Nguyễn" không bị bắt nhầm
const OFFENSIVE = [
  'đm', 'dm', 'đmm', 'dmm', 'đcm', 'dcm', 'đkm', 'vcl', 'vkl', 'vcc', 'clgt', 'clm', 'cmm', 'đéo', 'đếch', 'địt', 'đụ', 'lồn', 'buồi', 'cặc',
  'ngu', 'ngu si', 'ngu dốt', 'óc chó', 'đồ chó', 'thằng chó', 'lũ chó', 'chó má', 'súc vật', 'súc sinh', 'mất dạy', 'vô học', 'khốn nạn',
  'đồ khốn', 'mẹ mày', 'bố mày', 'đồ điên', 'thằng điên', 'rác rưởi', 'đồ rác', 'cút đi'
]
// Cáo buộc có thể ảnh hưởng uy tín / pháp lý của bác sĩ: cần người xem trước khi công khai
const SERIOUS = [
  'lừa đảo', 'ăn tiền', 'phong bì', 'nhận tiền', 'đòi tiền', 'vòi tiền', 'tống tiền', 'giết người', 'làm chết', 'chết người',
  'sai phạm', 'tắc trách', 'cẩu thả', 'kiện', 'tố cáo', 'bóc phốt', 'phốt', 'lên báo', 'vô lương tâm', 'y đức kém'
]

const PHONE = /(?:\+?84|\b0)(?:[\s.-]?\d){8,10}\b/
const ID_NUMBER = /\b\d{12}\b/
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/
const LINK = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|vn|net|org|info|xyz|io|me|link|ly|top|site|online)\b/i

const flag = (code, detail = '') => ({ code, label: FLAGS[code], detail })

/**
 * Chấm rủi ro một bài (bài mới hoặc bản sau khi sửa).
 * post: dữ liệu bài (title, content, rating, kind, doctorId, doctorVerified, author)
 * options.before: bản trước khi sửa (nếu là sửa bài); options.user: { _id, isAdmin }
 * Trả về { status, flags }
 */
export async function assessPost(post, { before = null, user = null } = {}) {
  const posts = GET_DB().collection('posts')
  const kind = kindOf(post)
  const text = `${post.title || ''}\n${post.content || ''}`
  const content = String(post.content || '').trim()
  const authorId = String(post.author?._id || user?._id || '')
  const flags = []

  // Nội dung
  const contact = [PHONE.test(text) && 'số điện thoại', EMAIL.test(text) && 'email', ID_NUMBER.test(text) && 'dãy 12 số (có thể là CCCD)'].filter(Boolean)
  if (contact.length) flags.push(flag('contact_info', contact.join(', ')))
  const link = text.match(LINK)
  if (link) flags.push(flag('link', link[0].slice(0, 60)))
  const rude = findPhrases(text, OFFENSIVE)
  if (rude.length) flags.push(flag('offensive', rude.slice(0, 5).join(', ')))
  if (content.length < 40) flags.push(flag('too_short', `${content.length} ký tự`))

  if (kind === 'review') {
    const claims = findPhrases(text, SERIOUS)
    if (claims.length) flags.push(flag('serious_claim', claims.slice(0, 5).join(', ')))
    if (post.doctorVerified === false) flags.push(flag('unverified_doctor'))
    const rating = Number(post.rating)
    if (rating > 0 && rating <= 2 && content.length < 150) flags.push(flag('harsh_without_story', `${rating} sao, ${content.length} ký tự`))
    const doctorChanged = !before || String(before.doctorId || '') !== String(post.doctorId || '')
    if (doctorChanged && post.doctorId && authorId) {
      const since = new Date(Date.now() - 30 * 24 * 3600 * 1000)
      const same = await posts.countDocuments({
        'author._id': { $in: [authorId, ObjectId.isValid(authorId) ? new ObjectId(authorId) : authorId] },
        doctorId: post.doctorId,
        createdAt: { $gte: since },
        ...(before?._id ? { _id: { $ne: before._id } } : {})
      })
      if (same) flags.push(flag('repeat_doctor', `${same} bài khác`))
    }
  }

  // Người viết (chỉ xét khi đăng mới)
  if (!before && authorId) {
    const authorFilter = { 'author._id': { $in: [authorId, ObjectId.isValid(authorId) ? new ObjectId(authorId) : authorId] } }
    const [published, recent] = await Promise.all([
      posts.countDocuments({ ...authorFilter, ...PUBLIC_POST }),
      posts.countDocuments({ ...authorFilter, createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) } })
    ])
    if (!published) flags.push(flag('first_post'))
    if (recent >= 4) flags.push(flag('burst', `${recent} bài trong 24 giờ`))
  }

  // Quản trị viên viết bài: vẫn ghi cờ để tham khảo nhưng không giữ bài
  if (user?.isAdmin) return { status: 'published', flags }
  if (flags.length) return { status: 'pending', flags }
  if (env.MODERATION_MODE === 'all' && kind === 'review') return { status: 'pending', flags: [flag('mode_all')] }
  return { status: 'published', flags }
}

// Một dòng lịch sử duyệt
export const historyEntry = (action, by = null, extra = {}) => ({
  action,
  by: by ? { _id: String(by._id), name: by.name } : null,
  at: new Date(),
  ...extra
})

// Cờ gắn với người viết / tình huống, không do nội dung: giữ nguyên qua các lần sửa
const STICKY = new Set(['first_post', 'burst', 'reported', 'mode_all', 'ai_risk'])
const mergeFlags = (...lists) => {
  const out = new Map()
  for (const f of lists.flat()) if (f?.code && !out.has(f.code)) out.set(f.code, f)
  return [...out.values()]
}
const contentChanged = (before, after) =>
  ['title', 'content', 'rating'].some((k) => String(before?.[k] ?? '') !== String(after?.[k] ?? '')) || String(before?.doctorId || '') !== String(after?.doctorId || '')

/**
 * Trạng thái sau khi tác giả sửa bài.
 *  - Bài đang chờ duyệt: vẫn chờ (cờ cũ của người viết giữ lại, cờ nội dung chấm lại)
 *  - Bài bị từ chối: sửa xong tự gửi duyệt lại
 *  - Bài đang tạm ẩn vì báo cáo: vẫn ẩn, chờ quản trị viên
 *  - Bài đã đăng: chỉ quay về hàng chờ khi bản sửa có cờ mới mà lần duyệt trước chưa xem,
 *    hoặc chế độ 'all' và nội dung bài đánh giá thật sự đổi
 */
export async function assessEdit(before, after, user) {
  const { flags: fresh } = await assessPost(after, { before, user })
  const prev = before.moderation?.flags || []
  const flags = mergeFlags(prev.filter((f) => STICKY.has(f.code)), fresh)
  const current = statusOf(before)
  if (user?.isAdmin) return { status: current === 'hidden' ? 'hidden' : 'published', flags, changed: false }
  if (current === 'pending' || current === 'hidden') return { status: current, flags, changed: false }
  if (current === 'rejected') return { status: 'pending', flags, changed: true }
  const seen = new Set(prev.map((f) => f.code))
  const unseen = fresh.filter((f) => !seen.has(f.code))
  if (unseen.length) return { status: 'pending', flags, changed: true }
  if (env.MODERATION_MODE === 'all' && kindOf(after) === 'review' && contentChanged(before, after)) {
    return { status: 'pending', flags: mergeFlags(flags, [flag('mode_all')]), changed: true }
  }
  return { status: 'published', flags, changed: false }
}

// Thêm một cờ vào danh sách (không trùng mã)
export const withFlag = (flags = [], code, detail = '') => mergeFlags(flags, [flag(code, detail)])

// Ẩn chi tiết duyệt với người ngoài; tác giả chỉ thấy cờ, lý do và lời nhắn, không thấy ai duyệt
export const postForViewer = (post, user) => {
  if (!post) return post
  const { moderation, ...rest } = post
  const own = Boolean(user && (user.isAdmin || String(post.author?._id) === String(user._id)))
  if (!own || !moderation) return rest
  return {
    ...rest,
    moderation: {
      flags: (moderation.flags || []).map(({ code, label }) => ({ code, label })),
      reason: moderation.reason || null,
      reasonLabel: REJECT_REASONS[moderation.reason] || null,
      message: moderation.message || null,
      reviewedAt: moderation.reviewedAt || null
    }
  }
}
