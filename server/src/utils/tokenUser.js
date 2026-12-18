import { UserModel } from '~/models/user'

// Firebase ID token → người dùng trong MongoDB.
// Tài khoản Google: tra theo email trong token.
// Tài khoản bác sĩ (đăng nhập bằng tên đăng nhập + mật khẩu, services/doctorAccountService.js): token không có email,
// email nội bộ của tài khoản nằm trong claim dfEmail. Tài khoản bác sĩ đã bị gỡ (hồ sơ bị xoá / gộp) thì không dùng được nữa.
export async function userFromToken(decoded) {
  const email = decoded?.email || decoded?.dfEmail
  if (!email) return null
  const user = await UserModel.findByEmail(email)
  if (user && decoded.dfEmail && !decoded.email && !(user.role === 'doctor' && user.doctorId)) return null
  return user
}
