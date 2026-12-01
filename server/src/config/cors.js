import { env } from '~/config/environment.js'

// Khi chạy local, Vite có thể nhảy sang 5174, 5175… nếu cổng 5173 đang bận:
// cho phép mọi cổng của localhost / 127.0.0.1, ngoài danh sách CLIENT_ORIGINS
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
const isLocal = process.env.NODE_ENV !== 'production'

export const isAllowedOrigin = (origin) =>
  !origin || env.CLIENT_ORIGINS.includes(origin) || (isLocal && LOCAL_ORIGIN.test(origin))

export const corsOptions = {
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
}
