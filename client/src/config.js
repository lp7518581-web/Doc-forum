// Một nguồn duy nhất cho địa chỉ backend. Đặt trong client/.env (xem .env.example).
const SERVER_URL = (import.meta.env.VITE_SERVER_URL || 'http://localhost:8017').replace(/\/$/, '')

export const API_URL = `${SERVER_URL}/v1`
export const SOCKET_URL = SERVER_URL
