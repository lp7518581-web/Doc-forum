import { env } from '~/config/environment.js'

// Quản trị viên = email nằm trong ADMIN_EMAILS (server/.env)
export const isAdminEmail = (email) => Boolean(email) && env.ADMIN_EMAILS.includes(String(email).toLowerCase())
