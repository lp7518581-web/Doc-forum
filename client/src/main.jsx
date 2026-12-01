import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
// Patrick Hand (đủ mọi subset: chữ hoa tiếng Việt có dấu chồng) cho tiêu đề và nhãn; Be Vietnam Pro cho nội dung
import '@fontsource/patrick-hand/400.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-700.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/latin-700.css'
import './styles/globals.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { InboxProvider } from './context/InboxContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Tôn trọng "giảm chuyển động" của hệ điều hành cho mọi animation Motion */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <InboxProvider>
            <App />
          </InboxProvider>
          <Toaster position="bottom-left" closeButton />
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>
)
