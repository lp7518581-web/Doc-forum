// Chuẩn hoá dữ liệu bác sĩ lấy từ các nguồn khác nhau về cùng một dạng.
import { plainKey } from '~/utils/textKey'

const decodeEntities = (text = '') =>
  String(text)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, '\'')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')

// Chữ từ HTML: giải mã ký tự, gộp khoảng trắng, đưa về dạng dựng sẵn (NFC) để so khớp ổn định
export const cleanText = (text = '') =>
  decodeEntities(text)
    .replace(/<[^>]*>/g, ' ')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()

// "ĐỖ MINH HÙNG" → "Đỗ Minh Hùng"
export const titleCaseVi = (text = '') =>
  cleanText(text)
    .toLocaleLowerCase('vi')
    .split(' ')
    .map((w) => (w ? w[0].toLocaleUpperCase('vi') + w.slice(1) : w))
    .join(' ')

const SURNAMES = new Set(
  'Nguyễn Trần Lê Phạm Hoàng Huỳnh Phan Vũ Võ Đặng Bùi Đỗ Hồ Ngô Dương Lý Đinh Đào Trương Mai Tạ Lương Đoàn Cao Lâm Hà Tô Quách Chu Kiều Thái Vương Lưu Triệu Đồng Tống Khúc Phùng Nghiêm Trịnh Nông Hứa La Lại Giang Âu Mạc Kim Quan Thân Châu Doãn Bạch Tăng Ninh Lò Lã Đàm Khổng Văn Diệp Từ Thạch Hàn Viên Đường Tiêu Lục Phó Ông Ứng Mẫn Khương Cù Quản Kha Lường Nhữ Đậu Cấn Vi Hầu Trình Ngọc Tôn Bế Hoa Phí Đái Ân Hán Đào Mạnh Thiều Yên Chử Đoàn Tào Âu Ma Hoàng Lục Sầm Đổng Lò Giáp Vương'.split(' ')
)
const isNameWord = (t) => /^\p{Lu}\p{Ll}+$/u.test(t)

/**
 * Tách học hàm / danh hiệu khỏi họ tên. Nguồn ghi đủ kiểu:
 *   "Thầy thuốc Nhân dân - PGS.TS.BS Nguyễn Văn A", "TS.BS ĐỖ MINH HÙNG", "BS.CKII Lê Thị B"
 * Trả về { title, name } hoặc null nếu không tìm ra một họ tên người.
 */
export function splitTitleAndName(raw) {
  let text = cleanText(raw)
  // Tên viết hoa toàn bộ: đổi phần sau cùng (không có dấu chấm) sang chữ hoa đầu từ
  if (text === text.toLocaleUpperCase('vi') || /\p{Lu}{2,}\s+\p{Lu}{2,}$/u.test(text)) {
    const toks = text.split(' ')
    let i = toks.length
    while (i > 0 && !/[.,:-]/.test(toks[i - 1]) && /^\p{L}+$/u.test(toks[i - 1]) && !/^(BS|BSCC|BSNT|BSCKI|BSCKII|THS|TS|PGS|GS|TTND|TTUT|TTƯT|CKI|CKII)$/i.test(toks[i - 1])) i -= 1
    text = [...toks.slice(0, i), ...toks.slice(i).map(titleCaseVi)].join(' ')
  }
  const toks = text.split(' ')
  const end = toks.length
  let start = end
  while (start > 0 && isNameWord(toks[start - 1])) start -= 1
  let from = -1
  for (let i = start; i <= end - 2; i += 1) {
    if (SURNAMES.has(toks[i]) && end - i <= 5) {
      from = i
      break
    }
  }
  // Tên nước ngoài (vd. Lee Tae Kyeong): lấy cả cụm chữ hoa đầu từ cuối cùng nếu phần trước là danh xưng
  if (from < 0 && end - start >= 2 && end - start <= 4 && start > 0) from = start
  if (from < 0) return null
  const title = toks
    .slice(0, from)
    .join(' ')
    .replace(/[\s,.:–-]+$/, '')
    .replace(/\bPSG\./g, 'PGS.')
    .replace(/\bTHS\b/g, 'ThS')
    .trim()
  return { title, name: toks.slice(from).join(' ') }
}

// Danh xưng có phải bác sĩ không (loại kỹ thuật viên, dược sĩ, điều dưỡng, chuyên gia tâm lý…)
export const isDoctorTitle = (title = '') => {
  const key = plainKey(title)
  return /(^| )(bs|bac si|bscc|bsnt|bscki|bsckii|bsck|bacsi)( |$)/.test(key) || /(^|[ .])bs/i.test(title)
}

// Chuyên khoa của nguồn → 10 chuyên khoa của Doc Forum (ưu tiên theo thứ tự nguồn ghi)
const SPECIALTY_RULES = [
  ['Tâm thần', /\btam than\b/],
  ['Tai mũi họng', /\btai mui hong\b/],
  ['Răng hàm mặt', /\b(rang ham mat|nha khoa)\b/],
  ['Mắt', /(^| )(mat|nhan khoa|khuc xa)( |$)/],
  ['Da liễu', /\bda lieu\b/],
  ['Nội tiết', /\b(noi tiet|dai thao duong|tieu duong|tuyen giap)\b/],
  ['Tim mạch', /\b(tim mach|can thiep tim|loan nhip tim|nhip tim)\b/],
  ['Nhi khoa', /(^| )(nhi|nhi khoa|so sinh|ngoai nhi)( |$)/],
  ['Sản phụ khoa', /\b(san|phu khoa|khoa phu|khoa san|ho tro sinh san|y hoc bao thai|san phu khoa)\b/],
  ['Ngoại tổng quát', /\b(ngoai tong quat|ngoai tong hop|ngoai tieu hoa)\b/]
]

// "mật" (gan mật, đường mật, túi mật) bỏ dấu cũng thành "mat": gỡ ra trước để không nhầm sang khoa Mắt
const BILE = /(^| )(gan mat|duong mat|tui mat|soi mat|mat tuy)(?= |$)/g

export function mapSpecialty(labels = []) {
  for (const label of labels) {
    const key = plainKey(label).replace(BILE, ' ').trim()
    if (!key) continue
    const hit = SPECIALTY_RULES.find(([, re]) => re.test(key))
    if (hit) return hit[0]
  }
  return ''
}
