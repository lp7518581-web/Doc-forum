// Hệ thống Bệnh viện Đa khoa Tâm Anh — trang "Chuyên gia - bác sĩ" (https://tamanhhospital.vn/chuyen-gia/).
// Bệnh viện tự công bố đội ngũ của mình, nên mỗi hồ sơ là xác nhận trực tiếp bác sĩ làm việc tại đây.
// Chỉ lấy hai cơ sở ở Hà Nội. Chuyên khoa lấy từ bộ lọc chuyên khoa của chính trang (taxonomy WordPress công khai).
import { getText } from '../http'
import { cleanText, isDoctorTitle, mapSpecialty, splitTitleAndName } from '../normalize'

const BASE = 'https://tamanhhospital.vn'
const LOCATIONS = {
  35: 'Bệnh viện Đa khoa Tâm Anh Hà Nội',
  2097: 'Phòng khám Đa khoa Tâm Anh Cầu Giấy'
}

const pageUrl = (page, query) => `${BASE}/chuyen-gia/${page > 1 ? `page/${page}/` : ''}?${new URLSearchParams(query)}`
const lastPageOf = (html) => Math.max(1, ...[...html.matchAll(/chuyen-gia\/page\/(\d+)\//g)].map((m) => Number(m[1])))

// Mỗi thẻ chuyên gia: đường dẫn hồ sơ, "HỌC HÀM HỌ TÊN", chức vụ và các cơ sở làm việc
function parseCards(html) {
  return html
    .split('item_post')
    .slice(1)
    .map((block) => {
      const href = block.match(/href="(https:\/\/tamanhhospital\.vn\/chuyen-gia\/([a-z0-9-]+)\/)"/)
      const heading = block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)
      if (!href || !heading) return null
      const info = block.match(/<div class="font_helI[^"]*">([\s\S]*?)<\/div>\s*<div class="mt_10/)
      const places = [...(info?.[1] || '').matchAll(/<div class='mt_5'>([^<]*)/g)].map((m) => cleanText(m[1]))
      const position = cleanText((info?.[1] || '').split('<div')[0])
      return { url: href[1], slug: href[2], heading: cleanText(heading[1]), position, places }
    })
    .filter(Boolean)
}

async function* listPages(query, { signal, log, label }) {
  let last = 1
  for (let page = 1; page <= last; page += 1) {
    const html = await getText(pageUrl(page, query), { signal, delayMs: 2000 })
    if (page === 1) last = lastPageOf(html)
    const cards = parseCards(html)
    log?.(`Tâm Anh ${label}: trang ${page}/${last}, ${cards.length} chuyên gia`)
    if (!cards.length) break
    yield cards
  }
}

export default {
  key: 'tamanh',
  label: 'Bệnh viện Tâm Anh',
  homepage: `${BASE}/chuyen-gia/`,
  description: 'Đội ngũ chuyên gia - bác sĩ do Bệnh viện Đa khoa Tâm Anh Hà Nội và Phòng khám Tâm Anh Cầu Giấy công bố.',

  async *crawl({ signal, log }) {
    // 1. Chuyên khoa: tải danh mục chuyên khoa, chỉ duyệt những khoa ứng với 10 chuyên khoa của Doc Forum
    const terms = JSON.parse(await getText(`${BASE}/wp-json/wp/v2/catchuyenkhoa?per_page=100&_fields=id,name,count`, { signal, delayMs: 2000 }))
    const specialtyBySlug = new Map()
    for (const term of terms) {
      const specialty = mapSpecialty([cleanText(term.name)])
      if (!specialty || !term.count) continue
      for await (const cards of listPages({ filter_chuyenkhoa: term.id }, { signal, log, label: cleanText(term.name) })) {
        for (const c of cards) if (!specialtyBySlug.has(c.slug)) specialtyBySlug.set(c.slug, specialty)
      }
    }

    // 2. Chuyên gia ở từng cơ sở Hà Nội
    const seen = new Set()
    for (const [id, facilityName] of Object.entries(LOCATIONS)) {
      for await (const cards of listPages({ filter_diadiem: id }, { signal, log, label: facilityName })) {
        for (const c of cards) {
          if (seen.has(c.slug)) continue
          seen.add(c.slug)
          const parsed = splitTitleAndName(c.heading)
          if (!parsed || !isDoctorTitle(parsed.title)) continue
          // Bác sĩ làm ở cả hai nơi: lấy cơ sở Hà Nội đầu tiên trong hồ sơ
          const place = c.places.find((p) => Object.values(LOCATIONS).some((n) => p.startsWith(n))) || facilityName
          const facility = Object.entries(LOCATIONS).find(([, n]) => place.startsWith(n))
          yield {
            externalId: c.slug,
            name: parsed.name,
            title: parsed.title,
            specialty: specialtyBySlug.get(c.slug) || mapSpecialty([c.position]),
            facility: { externalId: facility[0], name: facility[1], address: '', sourceUrl: `${BASE}/chuyen-gia/?filter_diadiem=${facility[0]}` },
            sourceUrl: c.url
          }
        }
      }
    }
  }
}
