import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import svgr from 'vite-plugin-svgr'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), svgr()],

  resolve: {
    alias: [{ find: '~', replacement: '/src' }]
  },

  build: {
    rollupOptions: {
      output: {
        // Tách thư viện lớn ra chunk riêng để trình duyệt cache lâu dài
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth'],
          motion: ['motion/react'],
          radix: ['@radix-ui/react-dialog', '@radix-ui/react-select', '@radix-ui/react-tabs', '@radix-ui/react-popover', '@radix-ui/react-dropdown-menu', '@radix-ui/react-avatar'],
          vendor: ['react', 'react-dom', 'react-router-dom', 'axios', 'socket.io-client', 'date-fns']
        }
      }
    }
  }
})
