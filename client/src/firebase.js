import { initializeApp } from 'firebase/app'
import { getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider } from 'firebase/auth'

// Firebase Web config là thông tin công khai (định danh project), không phải secret.
const firebaseConfig = {
  apiKey: 'AIzaSyC8r6_Woe2Od0EB8VUFY9Y1kxIdpqb3JQk',
  authDomain: 'doc-forum.firebaseapp.com',
  projectId: 'doc-forum',
  storageBucket: 'doc-forum.firebasestorage.app',
  messagingSenderId: '311199372831',
  appId: '1:311199372831:web:04cb860940ff73c144672a',
  measurementId: 'G-1X3ZHTEJP2'
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
// Giữ đăng nhập sau khi tải lại trang
setPersistence(auth, browserLocalPersistence).catch(() => {})

export const provider = new GoogleAuthProvider()
