import { useEffect, useState } from 'react'
import { Ban, Check, CheckCheck, Clock, EyeOff, Flag, Heart, LifeBuoy, MessageCircle, UserCheck, X, Stethoscope, BadgeCheck } from 'lucide-react'
import { friendApi } from '~/api'
import { Button } from '~/components/ui/button'
import { Avatar, Skeleton } from '~/components/ui/misc'
import { timeAgo } from '~/utils/format'
import { cn } from '~/lib/utils'

function Heading({ children, value }) {
  return (
    <h3 className="hand mx-4 flex items-baseline justify-between border-b-2 border-ink pb-1 pt-3.5 text-[1.3125rem] text-ink">
      {children}
      {value ? <span className="tabular text-ink">{value}</span> : null}
    </h3>
  )
}

// Biểu tượng nhỏ ở góc avatar cho biết loại tương tác
const TYPE_ICON = {
  post_like: Heart,
  post_comment: MessageCircle,
  comment_reply: MessageCircle,
  friend_request_accepted: UserCheck,
  contact_new: LifeBuoy,
  contact_reply: LifeBuoy,
  contact_status: LifeBuoy,
  post_report: Flag,
  report_result: Flag,
  doctor_proposed: Stethoscope,
  doctor_verified: BadgeCheck,
  doctor_review: Stethoscope,
  doctor_photo_removed: EyeOff,
  post_pending: Clock,
  post_approved: BadgeCheck,
  post_rejected: Ban,
  post_hidden: EyeOff,
  post_held: Clock
}

// Thông báo: lời mời kết bạn + hoạt động
export function InboxPanel({ inbox, onOpenPost, onOpenProfile }) {
  const { notifications, received, loading, busy, answerRequest, markRead, markAllRead } = inbox
  const unread = notifications.filter((n) => !n.isRead).length

  return (
    <div className="max-h-[70dvh] overflow-y-auto pb-2">
      <Heading value={received.length}>Lời mời kết bạn</Heading>
      {loading && !received.length ? (
        <Skeleton className="mx-4 my-3 h-10" />
      ) : received.length === 0 ? (
        <p className="px-4 py-3 text-[0.9375rem] text-muted">Chưa có lời mời nào.</p>
      ) : (
        <ul>
          {received.map((r) => {
            const id = String(r._id)
            return (
              <li key={id} className="flex items-center gap-3 px-4 py-2.5">
                <button type="button" onClick={() => onOpenProfile(id)} aria-label={`Trang của ${r.name}`}>
                  <Avatar src={r.avatar} name={r.name} />
                </button>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.name || 'Người dùng'}</span>
                  <span className="text-sm text-muted">muốn kết bạn với bạn</span>
                </span>
                <Button size="icon" variant="outline" aria-label={`Chấp nhận lời mời của ${r.name}`} onClick={() => answerRequest(id, 'accept')} disabled={!!busy[id]}>
                  <Check />
                </Button>
                <Button size="icon" variant="ghost" aria-label={`Từ chối lời mời của ${r.name}`} onClick={() => answerRequest(id, 'reject')} disabled={!!busy[id]}>
                  <X />
                </Button>
              </li>
            )
          })}
        </ul>
      )}

      <Heading value={unread ? `${unread} mới` : null}>Hoạt động</Heading>
      {loading && !notifications.length ? (
        [0, 1, 2].map((i) => <Skeleton key={i} className="mx-4 my-3 h-10" />)
      ) : notifications.length === 0 ? (
        <p className="px-4 py-3 text-[0.9375rem] text-muted">Khi có người thích, bình luận bài của bạn hoặc bạn bè đăng bài, thông báo sẽ hiện ở đây.</p>
      ) : (
        <ul>
          {notifications.map((noti) => {
            const id = String(noti._id)
            // Thông báo hệ thống (vd. bài tự tạm ẩn) không có người gửi
            const from = noti.fromUserInfo?.name ? noti.fromUserInfo : { name: 'Doc Forum' }
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!noti.isRead) markRead(id)
                    if (noti.postId || noti.link) onOpenPost(noti)
                  }}
                  className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-ink-wash"
                >
                  <span className="relative shrink-0">
                    <Avatar src={from.avatar} name={from.name} className="size-8" />
                    {TYPE_ICON[noti.type] &&
                      (() => {
                        const Icon = TYPE_ICON[noti.type]
                        return (
                          <span aria-hidden className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center border-[1.5px] border-ink bg-paper text-ink">
                            <Icon className={cn('size-2.5', noti.type === 'post_like' && 'fill-mark text-mark')} strokeWidth={2.5} />
                          </span>
                        )
                      })()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block leading-snug', noti.isRead ? 'text-body' : 'font-semibold text-ink')}>{noti.message || 'Thông báo'}</span>
                    <span className="text-sm text-muted">{timeAgo(noti.createdAt)}</span>
                  </span>
                  {!noti.isRead && <span className="mt-2 size-2 shrink-0 rounded-[2px] bg-mark" aria-label="Chưa đọc" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {unread > 0 && (
        <div className="px-2 pt-1">
          <Button variant="ghost" size="sm" onClick={markAllRead} disabled={!!busy.all}>
            <CheckCheck /> Đánh dấu đã đọc hết
          </Button>
        </div>
      )}
    </div>
  )
}

// Tin nhắn mới (theo người gửi) + bạn bè: mở trang cá nhân hoặc nhắn tin
export function FriendsPanel({ onChat, onOpenProfile, unread = {} }) {
  const conversations = Object.values(unread).sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt))
  const [friends, setFriends] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let alive = true
    friendApi
      .mine()
      .then((res) => alive && (setFriends(res.friends || []), setStatus('ready')))
      .catch((error) => alive && setStatus(error.message))
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className="max-h-[70dvh] overflow-y-auto pb-2">
      {conversations.length > 0 && (
        <>
          <Heading value={`${conversations.length} người`}>Tin nhắn mới</Heading>
          <ul>
            {conversations.map((c) => (
              <li key={c.friendId}>
                <button type="button" onClick={() => onChat(c.sender)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-ink-wash">
                  <Avatar src={c.sender?.avatar} name={c.sender?.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{c.sender?.name}</span>
                    <span className="block truncate text-sm text-body">{c.lastText || 'Tin nhắn mới'}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm text-muted tabular">{timeAgo(c.lastAt)}</span>
                    <span className="ml-auto mt-0.5 grid h-[22px] min-w-[22px] place-items-center bg-mark px-1 text-sm font-bold leading-none text-white tabular" aria-label={`${c.count} tin chưa đọc`}>
                      {c.count}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Heading value={status === 'ready' ? friends.length : null}>Bạn bè</Heading>
      {status === 'loading' && [0, 1, 2].map((i) => <Skeleton key={i} className="mx-4 my-3 h-10" />)}
      {status !== 'loading' && status !== 'ready' && <p className="px-4 py-3 text-muted">Chưa tải được danh sách bạn bè. {status}</p>}
      {status === 'ready' && friends.length === 0 && (
        <p className="px-4 py-3 text-[0.9375rem] text-muted">Chưa có bạn bè. Mở trang cá nhân của một người và bấm “Kết bạn” để nhắn tin với họ.</p>
      )}
      <ul>
        {friends.map((friend) => (
          <li key={friend._id} className="flex items-center gap-3 px-4 py-1.5">
            <button type="button" onClick={() => onOpenProfile(String(friend._id))} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
              <Avatar src={friend.avatar} name={friend.name} />
              <span className="truncate font-semibold">{friend.name}</span>
            </button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={unread[String(friend._id)] ? `Nhắn tin với ${friend.name}, có tin chưa đọc` : `Nhắn tin với ${friend.name}`}
              onClick={() => onChat(friend)}
              className="relative"
            >
              <MessageCircle />
              {unread[String(friend._id)] && <span aria-hidden className="absolute right-2 top-2 size-2 bg-mark" />}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
