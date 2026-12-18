// Đồng bộ danh bạ bác sĩ Hà Nội từ các nguồn công khai (src/crawlers).
//
// Mỗi bản ghi từ nguồn được khớp vào danh bạ theo thứ tự:
//   1. hồ sơ đã gắn nguồn này (key + mã hồ sơ bên nguồn) hoặc cùng đường dẫn hồ sơ
//   2. bác sĩ cùng họ tên ở cùng cơ sở (vd. người dùng đã đề xuất, hoặc nguồn khác đã có)
// rồi được tạo mới / xác minh / bổ sung. Không bao giờ xoá bác sĩ: hồ sơ nguồn không còn thấy
// chỉ được đếm vào "không còn trên nguồn" để quản trị viên xem lại.
// Nhật ký mỗi lần chạy nằm ở collection directory_syncs.
import { GET_DB } from '~/config/mongodb'
import { CITY } from '~/data/facilities'
import { SOURCES, sourceByKey } from '~/crawlers'
import { DoctorModel } from '~/models/doctorModel'
import { FacilityModel } from '~/models/facilityModel'
import { doctorNameKey } from '~/utils/textKey'
import { ensureDoctorAccountsQuietly, syncDoctorUsers } from '~/services/doctorAccountService'

const syncs = () => GET_DB().collection('directory_syncs')
const STALE_MS = 3 * 60 * 60 * 1000
let current = null // { id, controller } của lần chạy trong tiến trình này

export const publicSync = (s) =>
  s && {
    _id: String(s._id),
    source: s.source,
    status: s.status,
    dryRun: Boolean(s.dryRun),
    trigger: s.trigger,
    startedBy: s.startedBy?.name || '',
    startedAt: s.startedAt,
    finishedAt: s.finishedAt || null,
    stats: s.stats || {},
    error: s.error || '',
    lastLog: s.lastLog || ''
  }

export async function runningSync() {
  const s = await syncs().findOne({ status: 'running' }, { sort: { startedAt: -1 } })
  if (!s) return null
  // Tiến trình chết giữa chừng (tắt máy chủ): coi là thất bại để không khoá mãi
  if (Date.now() - new Date(s.startedAt).getTime() > STALE_MS) {
    await syncs().updateOne({ _id: s._id }, { $set: { status: 'failed', error: 'Bị gián đoạn (máy chủ khởi động lại).', finishedAt: new Date() } })
    return null
  }
  return s
}

// Lần chạy gần nhất của từng nguồn, cho trang quản trị
export async function sourcesOverview() {
  const running = await runningSync()
  const list = await Promise.all(
    SOURCES.map(async (s) => {
      const [last, count] = await Promise.all([
        syncs().findOne({ source: s.key, dryRun: { $ne: true }, status: { $ne: 'running' } }, { sort: { startedAt: -1 } }),
        GET_DB().collection('doctors').countDocuments({ 'sources.key': s.key })
      ])
      return { key: s.key, label: s.label, homepage: s.homepage, description: s.description, doctorCount: count, last: publicSync(last) }
    })
  )
  return { sources: list, running: publicSync(running) }
}

async function syncSource(source, { syncId, dryRun, signal, log, limit }) {
  const startedAt = new Date()
  const stats = { fetched: 0, created: 0, verified: 0, updated: 0, unchanged: 0, facilitiesCreated: 0, missing: 0 }
  const facilities = new Map()
  const seen = new Set()

  const facilityFor = async (f) => {
    const cacheKey = f.externalId || f.name
    if (facilities.has(cacheKey)) return facilities.get(cacheKey)
    let facility = await FacilityModel.findMatch(f.name, CITY)
    if (!facility) {
      stats.facilitiesCreated += 1
      facility = dryRun
        ? { _id: null, name: f.name, city: CITY }
        : await FacilityModel.create({ name: f.name, city: CITY, address: f.address || '', sourceUrl: f.sourceUrl || '', verification: 'verified', origin: 'crawl' })
    } else if (!dryRun && ((!facility.address && f.address) || (!facility.sourceUrl && f.sourceUrl))) {
      // Cơ sở đã có: chỉ bổ sung địa chỉ / nguồn còn trống
      facility = await FacilityModel.update(facility._id, { sourceUrl: facility.sourceUrl || f.sourceUrl, address: facility.address || f.address })
    }
    facilities.set(cacheKey, facility)
    return facility
  }

  for await (const rec of source.crawl({ signal, log })) {
    if (signal?.aborted) throw new Error('Đã dừng đồng bộ.')
    if (seen.has(rec.externalId)) continue
    if (limit && stats.fetched >= limit) break
    seen.add(rec.externalId)
    stats.fetched += 1
    if (!dryRun && stats.fetched % 25 === 0) await syncs().updateOne({ _id: syncId }, { $set: { stats } })

    const facility = await facilityFor(rec.facility)
    const entry = { key: source.key, label: source.label, externalId: rec.externalId, url: rec.sourceUrl, seenAt: new Date() }
    const existing =
      (await DoctorModel.findBySource(source.key, rec.externalId, rec.sourceUrl)) || (facility._id ? await DoctorModel.findDuplicate(doctorNameKey(rec.name), facility._id) : null)

    if (!existing) {
      stats.created += 1
      if (!dryRun) {
        await DoctorModel.create({
          name: rec.name,
          title: rec.title,
          facility,
          specialty: rec.specialty,
          specialtyLabels: rec.specialtyLabels || [],
          photoUrl: rec.photoUrl || '',
          verification: 'verified',
          origin: 'crawl',
          sourceUrl: rec.sourceUrl,
          sources: [entry]
        })
      }
      continue
    }

    // Đã có: xác minh nếu đang chờ, bổ sung học hàm / chuyên khoa còn trống, ghi nhận nguồn
    // Hồ sơ do chính nguồn này tạo và quản trị viên chưa sửa tay: làm mới theo nguồn (học hàm, khoa, nơi làm việc)
    const changes = {}
    const owned = existing.sourceUrl === rec.sourceUrl && !existing.adminEditedAt
    if (existing.verification !== 'verified') Object.assign(changes, { verification: 'verified', sourceUrl: rec.sourceUrl })
    if (!existing.sourceUrl && !changes.sourceUrl) changes.sourceUrl = rec.sourceUrl
    if (rec.title && rec.title !== existing.title && (owned || !existing.title)) changes.title = rec.title
    if (rec.specialty && rec.specialty !== existing.specialty && (owned || !existing.specialty)) changes.specialty = rec.specialty
    // Ảnh và tên khoa gốc: làm mới theo nguồn (hồ sơ quản trị viên đã sửa tay thì chỉ điền khi còn trống)
    if (rec.photoUrl && rec.photoUrl !== existing.photoUrl && (owned || !existing.photoUrl)) changes.photoUrl = rec.photoUrl
    const labels = rec.specialtyLabels || []
    if (labels.length && labels.join('|') !== (existing.specialtyLabels || []).join('|') && (owned || !existing.specialtyLabels?.length)) changes.specialtyLabels = labels
    if (owned && facility._id && String(existing.facilityId) !== String(facility._id)) changes.facility = facility
    const knownSource = (existing.sources || []).some((s) => s.key === source.key && s.externalId === rec.externalId)
    if (changes.verification) stats.verified += 1
    else if (Object.keys(changes).length || !knownSource) stats.updated += 1
    else stats.unchanged += 1
    if (dryRun) continue
    if (Object.keys(changes).length) await DoctorModel.update(existing._id, changes)
    if (existing.origin === 'import')
      await GET_DB()
        .collection('doctors')
        .updateOne({ _id: existing._id }, { $set: { origin: 'crawl' } })
    await DoctorModel.touchSource(existing._id, entry)
  }

  // Hồ sơ từng thấy ở nguồn này nhưng lần này không còn (chỉ đếm khi đã duyệt hết nguồn)
  if (!limit) {
    stats.missing = await GET_DB()
      .collection('doctors')
      .countDocuments({ sources: { $elemMatch: { key: source.key, seenAt: { $lt: startedAt } } } })
  }
  return stats
}

/**
 * Chạy đồng bộ cho một hoặc mọi nguồn. Trả về danh sách bản nhật ký đã ghi.
 * options: { dryRun, limit (số bác sĩ tối đa mỗi nguồn, để thử), log, startedBy, trigger: 'cli' | 'admin' }
 */
export async function runSync(sourceKey = 'all', { dryRun = false, limit = 0, log, startedBy = null, trigger = 'cli' } = {}) {
  const targets = sourceKey === 'all' ? SOURCES : [sourceByKey(sourceKey)].filter(Boolean)
  if (!targets.length) throw new Error(`Không có nguồn "${sourceKey}". Các nguồn: ${SOURCES.map((s) => s.key).join(', ')}.`)
  if (await runningSync()) throw new Error('Đang có một lần đồng bộ khác chạy. Hãy đợi lần đó xong.')

  const controller = new AbortController()
  const results = []
  for (const source of targets) {
    const { insertedId } = await syncs().insertOne({
      source: source.key,
      status: 'running',
      dryRun,
      trigger,
      startedBy: startedBy ? { _id: startedBy._id, name: startedBy.name } : null,
      startedAt: new Date(),
      stats: {}
    })
    current = { id: insertedId, controller }
    const logLine = (line) => {
      log?.(line)
      syncs()
        .updateOne({ _id: insertedId }, { $set: { lastLog: line } })
        .catch(() => {})
    }
    try {
      const stats = await syncSource(source, { syncId: insertedId, dryRun, signal: controller.signal, log: logLine, limit })
      await syncs().updateOne({ _id: insertedId }, { $set: { status: 'done', stats, finishedAt: new Date() } })
    } catch (error) {
      await syncs().updateOne(
        { _id: insertedId },
        { $set: { status: controller.signal.aborted ? 'stopped' : 'failed', error: String(error.message || error), finishedAt: new Date() } }
      )
      results.push(await syncs().findOne({ _id: insertedId }))
      current = null
      if (controller.signal.aborted) break
      continue
    }
    results.push(await syncs().findOne({ _id: insertedId }))
  }
  current = null
  if (!dryRun) {
    await GET_DB().collection('doctors').createIndex({ 'sources.key': 1, 'sources.externalId': 1 })
    // Bác sĩ mới từ nguồn: tự có tài khoản bác sĩ
    const created = await ensureDoctorAccountsQuietly()
    if (created) log?.(`Đã tạo ${created} tài khoản bác sĩ mới.`)
    // Ảnh / tên mới từ nguồn: ảnh đại diện của tài khoản bác sĩ đổi theo
    const synced = await syncDoctorUsers().catch(() => 0)
    if (synced) log?.(`Đã cập nhật ảnh / tên của ${synced} tài khoản bác sĩ.`)
  }
  return results.map(publicSync)
}

// Dừng lần đồng bộ đang chạy trong tiến trình máy chủ này
export function stopSync() {
  if (!current) return false
  current.controller.abort()
  return true
}
