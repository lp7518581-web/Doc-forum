// Một nguồn duy nhất cho địa chỉ backend. Đặt trong client/.env (xem .env.example).
// - Không đặt VITE_SERVER_URL (chạy dev): backend ở http://localhost:8017
// - VITE_SERVER_URL rỗng (bản Docker): client và backend chung một địa chỉ, nginx chuyển /v1 và /socket.io sang backend
const RAW = import.meta.env.VITE_SERVER_URL
const SERVER_URL = (RAW === undefined ? 'http://localhost:8017' : RAW).replace(/\/$/, '')

export const API_URL = `${SERVER_URL}/v1`
export const SOCKET_URL = SERVER_URL || window.location.origin
