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

export const WORKPLACES_BY_CITY = {
  'Hà Nội': [
    'Bệnh viện Bạch Mai',
    'Bệnh viện Hữu nghị Việt Đức',
    'Bệnh viện K',
    'Bệnh viện Phụ sản Trung ương',
    'Bệnh viện Quân y 108',
    'Bệnh viện Đại học Y Hà Nội',
    'Bệnh viện E Trung ương'
  ],
  'TP. Hồ Chí Minh': [
    'Bệnh viện Chợ Rẫy',
    'Bệnh viện Nhi Đồng 1',
    'Bệnh viện Nhi Đồng 2',
    'Bệnh viện Từ Dũ',
    'Bệnh viện Nhân dân Gia Định',
    'Bệnh viện 115'
  ],
  'Đà Nẵng': ['Bệnh viện Đà Nẵng', 'Bệnh viện C Đà Nẵng', 'Bệnh viện Phụ sản - Nhi Đà Nẵng'],
  'Hải Phòng': ['Bệnh viện Hữu nghị Việt Tiệp', 'Bệnh viện Trẻ em Hải Phòng', 'Bệnh viện Phụ sản Hải Phòng'],
  'Cần Thơ': ['Bệnh viện Đa khoa Trung ương Cần Thơ', 'Bệnh viện Nhi đồng Cần Thơ', 'Bệnh viện Phụ sản Cần Thơ'],
  'Bình Dương': ['Bệnh viện Đa khoa tỉnh Bình Dương', 'Bệnh viện Quốc tế Becamex', 'Bệnh viện Hoàn Hảo'],
  'Đồng Nai': ['Bệnh viện Đa khoa Đồng Nai', 'Bệnh viện Nhi Đồng Nai', 'Bệnh viện Thống Nhất Đồng Nai'],
  'Nghệ An': ['Bệnh viện Hữu nghị Đa khoa Nghệ An', 'Bệnh viện Sản Nhi Nghệ An', 'Bệnh viện 115 Nghệ An'],
  'Thanh Hóa': ['Bệnh viện Đa khoa tỉnh Thanh Hóa', 'Bệnh viện Nhi Thanh Hóa', 'Bệnh viện Phụ sản Thanh Hóa'],
  'Thừa Thiên Huế': ['Bệnh viện Trung ương Huế', 'Bệnh viện Trường Đại học Y Dược Huế', 'Bệnh viện Quốc tế Huế']
}

export const CITIES = Object.keys(WORKPLACES_BY_CITY)

export const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'liked', label: 'Nhiều lượt thích' },
  { value: 'rated', label: 'Điểm cao nhất' }
]

// Hai loại bài trên bảng tin. Bài cũ không có trường kind là bài đánh giá.
export const POST_KINDS = [
  { value: 'review', label: 'Đánh giá bác sĩ', short: 'Đánh giá' },
  { value: 'discussion', label: 'Thảo luận, chia sẻ', short: 'Thảo luận' }
]
export const kindOf = (post) => (post?.kind === 'discussion' ? 'discussion' : 'review')
export const isDiscussion = (post) => kindOf(post) === 'discussion'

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
