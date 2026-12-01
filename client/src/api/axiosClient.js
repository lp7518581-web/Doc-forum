import axios from 'axios'
import { auth } from '~/firebase'
import { API_URL } from '~/config'

const axiosClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' }
})

// Lấy ID token mới nhất từ Firebase (tự refresh khi gần hết hạn 1 giờ),
// thay vì token cũ lưu trong localStorage.
export const getIdToken = async () => {
  const user = auth.currentUser
  return user ? user.getIdToken() : null
}

axiosClient.interceptors.request.use(async (config) => {
  const token = await getIdToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Chuẩn hoá thông báo lỗi để UI chỉ cần đọc error.message
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error.response?.data?.message || error.response?.data?.error
    if (serverMessage) error.message = serverMessage
    else if (!error.response) error.message = 'Không kết nối được máy chủ. Kiểm tra backend đã chạy chưa.'
    return Promise.reject(error)
  }
)

export default axiosClient
