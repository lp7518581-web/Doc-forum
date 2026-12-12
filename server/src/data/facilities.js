// Doc Forum chỉ phục vụ khu vực Hà Nội
export const CITY = 'Hà Nội'

// Danh mục bệnh viện Hà Nội khởi tạo cho danh bạ (nạp bằng `npm run migrate:directory`).
// Tên giữ đúng như danh sách gợi ý cũ của form đăng bài để bài cũ tự khớp vào đúng bệnh viện.
// aliases: cách người dùng hay gọi tắt, dùng khi so khớp tên gõ tay.
// Quản trị viên bổ sung / sửa tiếp trong trang Quản trị → Danh bạ.
export const SEED_FACILITIES = [
  // Hà Nội
  { city: 'Hà Nội', name: 'Bệnh viện Bạch Mai', aliases: ['Bạch Mai'] },
  { city: 'Hà Nội', name: 'Bệnh viện Hữu nghị Việt Đức', aliases: ['Việt Đức', 'Bệnh viện Việt Đức'] },
  { city: 'Hà Nội', name: 'Bệnh viện K', aliases: ['Bệnh viện K Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Phụ sản Trung ương', aliases: ['Phụ sản Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Quân y 108', aliases: ['Bệnh viện 108', 'Viện 108', 'Trung ương Quân đội 108'] },
  { city: 'Hà Nội', name: 'Bệnh viện Đại học Y Hà Nội', aliases: ['Đại học Y Hà Nội'] },
  { city: 'Hà Nội', name: 'Bệnh viện E Trung ương', aliases: ['Bệnh viện E'] },
  { city: 'Hà Nội', name: 'Bệnh viện Nhi Trung ương', aliases: ['Nhi Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Mắt Trung ương', aliases: ['Mắt Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Da liễu Trung ương', aliases: ['Da liễu Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Tai Mũi Họng Trung ương', aliases: ['Tai Mũi Họng Trung ương'] },
  { city: 'Hà Nội', name: 'Bệnh viện Thanh Nhàn', aliases: ['Thanh Nhàn'] },
  { city: 'Hà Nội', name: 'Bệnh viện Xanh Pôn', aliases: ['Saint Paul', 'Xanh Pôn'] }
]

// Tỉnh / thành hợp lệ (khớp CITIES ở client)
export const CITIES = [...new Set(SEED_FACILITIES.map((f) => f.city))]

// Chuyên khoa hợp lệ (khớp SPECIALTIES ở client)
export const SPECIALTIES = ['Tim mạch', 'Nội tiết', 'Da liễu', 'Nhi khoa', 'Sản phụ khoa', 'Ngoại tổng quát', 'Tai mũi họng', 'Răng hàm mặt', 'Mắt', 'Tâm thần']
