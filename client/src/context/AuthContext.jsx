import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { signInWithCustomToken, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth'
import { toast } from 'sonner'
import { auth, provider } from '~/firebase'
import { authApi, doctorAccountApi, postApi } from '~/api'
import LoginDialog from '~/components/LoginDialog'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [user, setUser] = useState(null) // người dùng trong MongoDB
  const [status, setStatus] = useState('loading') // loading | ready
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [loginReason, setLoginReason] = useState(null) // null = hộp giải thích đang đóng
  const [loginMode, setLoginMode] = useState('google') // 'google' | 'doctor' (tên đăng nhập + mật khẩu)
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
        if (backendUser?.role === 'doctor' && backendUser.usesTempPassword) {
          toast.info('Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu ở Trang bác sĩ của tôi.', { id: 'temp-password', duration: 8000 })
        }
      } catch (error) {
        setFirebaseUser(null)
        setUser(null)
        // Tài khoản bị khoá / tài khoản bác sĩ đã bị gỡ: thoát phiên luôn để không kẹt ở trạng thái nửa đăng nhập
        if ([401, 403].includes(error.response?.status)) signOut(auth)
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

  // Mọi lối đăng nhập của khách đi qua đây: nói rõ đăng nhập để làm gì trước khi mở Google.
  // mode 'doctor': mở thẳng phần đăng nhập tài khoản bác sĩ
  const askLogin = useCallback((reason = 'Đăng nhập để thích, bình luận và kể trải nghiệm của bạn.', mode = 'google') => {
    setLoginMode(mode)
    setLoginReason(reason)
  }, [])

  // Tài khoản bác sĩ: máy chủ kiểm tra mật khẩu, trả token để đăng nhập Firebase; phần còn lại như tài khoản Google.
  // Lỗi (sai mật khẩu…) ném ra để hộp đăng nhập hiện ngay dưới ô nhập.
  const loginDoctor = useCallback(async (username, password) => {
    setIsSigningIn(true)
    try {
      const { token } = await doctorAccountApi.login({ username, password })
      await signInWithCustomToken(auth, token)
      setLoginReason(null)
    } finally {
      setIsSigningIn(false)
    }
  }, [])

  const logout = useCallback(() => signOut(auth), [])

  // Quyền tài khoản vừa đổi (vd. tài khoản bác sĩ bị gỡ): lấy lại thông tin người dùng từ máy chủ
  const refreshUser = useCallback(async () => {
    const fbUser = auth.currentUser
    if (!fbUser) return
    try {
      const { user: backendUser } = await authApi.login({ name: fbUser.displayName, email: fbUser.email, avatar: fbUser.photoURL })
      setUser(backendUser)
    } catch (error) {
      // Tài khoản không còn dùng được: thoát phiên; lỗi khác giữ thông tin cũ, lần tải trang sau sẽ đúng
      if ([401, 403].includes(error.response?.status)) signOut(auth)
    }
  }, [])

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
    () => ({ user, firebaseUser, status, isSigningIn, login, loginDoctor, askLogin, logout, refreshUser, savedIds, toggleSave, syncSaved }),
    [user, firebaseUser, status, isSigningIn, login, loginDoctor, askLogin, logout, refreshUser, savedIds, toggleSave, syncSaved]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      <LoginDialog
        open={Boolean(loginReason) && !user}
        reason={loginReason}
        mode={loginMode}
        onModeChange={setLoginMode}
        busy={isSigningIn}
        onConfirm={login}
        onDoctorLogin={loginDoctor}
        onClose={() => setLoginReason(null)}
      />
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
