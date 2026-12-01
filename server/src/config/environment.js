import 'dotenv/config' // Load environment variables from .env file

export const env = {
  MONGODB_URI : process.env.MONGODB_URI,
  DATABASE_NAME : process.env.DATABASE_NAME,
  APP_HOST : process.env.APP_HOST,
  APP_PORT : process.env.APP_PORT,
  AUTHOR : process.env.AUTHOR,
  // Danh sách origin của client được phép gọi API, ngăn cách bằng dấu phẩy
  CLIENT_ORIGINS : (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Email Google của quản trị viên, ngăn cách bằng dấu phẩy (không phân biệt hoa thường)
  ADMIN_EMAILS : (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

