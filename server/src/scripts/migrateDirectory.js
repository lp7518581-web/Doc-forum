/* eslint-disable no-console */
// Chuyển dữ liệu sang danh bạ bác sĩ (giai đoạn 1). Chạy một lần, chạy lại không sao:
//   npm run migrate:directory            → ghi vào database trong .env
//   npm run migrate:directory -- --dry-run → chỉ in ra sẽ làm gì, không ghi
//
// 1. Nạp danh mục bệnh viện gốc (facilities), bỏ qua bệnh viện đã có.
// 2. Gom các bài đánh giá cũ (tên bác sĩ gõ tay, chưa có doctorId) theo tên + nơi khám,
//    tạo bác sĩ "chờ xác minh" (origin: legacy) hoặc khớp vào bác sĩ đã có, rồi gắn doctorId cho bài.
// 3. Xoá hồ sơ bác sĩ kiểu cũ (dẫn xuất từ tên) và tạo chỉ mục.
import { CLOSE_DB, CONNECT_DB, GET_DB } from '~/config/mongodb'
import { CITIES, SEED_FACILITIES, SPECIALTIES } from '~/data/facilities'
import { FacilityModel } from '~/models/facilityModel'
import { DoctorModel, doctorFieldsForPost } from '~/models/doctorModel'
import { cleanDoctorName, doctorNameKey, facilityKey } from '~/utils/textKey'

const dryRun = process.argv.includes('--dry-run')

async function run() {
  await CONNECT_DB()
  const db = GET_DB()
  console.log(dryRun ? '🔎 Chạy thử (--dry-run): không ghi gì vào database.\n' : '🛠  Bắt đầu chuyển dữ liệu sang danh bạ.\n')

  // 1. Danh mục bệnh viện gốc
  let seeded = 0
  if (dryRun) {
    for (const f of SEED_FACILITIES) if (!(await FacilityModel.findMatch(f.name, f.city))) seeded += 1
  } else {
    seeded = await FacilityModel.seed(SEED_FACILITIES)
  }
  console.log(`🏥 Bệnh viện gốc: ${seeded} bệnh viện ${dryRun ? 'sẽ được' : 'đã được'} thêm (${SEED_FACILITIES.length - seeded} đã có sẵn).`)

  // 2. Bài đánh giá cũ chưa gắn bác sĩ
  const legacy = await db
    .collection('posts')
    .find({ kind: { $ne: 'discussion' }, doctorId: { $exists: false } }, { projection: { doctor: 1, workplace: 1, city: 1, tags: 1 } })
    .toArray()
  const groups = new Map()
  const skipped = []
  for (const post of legacy) {
    const name = cleanDoctorName(post.doctor || '')
    const key = doctorNameKey(name)
    if (!key) {
      skipped.push(post)
      continue
    }
    const city = CITIES.includes(post.city) ? post.city : ''
    const groupKey = `${key}|${city}|${facilityKey(post.workplace || '')}`
    if (!groups.has(groupKey)) groups.set(groupKey, { name, city, workplace: String(post.workplace || '').trim(), posts: [] })
    groups.get(groupKey).posts.push(post)
  }
  console.log(`📝 Bài đánh giá cũ chưa gắn bác sĩ: ${legacy.length} bài → ${groups.size} bác sĩ khác nhau${skipped.length ? `, ${skipped.length} bài không ghi tên bác sĩ (giữ nguyên)` : ''}.`)

  let linked = 0
  let newDoctors = 0
  let reusedDoctors = 0
  let newFacilities = 0
  for (const group of groups.values()) {
    // Nơi khám: khớp danh bạ, không có thì tạo bệnh viện "chờ xác minh" (khi biết tỉnh)
    let facility = group.workplace ? await FacilityModel.findMatch(group.workplace, group.city) : null
    // Chạy thử: danh mục gốc chưa được ghi, so với danh sách trong code
    if (!facility && dryRun && group.workplace) {
      const key = facilityKey(group.workplace)
      const seed = SEED_FACILITIES.find((f) => (!group.city || f.city === group.city) && [f.name, ...(f.aliases || [])].some((n) => facilityKey(n) === key))
      if (seed) facility = { name: seed.name }
    }
    if (!facility && group.workplace && group.city && group.workplace.length >= 3) {
      newFacilities += 1
      if (!dryRun) facility = (await FacilityModel.propose(group.workplace, group.city, null, 'legacy')).facility
    }

    let doctor = await DoctorModel.findDuplicate(doctorNameKey(group.name), facility?._id || null)
    if (doctor) reusedDoctors += 1
    else {
      newDoctors += 1
      if (!dryRun) {
        const tagCounts = {}
        group.posts.flatMap((p) => p.tags || []).forEach((t) => (tagCounts[t] = (tagCounts[t] || 0) + 1))
        const specialty = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a]).find((t) => SPECIALTIES.includes(t)) || ''
        doctor = await DoctorModel.create({ name: group.name, facility, specialty, verification: 'pending', origin: 'legacy' })
      }
    }
    if (dryRun) {
      console.log(`   • BS. ${group.name} — ${facility ? facility.name : group.workplace || 'chưa rõ nơi khám'}${group.city ? `, ${group.city}` : ''}: ${group.posts.length} bài${doctor ? ' (khớp bác sĩ đã có)' : ''}`)
      continue
    }
    await db.collection('posts').updateMany({ _id: { $in: group.posts.map((p) => p._id) } }, { $set: doctorFieldsForPost(doctor) })
    await DoctorModel.recompute(doctor._id)
    linked += group.posts.length
  }
  console.log(`👩‍⚕️ Bác sĩ: ${newDoctors} ${dryRun ? 'sẽ tạo mới' : 'tạo mới'} (chờ xác minh), ${reusedDoctors} khớp vào bác sĩ đã có. Nơi khám mới chờ xác minh: ${newFacilities}.`)

  if (!dryRun) {
    // 3. Hồ sơ kiểu cũ không còn dùng; bài không ghi tên bác sĩ vẫn giữ hồ sơ kiểu cũ của mình (nếu có)
    const { deletedCount } = await db.collection('doctors').deleteMany({ origin: { $exists: false } })
    for (const name of new Set(skipped.map((p) => p.doctor).filter(Boolean))) await DoctorModel.recomputeLegacy(name)
    await db.collection('doctors').createIndex({ nameKey: 1, facilityId: 1 })
    await db.collection('doctors').createIndex({ verification: 1, rating: -1 })
    await db.collection('facilities').createIndex({ city: 1, nameKey: 1 })
    await db.collection('posts').createIndex({ doctorId: 1 })
    console.log(`🔗 Đã gắn ${linked} bài vào danh bạ, xoá ${deletedCount} hồ sơ bác sĩ kiểu cũ, tạo chỉ mục.`)
    console.log('\n✅ Xong. Vào Quản trị → Danh bạ để đối chiếu và xác minh các bác sĩ "chờ xác minh".')
  } else {
    console.log('\nChạy lại không có --dry-run để ghi thật.')
  }
}

run()
  .catch((error) => {
    console.error('❌ Lỗi khi chuyển dữ liệu:', error)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB())
