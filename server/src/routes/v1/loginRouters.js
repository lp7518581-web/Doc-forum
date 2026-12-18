import express from 'express'
import { StatusCodes } from 'http-status-codes'
import { UserModel } from '~/models/user.js'
import { admin } from '~/config/firebaseAdmin'
import { isAdminEmail } from '~/utils/admin'
import { BANNED_MESSAGE } from '~/middlewares/firebaseAuth'
import { syncDoctorAvatar, usesTempPassword } from '~/services/doctorAccountService'

const Router = express.Router()

// Lấy email từ Firebase ID token khi server có credentials.
// Không có credentials (chạy local tối giản) thì mới tin email trong body.
const resolveIdentity = async (req) => {
  const { name, email, avatar } = req.body

  if (!admin.apps.length) return { name, email, avatar }

  const token = req.headers.authorization?.split(' ')[1]
  if (!token) {
    const error = new Error('No token provided')
    error.status = StatusCodes.UNAUTHORIZED
    throw error
  }

  try {
    const decoded = await admin.auth().verifyIdToken(token)
    // Tài khoản bác sĩ đăng nhập bằng mật khẩu: token không có email, dùng email nội bộ trong claim dfEmail
    if (!decoded.email && decoded.dfEmail) return { email: decoded.dfEmail, doctorLogin: true }
    return {
      email: decoded.email,
      name: name || decoded.name,
      avatar: avatar || decoded.picture
    }
  } catch {
    const error = new Error('Invalid or expired token')
    error.status = StatusCodes.UNAUTHORIZED
    throw error
  }
}

Router.route('/')
  .get((req, res) => {
    res.status(StatusCodes.OK).json({
      message: 'API get List Login'
    })
  })

  .post(async (req, res) => {
    try {
      const { name, email, avatar, doctorLogin } = await resolveIdentity(req)

      if (!email) {
        return res.status(StatusCodes.BAD_REQUEST).json({ message: 'Thiếu email' })
      }

      let user = await UserModel.findByEmail(email)

      if (doctorLogin) {
        // Tài khoản bác sĩ do hệ thống tạo sẵn; hồ sơ đã bị gỡ thì không đăng nhập được nữa
        if (!user || !(user.role === 'doctor' && user.doctorId)) {
          return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Tài khoản bác sĩ này không còn dùng được. Hãy liên hệ quản trị viên.' })
        }
        user = await syncDoctorAvatar(user)
      } else if (!user) {
        user = await UserModel.createNew({ name, email, avatar })
      } else if (avatar && user.avatar !== avatar) {
        user = (await UserModel.updateAvatar(user._id, avatar)) || { ...user, avatar }
      }

      if (user.banned) {
        return res.status(StatusCodes.FORBIDDEN).json({ message: BANNED_MESSAGE, code: 'BANNED' })
      }

      // isAdmin tính từ ADMIN_EMAILS mỗi lần đăng nhập, không lưu trong DB
      const isDoctor = user.role === 'doctor' && Boolean(user.doctorId)
      return res.status(StatusCodes.OK).json({
        user: {
          ...user,
          isAdmin: isAdminEmail(user.email),
          role: isDoctor ? 'doctor' : 'user',
          // Bác sĩ còn dùng mật khẩu tạm do hệ thống cấp: giao diện nhắc đổi mật khẩu
          ...(isDoctor ? { usesTempPassword: await usesTempPassword(user) } : {})
        }
      })
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message })
      }
      // eslint-disable-next-line no-console
      console.error('Login error:', error)
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ message: 'Lỗi server khi login' })
    }
  })

export const loginRouter = Router
