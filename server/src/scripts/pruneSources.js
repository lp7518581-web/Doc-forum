/* eslint-disable no-console */
// Thu gọn danh bạ về các nguồn đang dùng (src/crawlers/index.js, hiện chỉ có Hello Bacsi).
//   npm run prune:sources              → ghi vào database trong .env
//   npm run prune:sources -- --dry-run → chỉ in ra sẽ làm gì
//
// 1. Bác sĩ do nguồn đã gỡ (Tâm Anh, Vinmec) tạo ra: xoá hết.
//    Bài đã viết về họ được giữ nguyên nội dung (tên bác sĩ, nơi khám vẫn hiện), chỉ bỏ liên kết tới hồ sơ đã xoá.
// 2. Bác sĩ có cả Hello Bacsi lẫn nguồn đã gỡ: bỏ mục nguồn đã gỡ, đường dẫn hồ sơ chuyển về Hello Bacsi.
// 3. Bệnh viện do lần đồng bộ tạo ra (origin: crawl) không còn bác sĩ nào: xoá. Danh mục bệnh viện gốc giữ nguyên.
// Bài viết không bao giờ bị xoá.
import { CLOSE_DB, CONNECT_DB, GET_DB } from '~/config/mongodb'
import { ACTIVE_SOURCE_KEYS } from '~/crawlers'
import { retireDoctorAccount } from '~/services/doctorAccountService'

const dryRun = process.argv.includes('--dry-run')

async function run() {
  const db = GET_DB()
  const doctors = db.collection('doctors')
  console.log(dryRun ? '🔎 Chạy thử (--dry-run): không ghi gì vào database.\n' : `🛠  Thu gọn danh bạ về nguồn: ${ACTIVE_SOURCE_KEYS.join(', ')}.\n`)

  // 1. Hồ sơ chỉ đến từ nguồn đã gỡ
  const stale = await doctors.find({ origin: 'crawl', 'sources.key': { $nin: ACTIVE_SOURCE_KEYS } }, { projection: { _id: 1, doctor: 1, workplace: 1, sources: 1 } }).toArray()
  // Kết nối dùng Stable API (strict) nên không có lệnh distinct
  const usedRows = await db
    .collection('posts')
    .find({ doctorId: { $in: stale.map((d) => d._id) } }, { projection: { doctorId: 1 } })
    .toArray()
  const used = new Set(usedRows.map((p) => String(p.doctorId)))
  const removable = stale
  const linked = stale.filter((d) => used.has(String(d._id)))
  const bySource = {}
  removable.forEach((d) => (d.sources || []).forEach((s) => (bySource[s.key] = (bySource[s.key] || 0) + 1)))

  // 2. Hồ sơ có cả nguồn đang dùng lẫn nguồn đã gỡ
  const mixed = await doctors.find({ 'sources.key': { $in: ACTIVE_SOURCE_KEYS }, sources: { $elemMatch: { key: { $nin: ACTIVE_SOURCE_KEYS } } } }).toArray()

  // 3. Bệnh viện do đồng bộ tạo ra, sau khi xoá không còn bác sĩ
  const removableIds = removable.map((d) => d._id)
  const crawledFacilities = await db
    .collection('facilities')
    .find({ origin: 'crawl' }, { projection: { _id: 1, name: 1 } })
    .toArray()
  const emptyFacilities = []
  for (const f of crawledFacilities) {
    const left = await doctors.countDocuments({ facilityId: f._id, _id: { $nin: removableIds } }, { limit: 1 })
    if (!left) emptyFacilities.push(f)
  }

  if (!dryRun) {
    await doctors.deleteMany({ _id: { $in: removableIds } })
    // Tài khoản bác sĩ của các hồ sơ đã xoá: không đăng nhập được nữa
    for (const id of removableIds) await retireDoctorAccount(id)
    // Máy chủ đối chiếu lại kho tri thức RAG theo định kỳ nên không cần báo thêm
    await db.collection('posts').updateMany({ doctorId: { $in: removableIds } }, { $unset: { doctorId: '' }, $set: { doctorVerified: false } })
    for (const d of mixed) {
      const active = d.sources.filter((s) => ACTIVE_SOURCE_KEYS.includes(s.key))
      await doctors.updateOne({ _id: d._id }, { $set: { sources: active, sourceUrl: active[0]?.url || d.sourceUrl, updatedAt: new Date() } })
    }
    await db.collection('facilities').deleteMany({ _id: { $in: emptyFacilities.map((f) => f._id) } })
  }

  const verb = dryRun ? 'sẽ bị xoá' : 'đã xoá'
  const detail = Object.entries(bySource)
    .map(([k, n]) => `${k} ${n}`)
    .join(', ')
  console.log(`🩺 Bác sĩ của nguồn đã gỡ: ${removable.length} ${verb}${detail ? ` (${detail})` : ''}.`)
  console.log(`📝 Bài viết về họ: ${usedRows.length} ${dryRun ? 'sẽ được' : 'đã được'} giữ lại, bỏ liên kết tới hồ sơ.`)
  linked.forEach((d) => console.log(`   • BS. ${d.doctor} · ${d.workplace || 'chưa rõ nơi làm việc'}`))
  console.log(`🔗 Bác sĩ có cả Hello Bacsi: ${mixed.length} ${dryRun ? 'sẽ được' : 'đã được'} bỏ mục nguồn đã gỡ.`)
  console.log(`🏥 Bệnh viện do đồng bộ tạo ra không còn bác sĩ: ${emptyFacilities.length} ${verb}.`)
  emptyFacilities.forEach((f) => console.log(`   • ${f.name}`))
  const left = await doctors.countDocuments({ 'sources.key': { $in: ACTIVE_SOURCE_KEYS } })
  const noPhoto = await doctors.countDocuments({ 'sources.key': { $in: ACTIVE_SOURCE_KEYS }, photoUrl: { $in: ['', null] } })
  console.log(`📋 Còn ${left} bác sĩ từ ${ACTIVE_SOURCE_KEYS.join(', ')}; ${noPhoto} chưa có ảnh${noPhoto ? ' (chạy npm run sync:directory để lấy ảnh)' : ''}.`)
}

CONNECT_DB()
  .then(run)
  .then(() => console.log('\n✅ Xong.'))
  .catch((error) => {
    console.error('❌ Lỗi:', error)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB())
