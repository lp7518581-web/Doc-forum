// Chiến lược chia đoạn (chunking) cho kho tri thức. Đầu vào là các "mục" đã parse có cấu trúc
// (quy tắc từ guidelines.md qua marked, hướng dẫn từ siteGuide.js): { key, kind, sourceId, heading, title, paragraphs[], meta }.
//   section   : mỗi mục một đoạn (tiêu đề + toàn bộ nội dung)
//   paragraph : mỗi đoạn văn / mục danh sách một đoạn, kèm tiêu đề mục để không mất ngữ cảnh
//   window    : cửa sổ cố định ~400 ký tự, chồng lấn 80 ký tự, cắt ở ranh giới từ (kiểu splitter mặc định của thư viện)
// Mọi đoạn đều giữ `context` = toàn văn mục cha: tìm bằng đoạn nhỏ, đưa cho model cả mục (small-to-big).
// Chọn chiến lược bằng RAG_CHUNKING; kết quả so sánh trên dữ liệu thật ở docs/RAG_EVAL.md.

export const CHUNK_STRATEGIES = ['section', 'paragraph', 'window']

export const sectionText = (item) => [item.heading || item.title, ...item.paragraphs].join('\n')

export function slidingWindows(text, size = 400, overlap = 80) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const out = []
  let start = 0
  while (start < words.length) {
    let end = start
    let len = 0
    while (end < words.length && (len === 0 || len + words[end].length + 1 <= size)) {
      len += words[end].length + 1
      end++
    }
    out.push(words.slice(start, end).join(' '))
    if (end >= words.length) break
    // Lùi lại khoảng `overlap` ký tự để đoạn sau chồng lên đoạn trước
    let back = end
    let backLen = 0
    while (back > start + 1 && backLen + words[back - 1].length + 1 <= overlap) {
      back--
      backLen += words[back].length + 1
    }
    start = back
  }
  return out
}

export function chunkItem(item, strategy = 'section') {
  const context = sectionText(item)
  const base = { kind: item.kind, sourceId: item.sourceId, title: item.title, meta: item.meta || {}, context }
  if (strategy === 'paragraph') {
    return item.paragraphs.map((p, i) => ({ ...base, key: `${item.key}#p${i + 1}`, text: `${item.heading || item.title}\n${p}` }))
  }
  if (strategy === 'window') {
    return slidingWindows(context).map((w, i) => ({ ...base, key: `${item.key}#w${i + 1}`, text: w }))
  }
  return [{ ...base, key: item.key, text: context }]
}

export const chunkItems = (items, strategy) => items.flatMap((item) => chunkItem(item, strategy))
