// Giữ instance Socket.IO để controller REST có thể đẩy sự kiện tới người dùng.
// Mỗi socket đã xác thực tham gia phòng riêng `user:<id>` (xem chatsockets.js).
let ioRef = null

export const setIO = (io) => {
  ioRef = io
}

export const userRoom = (userId) => `user:${String(userId)}`

export const ADMIN_ROOM = 'admins'

// Báo cho mọi quản trị viên đang online (vd. hộp thư liên hệ thay đổi)
export const emitToAdmins = (event, payload) => {
  if (!ioRef) return
  ioRef.to(ADMIN_ROOM).emit(event, payload)
}

export const emitToUser = (userId, event, payload) => {
  if (!ioRef || !userId) return
  ioRef.to(userRoom(userId)).emit(event, payload)
}
