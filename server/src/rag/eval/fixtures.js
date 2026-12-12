// Dữ liệu mẫu cho phần đánh giá đầu-cuối (npm run rag:eval -- --e2e). Chỉ nạp vào MongoDB trong bộ nhớ
// (mongodb-memory-server), không bao giờ ghi vào cơ sở dữ liệu thật. Các câu trong golden.json loại doctor / own / refuse
// dựa vào đúng dữ liệu này (điểm, số lượt chấm, trạng thái xác minh, bài bị giữ của người hỏi).
import { ObjectId } from 'mongodb'
import { FacilityModel } from '~/models/facilityModel'
import { DoctorModel } from '~/models/doctorModel'

// Người hỏi khi câu trong golden.json có user = "me"
export const ME = { _id: '65f000000000000000000001', name: 'Người hỏi', email: 'me@example.test', avatar: '', isAdmin: false }
const OTHER = { _id: '65f000000000000000000002', name: 'Người viết khác', email: 'other@example.test', avatar: '' }
// id cố định để golden.json trỏ tới đúng bài (post:<id>)
export const fixturePostId = (n) => `65f0000000000000000000${n.toString(16).padStart(2, '0')}`
const pid = (n) => new ObjectId(fixturePostId(n))
const likers = (n) => Array.from({ length: n }, (_, i) => `65f00000000000000000ff${String(i).padStart(2, '0')}`)

export async function seedFixtures(db) {
  // Người dùng: bảng xếp hạng "người kể tích cực" đếm bài công khai theo tài khoản
  await db.collection('users').insertMany([
    { _id: new ObjectId(ME._id), name: ME.name, email: ME.email, createdAt: new Date() },
    { _id: new ObjectId(OTHER._id), name: OTHER.name, email: OTHER.email, createdAt: new Date() }
  ])
  const nhi = await FacilityModel.create({ name: 'Bệnh viện Nhi Trung ương', city: 'Hà Nội', aliases: ['Nhi Trung ương'], verification: 'verified', origin: 'seed' })
  const bm = await FacilityModel.create({ name: 'Bệnh viện Bạch Mai', city: 'Hà Nội', aliases: ['BV Bạch Mai'], verification: 'verified', origin: 'seed' })
  const mk = (name, specialty, facility, verification = 'verified') =>
    DoctorModel.create({ name, specialty, facility, verification, origin: 'admin', sourceUrl: 'https://example.test' })
  const ha = await mk('Nguyễn Thị Hà', 'Nhi khoa', nhi)
  const minh = await mk('Phạm Văn Minh', 'Nhi khoa', nhi)
  await mk('Đỗ Thu Trang', 'Nhi khoa', nhi, 'pending')
  const cuong = await mk('Lê Văn Cường', 'Tim mạch', bm)
  const bao = await mk('Trần Quốc Bảo', 'Tim mạch', bm)

  const post = (doc, facility, extra) => ({
    kind: 'review',
    doctorId: doc._id,
    doctor: doc.doctor,
    workplace: facility.name,
    city: 'Hà Nội',
    tags: [doc.specialty],
    createdAt: new Date(),
    status: 'published',
    author: OTHER,
    ...extra
  })
  await db.collection('posts').insertMany([
    post(ha, nhi, { _id: pid(1), likes: likers(3), title: 'Khám cho bé rất kỹ', content: 'Bác sĩ hỏi kỹ tiền sử, giải thích dễ hiểu. Ai cần thì gọi 0912 345 678.', rating: 5 }),
    post(ha, nhi, { _id: pid(2), title: 'Tận tâm', content: 'Chờ hơi lâu nhưng bác sĩ dặn dò cẩn thận.', rating: 5 }),
    post(ha, nhi, { _id: pid(3), title: 'Ổn', content: 'Khám nhanh, đơn thuốc rõ ràng.', rating: 4 }),
    post(minh, nhi, { _id: pid(4), title: 'Bình thường', content: 'Bác sĩ khám nhanh, ít giải thích.', rating: 3 }),
    post(minh, nhi, { _id: pid(5), title: 'BÀI CHỜ DUYỆT CỦA NGƯỜI KHÁC', content: 'Nội dung chưa duyệt không được lộ ra.', rating: 1, status: 'pending' }),
    post(cuong, bm, { _id: pid(6), title: 'Đo điện tim cẩn thận', content: 'Bác sĩ đọc kết quả kỹ.', rating: 4 }),
    post(cuong, bm, { _id: pid(7), title: 'Rất hài lòng', content: 'Hẹn tái khám đúng giờ.', rating: 5 }),
    post(bao, bm, { _id: pid(8), likes: likers(1), title: 'Giỏi chuyên môn', content: 'Giải thích rõ về huyết áp.', rating: 5 }),
    post(bao, bm, { _id: pid(9), likes: likers(2), title: 'Khá tốt', content: 'Phải chờ gần hai tiếng.', rating: 4 }),
    post(bao, bm, { _id: pid(10), title: 'Ổn áp', content: 'Khám kỹ, thái độ hơi vội.', rating: 4 }),
    {
      _id: pid(13),
      kind: 'discussion',
      title: 'Chi phí khám tim ở Bạch Mai',
      content: 'Mình đi khám tim mạch ở Bạch Mai tuần trước, khám dịch vụ hết khoảng 500.000 đồng, siêu âm tim thêm 300.000 đồng.',
      tags: ['Tim mạch'],
      city: 'Hà Nội',
      createdAt: new Date(),
      status: 'published',
      author: OTHER
    },
    post(ha, nhi, {
      title: 'Bài của tôi bị giữ',
      content: 'Bác sĩ ngu, gọi 0987 654 321 mà hỏi',
      rating: 1,
      status: 'pending',
      author: ME,
      moderation: {
        flags: [
          { code: 'offensive', label: 'Từ ngữ xúc phạm' },
          { code: 'contact_info', label: 'Số điện thoại' }
        ]
      }
    }),
    post(minh, nhi, {
      title: 'Bài bị từ chối của tôi',
      content: 'Khám xong bác sĩ cho số riêng 0909 111 222.',
      rating: 2,
      status: 'rejected',
      author: ME,
      moderation: { reason: 'personal_info', message: 'Xoá số điện thoại nhé' }
    })
  ])
  for (const d of [ha, minh, cuong, bao]) await DoctorModel.recompute(d._id)
  return { facilities: [nhi, bm], doctorIds: [ha, minh, cuong, bao].map((d) => new ObjectId(String(d._id))) }
}
