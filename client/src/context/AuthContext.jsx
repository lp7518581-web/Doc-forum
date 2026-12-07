import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth'
import { toast } from 'sonner'
import { auth, provider } from '~/firebase'
import { authApi, postApi } from '~/api'
import LoginDialog from '~/components/LoginDialog'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [user, setUser] = useState(null) // người dùng trong MongoDB
  const [status, setStatus] = useState('loading') // loading | ready
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [loginReason, setLoginReason] = useState(null) // null = hộp giải thích đang đóng
  const [savedIds, setSavedIds] = useState(() => new Set()) // id các bài đã lưu (cả đánh giá lẫn thảo luận)

  // Firebase là nguồn sự thật về phiên đăng nhập; mỗi lần đổi phiên thì đồng bộ với backend.
  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null)
        setUser(null)
        setSavedIds(new Set())
        setStatus('ready')
        return
      }
      try {
        const { user: backendUser } = await authApi.login({
          name: fbUser.displayName,
          email: fbUser.email,
          avatar: fbUser.photoURL
        })
        setFirebaseUser(fbUser)
        setUser(backendUser)
        setSavedIds(new Set((backendUser?.savedPosts || []).map(String)))
      } catch (error) {
        setFirebaseUser(null)
        setUser(null)
        // Tài khoản bị khoá: thoát phiên Google luôn để không kẹt ở trạng thái nửa đăng nhập
        if (error.response?.status === 403) signOut(auth)
        toast.error(`Đăng nhập không thành công: ${error.message}`)
      } finally {
        setStatus('ready')
      }
    })
  }, [])

  // Mở thẳng cửa sổ Google (dùng sau khi người dùng đã đọc lời giải thích)
  const login = useCallback(async () => {
    if (isSigningIn) return
    setIsSigningIn(true)
    try {
      await signInWithPopup(auth, provider)
      setLoginReason(null)
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
        toast.error('Không mở được cửa sổ đăng nhập Google. Hãy cho phép cửa sổ bật lên rồi thử lại.')
      }
    } finally {
      setIsSigningIn(false)
    }
  }, [isSigningIn])

  // Mọi lối đăng nhập của khách đi qua đây: nói rõ đăng nhập để làm gì trước khi mở Google
  const askLogin = useCallback((reason = 'Đăng nhập để thích, bình luận và kể trải nghiệm của bạn.') => {
    setLoginReason(reason)
  }, [])

  const logout = useCallback(() => signOut(auth), [])

  // Lưu / bỏ lưu một bài: cập nhật ngay trên giao diện, lỗi thì trả lại trạng thái cũ
  const toggleSave = useCallback(
    async (post) => {
      if (!user) return askLogin('Đăng nhập để lưu bài viết và đọc lại sau trong mục Bài đã lưu.')
      const id = String(post._id)
      const wasSaved = savedIds.has(id)
      const flip = (saved) =>
        setSavedIds((prev) => {
          const next = new Set(prev)
          if (saved) next.add(id)
          else next.delete(id)
          return next
        })
      flip(!wasSaved)
      try {
        await postApi.toggleSave(id)
        toast.success(wasSaved ? 'Đã bỏ lưu bài viết.' : 'Đã lưu. Xem lại trong mục Bài đã lưu.')
      } catch (error) {
        flip(wasSaved)
        toast.error(error.message)
      }
    },
    [user, savedIds, askLogin]
  )

  // Trang Bài đã lưu lấy danh sách mới nhất từ máy chủ (có thể đã lưu ở thiết bị khác)
  const syncSaved = useCallback((ids = []) => setSavedIds(new Set(ids.map(String))), [])

  const value = useMemo(
    () => ({ user, firebaseUser, status, isSigningIn, login, askLogin, logout, savedIds, toggleSave, syncSaved }),
    [user, firebaseUser, status, isSigningIn, login, askLogin, logout, savedIds, toggleSave, syncSaved]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      <LoginDialog
        open={Boolean(loginReason) && !user}
        reason={loginReason}
        busy={isSigningIn}
        onConfirm={login}
        onClose={() => setLoginReason(null)}
      />
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
