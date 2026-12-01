import { useInboxContext } from '~/context/InboxContext'

// Hộp thư dùng chung của phiên đăng nhập (xem context/InboxContext.jsx):
// thông báo, lời mời kết bạn, tin nhắn chưa đọc, socket và khung chat đang mở.
export default function useInbox() {
  return useInboxContext()
}
