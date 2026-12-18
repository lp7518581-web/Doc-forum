/* eslint-disable no-console */
// Đồng bộ danh bạ bác sĩ Hà Nội từ các nguồn công khai, ghi thẳng vào database trong .env.
//   npm run sync:directory                                  → mọi nguồn (hiện chỉ có hellobacsi)
//   npm run sync:directory -- --source=hellobacsi           → một nguồn
//   npm run sync:directory -- --dry-run                     → chỉ in ra sẽ làm gì, không ghi
//   npm run sync:directory -- --limit=20                    → thử với 20 bác sĩ đầu tiên
// Quản trị viên cũng chạy được từ Quản trị → Danh bạ → Nguồn dữ liệu.
import { CLOSE_DB, CONNECT_DB } from '~/config/mongodb'
import { SOURCES } from '~/crawlers'
import { runSync } from '~/services/directorySync'

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
const source = arg('source') || 'all'
const limit = Number(arg('limit')) || 0
const dryRun = process.argv.includes('--dry-run')

const LABELS = {
  fetched: 'bác sĩ đọc được từ nguồn',
  created: 'thêm mới',
  verified: 'bản chờ xác minh được xác minh',
  updated: 'bổ sung thông tin / gắn thêm nguồn',
  unchanged: 'không đổi',
  facilitiesCreated: 'cơ sở mới',
  missing: 'không còn trên nguồn (giữ nguyên, cần xem lại)'
}

async function main() {
  await CONNECT_DB()
  console.log(
    `${dryRun ? '🔎 Chạy thử, không ghi gì.' : '🛠  Đồng bộ danh bạ.'} Nguồn: ${source === 'all' ? SOURCES.map((s) => s.label).join(', ') : source}${limit ? ` (tối đa ${limit} bác sĩ mỗi nguồn)` : ''}\n`
  )
  const results = await runSync(source, { dryRun, limit, trigger: 'cli', log: (line) => console.log('   ' + line) })
  for (const r of results) {
    console.log(`\n${r.status === 'done' ? '✅' : '❌'} ${r.source}: ${r.status}${r.error ? ` — ${r.error}` : ''}`)
    for (const [k, label] of Object.entries(LABELS)) if (r.stats[k] !== undefined) console.log(`   ${String(r.stats[k]).padStart(4)}  ${label}`)
  }
  if (results.some((r) => r.status !== 'done')) process.exitCode = 1
}

main()
  .catch((error) => {
    console.error('❌ Lỗi:', error.message || error)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB())
