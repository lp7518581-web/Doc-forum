/* eslint-disable no-console */
// Thu gọn danh bạ về khu vực Hà Nội.
//   npm run prune:outside-hanoi              → ghi vào database trong .env
//   npm run prune:outside-hanoi -- --dry-run → chỉ in ra sẽ làm gì
//
// Chỉ xoá bác sĩ ngoài Hà Nội chưa có bài viết nào, rồi bệnh viện ngoài Hà Nội không còn bác sĩ nào.
// Bài viết không bao giờ bị xoá: bài về bác sĩ ngoài Hà Nội (nếu có) chỉ được liệt kê để quản trị viên xem.
import { CLOSE_DB, CONNECT_DB, GET_DB } from '~/config/mongodb'
import { CITY } from '~/data/facilities'

const dryRun = process.argv.includes('--dry-run')

async function run() {
  const db = GET_DB()
  const outside = { city: { $ne: CITY } }
  console.log(dryRun ? '🔎 Chạy thử (--dry-run): không ghi gì vào database.\n' : `🛠  Thu gọn danh bạ về ${CITY}.\n`)

  const doctors = await db.collection('doctors').find(outside, { projection: { _id: 1, doctor: 1, city: 1 } }).toArray()
  const removable = []
  const kept = []
  for (const d of doctors) {
    const used = await db.collection('posts').countDocuments({ $or: [{ doctorId: d._id }, { doctor: d.doctor, doctorId: { $exists: false } }] }, { limit: 1 })
    ;(used ? kept : removable).push(d)
  }

  const facilities = await db.collection('facilities').find(outside, { projection: { _id: 1, name: 1, city: 1 } }).toArray()
  const removableIds = removable.map((d) => d._id)
  const emptyFacilities = []
  for (const f of facilities) {
    const left = await db.collection('doctors').countDocuments({ facilityId: f._id, _id: { $nin: removableIds } }, { limit: 1 })
    if (!left) emptyFacilities.push(f)
  }

  if (!dryRun) {
    await db.collection('doctors').deleteMany({ _id: { $in: removableIds } })
    await db.collection('facilities').deleteMany({ _id: { $in: emptyFacilities.map((f) => f._id) } })
  }

  const verb = dryRun ? 'sẽ bị xoá' : 'đã xoá'
  console.log(`🩺 Bác sĩ ngoài ${CITY}: ${removable.length} ${verb}, ${kept.length} giữ lại vì đã có bài viết.`)
  kept.forEach((d) => console.log(`   • giữ BS. ${d.doctor} (${d.city || 'chưa rõ tỉnh'})`))
  console.log(`🏥 Bệnh viện ngoài ${CITY}: ${emptyFacilities.length} ${verb}, ${facilities.length - emptyFacilities.length} giữ lại vì còn bác sĩ.`)

  const posts = await db.collection('posts').countDocuments({ kind: { $ne: 'discussion' }, city: { $nin: [CITY, '', null] } })
  console.log(`📝 Bài đánh giá ghi nơi khám ngoài ${CITY}: ${posts} (không xoá; xem trong Quản trị → Bài viết).`)
}

CONNECT_DB()
  .then(run)
  .then(() => console.log('\n✅ Xong.'))
  .catch((error) => {
    console.error('❌ Lỗi:', error)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB())
