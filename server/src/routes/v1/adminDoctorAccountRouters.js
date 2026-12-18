// Quản trị tài khoản bác sĩ: xem tên đăng nhập + mật khẩu tạm để trao cho bác sĩ, cấp lại mật khẩu, gỡ ảnh bác sĩ tự đăng.
// Được gắn vào adminRouter nên mọi route đã yêu cầu đăng nhập + quyền quản trị viên.
import express from 'express'
import { ObjectId } from 'mongodb'
import { DirectoryError } from '~/services/directoryService'
import { ensureDoctorAccounts, listAccounts, removeOwnPhoto, resetPassword } from '~/services/doctorAccountService'

const router = express.Router()

const handle = (fn) => async (req, res) => {
  try {
    if (req.params.id && !ObjectId.isValid(String(req.params.id))) throw new DirectoryError('ID không hợp lệ.')
    await fn(req, res)
  } catch (error) {
    if (error instanceof DirectoryError) return res.status(error.status).json({ message: error.message })
    console.error('❌ admin doctor accounts:', error)
    return res.status(500).json({ message: 'Lỗi máy chủ.' })
  }
}

// GET /v1/admin/doctor-accounts — tạo nốt tài khoản còn thiếu rồi trả danh sách
router.get(
  '/doctor-accounts',
  handle(async (req, res) => {
    await ensureDoctorAccounts()
    return res.json({ accounts: await listAccounts() })
  })
)

// POST /v1/admin/doctor-accounts/:id/reset-password → { username, tempPassword }
router.post(
  '/doctor-accounts/:id/reset-password',
  handle(async (req, res) => {
    const result = await resetPassword(req.params.id)
    return res.json({ ...result, message: `Đã cấp mật khẩu tạm mới cho ${result.username}.` })
  })
)

// DELETE /v1/admin/doctors/:id/own-photo — gỡ ảnh bác sĩ tự đăng
router.delete(
  '/doctors/:id/own-photo',
  handle(async (req, res) => {
    await removeOwnPhoto(req.params.id, req.user)
    return res.json({ message: 'Đã gỡ ảnh, hồ sơ dùng lại ảnh từ Hello Bacsi.' })
  })
)

export const adminDoctorAccountRouter = router
