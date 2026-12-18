import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { toast } from 'sonner'
import { adminApi, contactApi, friendApi, messageApi, notificationApi } from '~/api'
import { getIdToken } from '~/api/axiosClient'
import { SOCKET_URL } from '~/config'
import { useAuth } from '~/context/AuthContext'
import { sameId } from '~/utils/format'
import ChatBox from '~/components/ChatBox'

const InboxContext = createContext(null)

// Thông báo về bình luận / trả lời mở thẳng tab bình luận của bài
const COMMENT_TYPES = new Set(['post_comment', 'comment_reply'])
const messagePreview = (msg) => msg.text || (msg.imageUrl ? '[Ảnh]' : '')

/**
 * Hộp thư của người đang đăng nhập, sống suốt phiên (không mất khi đổi trang):
 * - một kết nối Socket.IO dùng chung; server đẩy `notification`, `receiveMessage`, `inbox:refresh`
 * - thông báo hoạt động + lời mời kết bạn (chuông)
 * - tin nhắn chưa đọc theo từng người gửi (nút tin nhắn)
 * - khung chat đang mở
 * - liên hệ quản trị viên: số phản hồi chưa đọc (người dùng), số yêu cầu mới (quản trị viên);
 *   `contactsVersion` tăng mỗi khi server báo `contacts:changed` để trang Liên hệ / Quản trị tải lại
 * - quản trị viên: số bài chờ duyệt (`moderationCount`), `moderationVersion` tăng khi server báo `moderation:changed`
 */
export function InboxProvider({ children }) {
  const { user, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [socket, setSocket] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [received, setReceived] = useState([])
  const [unreadMessages, setUnreadMessages] = useState({}) // friendId -> { sender, count, lastText, lastAt }
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState({}) // id -> hành động đang chạy
  const [chatFriend, setChatFriend] = useState(null)
  const chatRef = useRef(null)
  const [contactUnread, setContactUnread] = useState(0)
  const [adminNewCount, setAdminNewCount] = useState(0)
  const [contactsVersion, setContactsVersion] = useState(0)
  const [moderationCount, setModerationCount] = useState(0)
  const [moderationVersion, setModerationVersion] = useState(0)

  useEffect(() => {
    chatRef.current = chatFriend
  }, [chatFriend])

  const refreshContacts = useCallback(async () => {
    if (!user) {
      setContactUnread(0)
      setAdminNewCount(0)
      return
    }
    const [mine, admin] = await Promise.allSettled([contactApi.mine(), user.isAdmin ? contactApi.list('new') : Promise.resolve(null)])
    if (mine.status === 'fulfilled') setContactUnread((mine.value.tickets || []).filter((t) => t.unreadForUser).length)
    if (admin.status === 'fulfilled' && admin.value) setAdminNewCount(admin.value.counts?.new || 0)
  }, [user])

  const refreshModeration = useCallback(async () => {
    if (!user?.isAdmin) return setModerationCount(0)
    try {
      const res = await adminApi.moderationCounts()
      setModerationCount((res.counts?.pending || 0) + (res.counts?.hidden || 0))
    } catch {
      // giữ số cũ
    }
  }, [user])

  useEffect(() => {
    refreshModeration()
  }, [refreshModeration])

  const refresh = useCallback(async () => {
    refreshContacts()
    if (!user) {
      setNotifications([])
      setReceived([])
      setUnreadMessages({})
      setChatFriend(null)
      return
    }
    setLoading(true)
    const [notiRes, reqRes, msgRes] = await Promise.allSettled([notificationApi.list(30), friendApi.requests(), messageApi.unread()])
    if (notiRes.status === 'fulfilled') setNotifications(notiRes.value.notifications || [])
    if (reqRes.status === 'fulfilled') setReceived(reqRes.value.received || [])
    if (msgRes.status === 'fulfilled') {
      const map = {}
      ;(msgRes.value.unread || []).forEach((u) => {
        // Đang mở chat với người này thì tin đã được đọc ngay
        if (!sameId(chatRef.current?._id, u.friendId)) map[u.friendId] = u
      })
      setUnreadMessages(map)
    }
    setLoading(false)
  }, [user, refreshContacts])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Một socket cho cả phiên; token lấy mới ở mỗi lần (tái) kết nối
  useEffect(() => {
    if (!user?._id) return
    const s = io(SOCKET_URL, {
      auth: (cb) => {
        getIdToken()
          .then((token) => cb({ token }))
          .catch(() => cb({}))
      }
    })
    setSocket(s)
    return () => {
      s.disconnect()
      setSocket(null)
    }
  }, [user?._id])

  const markMessagesRead = useCallback((friendId) => {
    const id = String(friendId)
    setUnreadMessages((prev) => {
      if (!prev[id]) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
    messageApi.markRead(id).catch(() => {})
  }, [])

  const openChat = useCallback(
    (friend) => {
      if (!friend?._id) return
      setChatFriend({ ...friend, _id: String(friend._id) })
      markMessagesRead(friend._id)
    },
    [markMessagesRead]
  )
  const closeChat = useCallback(() => setChatFriend(null), [])

  const openPost = useCallback(
    (noti) => {
      if (noti?.link) return navigate(noti.link)
      if (!noti?.postId) return
      navigate(`/forum?post=${noti.postId}${COMMENT_TYPES.has(noti.type) ? '&side=B' : ''}`)
    },
    [navigate]
  )

  // Sự kiện thời gian thực
  useEffect(() => {
    if (!socket) return
    const onNotification = (noti) => {
      setNotifications((prev) => [noti, ...prev.filter((n) => !sameId(n._id, noti._id))])
      toast(noti.message, noti.postId || noti.link ? { action: { label: 'Xem', onClick: () => openPost(noti) } } : undefined)
    }
    const onMessage = (msg) => {
      const from = String(msg.senderId)
      if (sameId(chatRef.current?._id, from)) return // khung chat đang mở tự hiện và đánh dấu đã đọc
      const sender = msg.sender || { _id: from, name: 'Bạn bè' }
      setUnreadMessages((prev) => ({
        ...prev,
        [from]: { friendId: from, sender, count: (prev[from]?.count || 0) + 1, lastText: messagePreview(msg), lastAt: msg.createdAt }
      }))
      toast(`Tin nhắn từ ${sender.name}`, {
        description: messagePreview(msg),
        action: { label: 'Trả lời', onClick: () => openChat(sender) }
      })
    }
    socket.on('notification', onNotification)
    socket.on('receiveMessage', onMessage)
    socket.on('inbox:refresh', refresh)
    const onContacts = () => {
      setContactsVersion((v) => v + 1)
      refreshContacts()
    }
    socket.on('contacts:changed', onContacts)
    const onModeration = () => {
      setModerationVersion((v) => v + 1)
      refreshModeration()
    }
    socket.on('moderation:changed', onModeration)
    // Quản trị viên khoá tài khoản trong lúc đang online: báo và đăng xuất
    const onAccount = ({ banned, role }) => {
      // Được xác nhận / bị thu hồi tài khoản bác sĩ: cập nhật quyền ngay, không cần tải lại trang
      if (role) refreshUser()
      if (!banned) return
      toast.error('Tài khoản của bạn đã bị quản trị viên khoá.', { duration: 10000 })
      logout()
    }
    socket.on('account:status', onAccount)
    return () => {
      socket.off('account:status', onAccount)
      socket.off('contacts:changed', onContacts)
      socket.off('moderation:changed', onModeration)
      socket.off('notification', onNotification)
      socket.off('receiveMessage', onMessage)
      socket.off('inbox:refresh', refresh)
    }
  }, [socket, refresh, refreshContacts, refreshModeration, openChat, openPost, logout, refreshUser])

  const run = useCallback(async (id, label, task) => {
    setBusy((prev) => ({ ...prev, [id]: label }))
    try {
      await task()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
    }
  }, [])

  const answerRequest = useCallback(
    (requesterId, type) =>
      run(requesterId, type, async () => {
        const res = await friendApi.act(type, requesterId)
        setReceived((prev) => prev.filter((r) => !sameId(r._id, requesterId)))
        toast.success(res.message)
      }),
    [run]
  )

  const markRead = useCallback(
    (id) =>
      run(id, 'read', async () => {
        await notificationApi.markRead(id)
        setNotifications((prev) => prev.map((n) => (sameId(n._id, id) ? { ...n, isRead: true } : n)))
      }),
    [run]
  )

  const markAllRead = useCallback(() => {
    const ids = notifications.filter((n) => !n.isRead).map((n) => String(n._id))
    if (!ids.length) return
    return run('all', 'read', async () => {
      await notificationApi.markManyRead(ids)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    })
  }, [notifications, run])

  const unreadCount = notifications.filter((n) => !n.isRead).length + received.length
  const messageCount = Object.values(unreadMessages).reduce((sum, u) => sum + (u.count || 0), 0)

  const value = useMemo(
    () => ({
      socket,
      notifications,
      received,
      unreadMessages,
      loading,
      busy,
      unreadCount,
      messageCount,
      chatFriend,
      contactUnread,
      adminNewCount,
      contactsVersion,
      moderationCount,
      moderationVersion,
      refreshModeration,
      refreshContacts,
      refresh,
      answerRequest,
      markRead,
      markAllRead,
      openPost,
      openChat,
      closeChat,
      markMessagesRead
    }),
    [socket, notifications, received, unreadMessages, loading, busy, unreadCount, messageCount, chatFriend, contactUnread, adminNewCount, contactsVersion, moderationCount, moderationVersion, refreshModeration, refreshContacts, refresh, answerRequest, markRead, markAllRead, openPost, openChat, closeChat, markMessagesRead]
  )

  return (
    <InboxContext.Provider value={value}>
      {children}
      {user && chatFriend && <ChatBox key={chatFriend._id} friend={chatFriend} onClose={closeChat} />}
    </InboxContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useInboxContext = () => useContext(InboxContext)
