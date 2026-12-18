import { admin } from '../config/firebaseAdmin'
import { userFromToken } from '~/utils/tokenUser'
import { isAdminEmail } from '~/utils/admin'

// Tài khoản bác sĩ (services/doctorAccountService.js): role 'doctor' + hồ sơ bác sĩ của tài khoản
const accountRole = (u) => (u.role === 'doctor' && u.doctorId ? { role: 'doctor', doctorId: String(u.doctorId) } : { role: 'user', doctorId: null })

export const BANNED_MESSAGE = 'Tài khoản của bạn đã bị quản trị viên khoá. Nếu cần, hãy liên hệ quản trị viên bằng tài khoản khác.'

export const verifyFirebaseToken = async (req, res, next) => {
  if (!admin.apps.length) {
    return res.status(503).json({ message: 'Firebase Admin credentials are not configured on the server.' })
  }

  try {
    const token = req.headers.authorization?.split(' ')[1]
    if (!token) return res.status(401).json({ message: 'No token provided' })

    const decodedToken = await admin.auth().verifyIdToken(token)

    const userInDb = await userFromToken(decodedToken)
    if (!userInDb) {
      return res.status(404).json({ message: 'User not found in system' })
    }
    if (userInDb.banned) {
      return res.status(403).json({ message: BANNED_MESSAGE, code: 'BANNED' })
    }

    req.user = {
      _id: userInDb._id.toString(),
      name: userInDb.name,
      email: userInDb.email,
      avatar: userInDb.avatar,
      isAdmin: isAdminEmail(userInDb.email),
      ...accountRole(userInDb)
    }

    next()
  } catch (error) {
    console.error('❌ Firebase token verification failed:', error)
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

// Dùng cho route công khai nhưng trả thêm dữ liệu khi người xem đã đăng nhập
// (vd: trạng thái bạn bè trên trang cá nhân). Token sai/thiếu thì vẫn cho qua.
// Đặt sau verifyFirebaseToken: chỉ cho quản trị viên (ADMIN_EMAILS) đi tiếp
export const requireAdmin = (req, res, next) => {
  if (!req.user?.isAdmin) return res.status(403).json({ message: 'Chỉ quản trị viên mới dùng được chức năng này.' })
  next()
}

export const optionalFirebaseToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token || !admin.apps.length) return next()

  try {
    const decodedToken = await admin.auth().verifyIdToken(token)
    const userInDb = await userFromToken(decodedToken)
    if (userInDb) {
      req.user = {
        _id: userInDb._id.toString(),
        name: userInDb.name,
        email: userInDb.email,
        avatar: userInDb.avatar,
        isAdmin: isAdminEmail(userInDb.email),
        ...accountRole(userInDb)
      }
    }
  } catch {
    // bỏ qua: xem như khách
  }
  next()
}
