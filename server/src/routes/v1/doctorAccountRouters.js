// Tài khoản bác sĩ: đăng nhập bằng tên đăng nhập + mật khẩu, xem hồ sơ của mình, đổi ảnh hồ sơ, đổi mật khẩu
import express from 'express'
import { verifyFirebaseToken } from '~/middlewares/firebaseAuth'
import { DirectoryError } from '~/services/directoryService'
import { accountOf, changePassword, loginDoctor, updateOwnPhoto } from '~/services/doctorAccountService'
import { publicDoctor } from '~/models/doctorModel'

const router = express.Router()

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res)
  } catch (error) {
    if (error instanceof DirectoryError) return res.status(error.status).json({ message: error.message })
    console.error('❌ doctor account:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
}

// POST /v1/doctor-account/login { username, password } → { token } (Firebase custom token)
router.post(
  '/login',
  handle(async (req, res) => res.json(await loginDoctor(req.body, req.ip)))
)

router.use(verifyFirebaseToken)

// GET /v1/doctor-account — { role, doctor, account: { username, usesTempPassword, … } }
router.get(
  '/',
  handle(async (req, res) => res.json(await accountOf(req.user)))
)

// PATCH /v1/doctor-account/password { currentPassword, newPassword }
router.patch(
  '/password',
  handle(async (req, res) => {
    await changePassword(req.user, req.body)
    return res.json({ message: 'Đã đổi mật khẩu. Lần sau hãy đăng nhập bằng mật khẩu mới.' })
  })
)

// PATCH /v1/doctor-account/photo { photoUrl } — rỗng = dùng lại ảnh từ Hello Bacsi
router.patch(
  '/photo',
  handle(async (req, res) => {
    const doctor = await updateOwnPhoto(req.user, req.body?.photoUrl)
    return res.json({ doctor: { ...publicDoctor(doctor), sourcePhotoUrl: doctor.photoUrl || '' }, message: req.body?.photoUrl ? 'Đã cập nhật ảnh hồ sơ.' : 'Đã dùng lại ảnh từ Hello Bacsi.' })
  })
)

export const doctorAccountRouter = router
