import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Landing from './pages/Landing'
import Forum from './pages/Forum'
import Profile from './pages/Profile'
import Login from './pages/Login'
import Contact from './pages/Contact'
import Saved from './pages/Saved'
import Assistant from './pages/Assistant'
import AdminLayout, { AdminIndex } from './pages/admin/AdminLayout'
import AdminPosts from './pages/admin/AdminPosts'
import AdminModeration from './pages/admin/AdminModeration'
import AdminUsers from './pages/admin/AdminUsers'
import AdminRequests from './pages/admin/AdminRequests'
import AdminDirectory from './pages/admin/AdminDirectory'

// Đổi trang thì về đầu trang (mở / đóng hộp chi tiết bằng ?post= thì không)
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/forum" element={<Forum />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profile/:userId" element={<Profile />} />
        <Route path="/lien-he" element={<Contact />} />
        <Route path="/da-luu" element={<Saved />} />
        <Route path="/tro-ly" element={<Assistant />} />
        {/* Khu quản trị: giao diện riêng, chỉ ba mục quản lý */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminIndex />} />
          <Route path="duyet-bai" element={<AdminModeration />} />
          <Route path="bai-viet" element={<AdminPosts />} />
          <Route path="nguoi-dung" element={<AdminUsers />} />
          <Route path="danh-ba" element={<AdminDirectory />} />
          <Route path="yeu-cau" element={<AdminRequests />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
