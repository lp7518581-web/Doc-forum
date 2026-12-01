import admin from 'firebase-admin'
import fs from 'node:fs'
import path from 'node:path'

const configuredPath = process.env.FIREBASE_ADMIN_KEY_PATH
const serviceAccountPaths = configuredPath
  ? [path.resolve(configuredPath)]
  : [
    path.resolve('src/config/serviceAccount.json'),
    path.resolve('src/config/serviceAcount.json') // legacy misspelling
  ]
const serviceAccountPath = serviceAccountPaths.find((filePath) => fs.existsSync(filePath))
let bucket = null

// Login and public read APIs can run locally without Firebase Admin credentials.
// Protected API routes and authenticated sockets still require this file.
if (serviceAccountPath) {
  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))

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
