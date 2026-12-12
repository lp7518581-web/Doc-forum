// Hệ thống Y tế Vinmec — trang "Chuyên gia y tế" (https://www.vinmec.com/vie/chuyen-gia-y-te/).
// Dùng đúng API mà trang danh sách gọi để lọc theo cơ sở và nghề nghiệp "Bác sĩ".
// Chỉ lấy các cơ sở ở Hà Nội.
import { postJson } from '../http'
import { cleanText, mapSpecialty } from '../normalize'

const BASE = 'https://www.vinmec.com'
const TIMES_CITY = 'Bệnh viện Đa khoa Quốc tế Vinmec Times City'
// Mã cơ sở trong bộ lọc của Vinmec → cơ sở trong danh bạ (các đơn nguyên của Times City gộp về Times City)
const HOSPITALS = {
  1967: TIMES_CITY,
  2024: TIMES_CITY,
  2293: TIMES_CITY,
  2295: TIMES_CITY,
  2221: 'Bệnh viện Đa khoa Quốc tế Vinmec Smart City',
  2222: 'Phòng khám Đa khoa Quốc tế Vinmec Ocean Park',
  2259: 'Phòng khám Đa khoa Vinmec Royal City'
}
const FACILITY_KEY = { [TIMES_CITY]: '1967' }

const pick = (html, re) => cleanText(html.match(re)?.[1] || '')

function parseList(html) {
  return html
    .split('<li class="flex">')
    .slice(1)
    .map((li) => {
      const link = li.match(/<a\s+href="(\/vie\/chuyen-gia-y-te\/([^"]+))"\s+class="list_name_doctor"\s*>([^<]+)<\/a>/)
      if (!link) return null
      return {
        url: BASE + link[1],
        slug: link[2],
        name: cleanText(link[3]),
        degree: pick(li, /class="icon_list_doctor degree">([^<]*)</),
        special: pick(li, /class="icon_list_doctor special">([^<]*)</)
      }
    })
    .filter(Boolean)
}

export default {
  key: 'vinmec',
  label: 'Vinmec',
  homepage: `${BASE}/vie/chuyen-gia-y-te/`,
  description: 'Bác sĩ do Hệ thống Y tế Vinmec công bố tại Times City, Smart City, Ocean Park và Royal City (Hà Nội).',

  async *crawl({ signal, log }) {
    const seen = new Set()
    for (const [id, facilityName] of Object.entries(HOSPITALS)) {
      let pageCount = 1
      for (let page = 1; page <= pageCount; page += 1) {
        const res = await postJson(
          `${BASE}/api/v3/doctor`,
          { hospitals: [id], specialties: [], languages: [], occupations: ['1'], educational_tiles: [], education_levels: [], name: '', page, locale: 'vi', rating: [] },
          { signal, delayMs: 2000 }
        )
        if (!res?.status || !res.data) throw new Error('Vinmec đổi cấu trúc API danh sách bác sĩ.')
        pageCount = Number(res.data.total?.pageCount) || 0
        const doctors = parseList(res.data.html || '')
        if (!doctors.length && (res.data.html || '').includes('list_name_doctor')) throw new Error('Vinmec đổi cấu trúc danh sách bác sĩ: không đọc được thẻ nào.')
        log?.(`Vinmec ${facilityName} (${id}): trang ${page}/${pageCount}, ${doctors.length} bác sĩ`)
        for (const d of doctors) {
          if (seen.has(d.slug) || d.name.split(' ').length < 2) continue
          seen.add(d.slug)
          yield {
            externalId: d.slug,
            name: d.name,
            title: d.degree,
            specialty: mapSpecialty(d.special.split(/[,;]/)),
            facility: { externalId: FACILITY_KEY[facilityName] || id, name: facilityName, address: '', sourceUrl: `${BASE}/vie/chuyen-gia-y-te/` },
            sourceUrl: d.url
          }
        }
      }
    }
  }
}
