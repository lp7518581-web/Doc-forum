// Kênh báo "bài viết vừa đổi" (đăng, sửa, đổi trạng thái duyệt, xoá, đổi thông tin bác sĩ).
// PostModel / DoctorModel gọi postChanged(); phần nào cần theo dõi (kho tri thức RAG trong rag/postIndex.js) thì đăng ký
// bằng onPostChanged(). Nhờ vậy model dữ liệu không phụ thuộc vào lớp AI, và lỗi ở người nghe không làm hỏng thao tác chính.
const listeners = new Set()

export const onPostChanged = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// postIds: một id hoặc mảng id
export const postChanged = (postIds) => {
  const ids = []
    .concat(postIds || [])
    .map(String)
    .filter(Boolean)
  if (!ids.length) return
  for (const listener of listeners) {
    try {
      listener(ids)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('⚠️  postChanged listener:', error.message)
    }
  }
}
