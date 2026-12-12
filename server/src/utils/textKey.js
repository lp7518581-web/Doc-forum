// Chuẩn hoá chữ tiếng Việt để so khớp tên bác sĩ / bệnh viện: bỏ dấu, đ → d, chữ thường,
// bỏ dấu câu, gộp khoảng trắng. "BS. Nguyễn Văn  An" và "bs nguyen van an" ra cùng một khoá.
export const plainKey = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// Học hàm, học vị, danh hiệu hay đứng trước tên bác sĩ: không thuộc về tên nên bỏ khi so khớp
const HONORIFICS = new Set(['bs', 'bsck', 'bscki', 'bsckii', 'ths', 'ts', 'pgs', 'gs', 'ck', 'cki', 'ckii', 'ck1', 'ck2', 'i', 'ii', 'ttut', 'ttnd', 'tt', 'nd', 'ut', 'ds', 'yt'])

const stripHonorificTokens = (tokens) => {
  const out = [...tokens]
  while (out.length) {
    if (HONORIFICS.has(out[0])) out.shift()
    else if (out[0] === 'bac' && out[1] === 'si') out.splice(0, 2)
    else break
  }
  return out
}

// Khoá tên bác sĩ: "ThS.BS Trần Thị Bình" → "tran thi binh"
export const doctorNameKey = (name = '') => stripHonorificTokens(plainKey(name).split(' ')).join(' ')

// Tên hiển thị: bỏ "BS.", "Bác sĩ", "ThS.BS"… ở đầu vì giao diện tự thêm "BS." trước tên
export const cleanDoctorName = (name = '') =>
  String(name)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^((bác\s*sĩ|bac\s*si|bsck\s*(ii|i|1|2)?|bs|ths|ts|pgs|gs|ttưt|ttut|ttnd|ck\s*(ii|i|1|2))[\s.,:-]*)+/i, '')
    .trim()
    .slice(0, 80)

// Khoá tên cơ sở: bỏ chữ "bệnh viện" / "bv" ở đầu để "BV Bạch Mai" khớp "Bệnh viện Bạch Mai"
export const facilityKey = (name = '') => {
  const tokens = plainKey(name).split(' ').filter(Boolean)
  if (tokens[0] === 'bv') tokens.shift()
  else if (tokens[0] === 'benh' && tokens[1] === 'vien') tokens.splice(0, 2)
  return tokens.join(' ')
}

export const escapeRegex = (text = '') => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Dùng cho ô tìm: tách từ khoá, bỏ học hàm ở đầu, tối đa 6 từ
export const searchTokens = (q = '') => stripHonorificTokens(plainKey(q).split(' ').filter(Boolean)).slice(0, 6)
