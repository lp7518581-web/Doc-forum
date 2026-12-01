// src/sockets/chatsockets.js
import { admin } from '~/config/firebaseAdmin.js'
import { UserModel } from '~/models/user.js'
import { ADMIN_ROOM, setIO, userRoom } from '~/sockets/realtime.js'
import { isAdminEmail } from '~/utils/admin.js'

export const initSockets = (io) => {
  setIO(io)

  // Xác thực token Firebase và lấy user từ DB
  io.use(async (socket, next) => {
    if (!admin.apps.length) {
      return next(new Error('Firebase Admin credentials are not configured on the server.'))
    }

    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('No token provided'))

    try {
      const decoded = await admin.auth().verifyIdToken(token)

      const userInDb = await UserModel.findByEmail(decoded.email)
      if (!userInDb) return next(new Error('User not found in DB'))
      if (userInDb.banned) return next(new Error('Account banned'))

      // Lưu thông tin user MongoDB vào socket
      socket.user = {
        _id: userInDb._id.toString(),
        name: userInDb.name,
        email: userInDb.email,
        avatar: userInDb.avatar
      }

      next()
    } catch (err) {
      console.error('❌ Firebase token verification failed:', err)
      next(new Error('Invalid token'))
    }
  })

  // Mỗi người dùng có một phòng riêng: server đẩy thông báo và tin nhắn mới vào đó
  // (tin nhắn được lưu qua POST /v1/messages rồi mới đẩy, nên client không tự phát).
  io.on('connection', (socket) => {
    socket.join(userRoom(socket.user._id))
    if (isAdminEmail(socket.user.email)) socket.join(ADMIN_ROOM)
  })
}
