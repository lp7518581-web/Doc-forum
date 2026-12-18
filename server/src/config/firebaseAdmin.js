import admin from 'firebase-admin'
import fs from 'node:fs'
import path from 'node:path'

// Key Firebase Admin, theo thứ tự:
//   1. FIREBASE_SERVICE_ACCOUNT: nội dung JSON (hoặc JSON mã hoá base64) đặt thẳng trong biến môi trường,
//      cho nền tảng không gắn được file bí mật (Railway, Render…)
//   2. FIREBASE_ADMIN_KEY_PATH: đường dẫn file (Docker secret /run/secrets/firebase_admin)
//   3. src/config/serviceAccount.json khi chạy trên máy
function readInlineKey(raw) {
  const text = raw.trim()
  try {
    return JSON.parse(text.startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8'))
  } catch {
    // Không in nội dung biến (là bí mật), chỉ báo sai định dạng
    console.error('FIREBASE_SERVICE_ACCOUNT không phải JSON hợp lệ (dán nguyên file JSON, hoặc chuỗi base64 của file).')
    return null
  }
}

const configuredPath = process.env.FIREBASE_ADMIN_KEY_PATH
const serviceAccountPaths = configuredPath
  ? [path.resolve(configuredPath)]
  : [
    path.resolve('src/config/serviceAccount.json'),
    path.resolve('src/config/serviceAcount.json') // legacy misspelling
  ]
const serviceAccountPath = serviceAccountPaths.find((filePath) => fs.existsSync(filePath))
const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  ? readInlineKey(process.env.FIREBASE_SERVICE_ACCOUNT)
  : serviceAccountPath
    ? JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))
    : null
let bucket = null

// Login and public read APIs can run locally without Firebase Admin credentials.
// Protected API routes and authenticated sockets still require this key.
if (serviceAccount) {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      storageBucket: 'doc-forum.firebasestorage.app'
    })
  }

  bucket = admin.storage().bucket()
} else {
  console.warn('Firebase Admin credentials not found; protected API routes and authenticated sockets are unavailable.')
}

export { admin, bucket }
