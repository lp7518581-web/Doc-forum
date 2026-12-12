// Che thông tin cá nhân trước khi gửi nội dung bài cho nhà cung cấp model hoặc lưu làm án lệ.
// Model vẫn biết "ở đây có một số điện thoại" (đủ để nhận ra vi phạm QT-03) nhưng không thấy số thật.
const RULES = [
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]'],
  [/\b\d{12}\b/g, '[SỐ_GIẤY_TỜ]'],
  [/\b\d{9}\b/g, '[SỐ_GIẤY_TỜ]'],
  [/(?:\+?84|\b0)(?:[\s.-]?\d){8,10}\b/g, '[SỐ_ĐIỆN_THOẠI]']
]

export const redact = (text = '') => RULES.reduce((out, [re, mask]) => out.replace(re, mask), String(text))
