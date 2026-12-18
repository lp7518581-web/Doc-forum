// Hello Bacsi — danh sách bác sĩ Hà Nội (https://hellobacsi.com/care/ha-noi/bac-si/).
// Dữ liệu nằm sẵn trong __NEXT_DATA__ của trang danh sách; robots.txt cho phép đường dẫn này.
// Đây là nguồn duy nhất của danh bạ: mỗi hồ sơ có họ tên, học hàm, chuyên khoa, nơi làm việc và ảnh.
import { getText } from '../http'
import { cleanText, isDoctorTitle, mapSpecialty, splitTitleAndName } from '../normalize'

const BASE = 'https://hellobacsi.com'
const LIST = `${BASE}/care/ha-noi/bac-si/`

function parsePage(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!m) throw new Error('Hello Bacsi đổi cấu trúc trang: không thấy __NEXT_DATA__.')
  const data = JSON.parse(m[1])?.props?.pageProps?.searchResultSSR?._data
  if (!data) throw new Error('Hello Bacsi đổi cấu trúc dữ liệu danh sách.')
  return { items: data.searches || [], last: Number(data.pagination?.last) || 1 }
}

export default {
  key: 'hellobacsi',
  label: 'Hello Bacsi',
  homepage: LIST,
  description: 'Danh bạ bác sĩ khu vực Hà Nội của Hello Bacsi (Hello Health Group).',

  async *crawl({ signal, log }) {
    let last = 1
    for (let page = 1; page <= last; page += 1) {
      const { items, last: lastPage } = parsePage(await getText(`${LIST}?page=${page}`, { signal }))
      last = lastPage
      log?.(`Hello Bacsi: trang ${page}/${last}, ${items.length} mục`)
      for (const x of items) {
        const branch = x.hospital_branch
        if (!branch || cleanText(branch.city_name) !== 'Hà Nội') continue
        if (/trực tuyến/i.test(branch.name || '')) continue // phòng khám chỉ tư vấn online
        const parsed = splitTitleAndName(x.name)
        if (!parsed || !isDoctorTitle(parsed.title) || /^đội ngũ/i.test(cleanText(x.name))) continue
        const labels = (x.specialties || []).map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
        yield {
          externalId: String(x.id),
          name: parsed.name,
          title: parsed.title,
          // specialty: một trong các khoa của diễn đàn (để lọc), có thể trống;
          // specialtyLabels: tên khoa đúng như nguồn ghi (để hiển thị), vd. "Ung thư - Ung bướu"
          specialty: mapSpecialty(labels),
          specialtyLabels: [...new Set(labels.map((l) => cleanText(l).replace(/^khoa\s+/i, '')).filter(Boolean))].slice(0, 3),
          // Ảnh hồ sơ trên CDN của Hello Health Group (chỉ nhận link https)
          photoUrl: /^https:\/\/\S+$/.test(x.avatar || '') ? x.avatar : '',
          facility: {
            externalId: String(branch.id),
            name: cleanText(branch.name),
            address: cleanText(branch.address || ''),
            sourceUrl: `${BASE}/care/benh-vien/${branch.slug}-${branch.id}/`
          },
          sourceUrl: `${BASE}/care/bac-si/${x.slug}-${x.id}/`
        }
      }
    }
  }
}
