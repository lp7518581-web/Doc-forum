export const SPECIALTIES = [
  'Tim mạch',
  'Nội tiết',
  'Da liễu',
  'Nhi khoa',
  'Sản phụ khoa',
  'Ngoại tổng quát',
  'Tai mũi họng',
  'Răng hàm mặt',
  'Mắt',
  'Tâm thần'
]

// Doc Forum chỉ phục vụ khu vực Hà Nội: mọi bác sĩ, bệnh viện, bài đánh giá đều ở đây
export const CITY = 'Hà Nội'

// Danh sách bệnh viện dự phòng khi chưa tải được danh bạ từ máy chủ
export const WORKPLACES_BY_CITY = {
  [CITY]: [
    'Bệnh viện Bạch Mai',
    'Bệnh viện Hữu nghị Việt Đức',
    'Bệnh viện K',
    'Bệnh viện Phụ sản Trung ương',
    'Bệnh viện Quân y 108',
    'Bệnh viện Đại học Y Hà Nội',
    'Bệnh viện E Trung ương',
    'Bệnh viện Nhi Trung ương',
    'Bệnh viện Mắt Trung ương',
    'Bệnh viện Da liễu Trung ương',
    'Bệnh viện Tai Mũi Họng Trung ương',
    'Bệnh viện Thanh Nhàn',
    'Bệnh viện Xanh Pôn'
  ]
}

export const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'liked', label: 'Nhiều lượt thích' },
  { value: 'rated', label: 'Điểm cao nhất' }
]

// Hai loại bài trên bảng tin, theo thứ tự hiện: Thảo luận đứng trước Đánh giá bác sĩ.
// Bài cũ không có trường kind là bài đánh giá.
export const POST_KINDS = [
  { value: 'discussion', label: 'Thảo luận, chia sẻ', short: 'Thảo luận' },
  { value: 'review', label: 'Đánh giá bác sĩ', short: 'Đánh giá' }
]

// Tab đang xem nằm trên URL: ?loai=thao-luan | ?loai=danh-gia; không ghi = tab đầu (Thảo luận).
// Đường dẫn cũ chỉ có bộ lọc của bài đánh giá (bệnh viện, xếp theo điểm) vẫn mở tab Đánh giá.
const KIND_PARAM = { discussion: 'thao-luan', review: 'danh-gia' }
export const DEFAULT_KIND = POST_KINDS[0].value
export const kindFromParams = (params) => {
  const v = params.get('loai')
  if (v === KIND_PARAM.review) return 'review'
  if (v === KIND_PARAM.discussion) return 'discussion'
  if (params.get('workplace') || params.get('sort') === 'rated') return 'review'
  return DEFAULT_KIND
}
export const setKindParam = (params, kind) => {
  if (kind === DEFAULT_KIND) params.delete('loai')
  else params.set('loai', KIND_PARAM[kind])
  return params
}
// Đường dẫn tới bảng tin ở đúng tab, kèm bộ lọc: forumUrl('review', { specialty: 'Nhi khoa' })
export const forumUrl = (kind = DEFAULT_KIND, extra = {}) => {
  const p = setKindParam(new URLSearchParams(Object.entries(extra).filter(([, v]) => v)), kind)
  const qs = p.toString()
  return qs ? `/forum?${qs}` : '/forum'
}
export const kindOf = (post) => (post?.kind === 'discussion' ? 'discussion' : 'review')
export const isDiscussion = (post) => kindOf(post) === 'discussion'

// Trạng thái duyệt bài (máy chủ: services/moderationService.js). Bài cũ không có status coi như đã đăng.
export const postStatus = (post) => (['pending', 'rejected', 'hidden'].includes(post?.status) ? post.status : 'published')
export const isPublicPost = (post) => postStatus(post) === 'published'

export const EMPTY_FILTERS = { specialty: '', city: '', workplace: '', sort: 'newest' }

// Liên hệ quản trị viên
export const CONTACT_TOPICS = [
  { value: 'feedback', label: 'Góp ý cho Doc Forum' },
  { value: 'report_post', label: 'Báo cáo bài viết sai hoặc vi phạm' },
  { value: 'bug', label: 'Lỗi kỹ thuật' },
  { value: 'account', label: 'Tài khoản' },
  { value: 'other', label: 'Khác' }
]
export const CONTACT_TOPIC_LABEL = Object.fromEntries(CONTACT_TOPICS.map((t) => [t.value, t.label]))
// Báo cáo bài viết giờ gửi ngay trên bài; chủ đề này chỉ còn để hiển thị các yêu cầu cũ
export const CONTACT_TOPICS_SELECTABLE = CONTACT_TOPICS.filter((t) => t.value !== 'report_post')

// Lý do báo cáo một bài viết (khớp REPORT_REASONS ở máy chủ)
export const REPORT_REASONS = [
  { value: 'wrong_info', label: 'Thông tin sai', hint: 'Sai tên bác sĩ, bệnh viện, chuyên khoa hoặc kể không đúng sự thật' },
  { value: 'offensive', label: 'Xúc phạm, quấy rối', hint: 'Lời lẽ thô tục, công kích cá nhân bác sĩ hoặc người khác' },
  { value: 'spam', label: 'Quảng cáo, spam', hint: 'Rao bán thuốc, dịch vụ, đường dẫn lạ hoặc đăng lặp lại' },
  { value: 'personal_info', label: 'Lộ thông tin cá nhân', hint: 'Số điện thoại, CCCD, địa chỉ, hồ sơ bệnh án của ai đó' },
  { value: 'dangerous', label: 'Lời khuyên y khoa nguy hiểm', hint: 'Khuyên tự dùng thuốc, bỏ điều trị hoặc mẹo chữa bệnh có hại' },
  { value: 'other', label: 'Lý do khác', hint: 'Mô tả ngắn vấn đề bạn thấy' }
]
export const REPORT_REASON_LABEL = { ...Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label])), contact: 'Gửi qua Liên hệ' }

export const CONTACT_STATUSES = [
  { value: 'new', label: 'Mới' },
  { value: 'in_progress', label: 'Đang xử lý' },
  { value: 'resolved', label: 'Đã xong' }
]
export const CONTACT_STATUS_LABEL = Object.fromEntries(CONTACT_STATUSES.map((s) => [s.value, s.label]))
