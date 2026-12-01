// Kênh sự kiện nhỏ để bảng tin, chi tiết bài, hồ sơ và xếp hạng giữ cùng một trạng thái bài viết
// mà không phải truyền callback qua nhiều tầng.
const CHANGED = 'docforum:post-changed' // một bài đổi (like, bình luận, sửa)
const LIST_CHANGED = 'docforum:posts-changed' // danh sách đổi (tạo / xoá) → tải lại

export const emitPostChange = (post) => window.dispatchEvent(new CustomEvent(CHANGED, { detail: post }))
export const emitPostsChanged = () => window.dispatchEvent(new Event(LIST_CHANGED))

export const onPostChange = (handler) => {
  const listener = (event) => handler(event.detail)
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

export const onPostsChanged = (handler) => {
  window.addEventListener(LIST_CHANGED, handler)
  return () => window.removeEventListener(LIST_CHANGED, handler)
}
