import { useState } from 'react'
import { Check, Loader2, SendHorizontal, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '~/components/ui/button'
import { Textarea } from '~/components/ui/input'
import { Avatar } from '~/components/ui/misc'
import { CONTACT_STATUS_LABEL, CONTACT_TOPIC_LABEL } from '~/utils/constants'
import { dateTime } from '~/utils/format'
import { cn } from '~/lib/utils'

/* Nhãn trạng thái: Mới = đỏ (chưa ai xử lý), Đang xử lý = mực, Đã xong = mực phai có dấu tích */
export function StatusTag({ status, className }) {
  return (
    <span
      className={cn(
        'hand inline-flex items-center gap-1 border-[1.5px] px-2 text-[0.9375rem] leading-6',
        status === 'new' && 'border-mark bg-white text-mark',
        status === 'in_progress' && 'border-ink bg-white text-ink',
        status === 'resolved' && 'border-rule-strong bg-ink-wash text-ink-faded',
        className
      )}
    >
      {status === 'resolved' && <Check aria-hidden className="size-3.5" strokeWidth={2.5} />}
      {CONTACT_STATUS_LABEL[status] || status}
    </span>
  )
}

/* Một lượt nói trong cuộc trao đổi. Lời quản trị viên nền xanh nhạt, có nhãn riêng */
function Turn({ fromAdmin, name, avatar, content, createdAt }) {
  return (
    <li className={cn('border-[1.5px] px-4 py-3', fromAdmin ? 'border-ink bg-ink-wash' : 'border-rule-strong bg-white')}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {fromAdmin ? (
          <span className="hand inline-flex items-center gap-1 text-[1.0625rem] text-ink">
            <ShieldCheck aria-hidden className="size-4" /> Quản trị viên
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 font-semibold">
            <Avatar src={avatar} name={name} className="size-6" />
            {name}
          </span>
        )}
        <span className="text-sm text-muted tabular">{dateTime(createdAt)}</span>
      </p>
      <p className="mt-1.5 whitespace-pre-line text-pretty">{content}</p>
    </li>
  )
}

/**
 * Cuộc trao đổi của một yêu cầu liên hệ, dùng cho cả hai phía.
 * viewer: 'user' (trang Liên hệ) | 'admin' (trang Quản trị, có đổi trạng thái + thông tin người gửi)
 */
export function ContactThread({ ticket, viewer = 'user', onReply, onStatus, busy }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const admin = viewer === 'admin'

  const submit = async (e) => {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    try {
      await onReply(text.trim())
      setText('')
    } finally {
      setSending(false)
    }
  }

  return (
    <article aria-labelledby={`ticket-${ticket._id}`}>
      <header className="border-b-2 border-ink pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag status={ticket.status} />
          <span className="text-sm text-muted">{CONTACT_TOPIC_LABEL[ticket.topic] || 'Khác'}</span>
        </div>
        <h2 id={`ticket-${ticket._id}`} className="hand mt-2 text-balance text-[1.75rem] leading-[1.05] text-ink">
          {ticket.subject}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Gửi lúc <span className="tabular">{dateTime(ticket.createdAt)}</span>
          {ticket.postId && (
            <>
              {' · '}
              <Link to={`/forum?post=${ticket.postId}`} className="text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                Xem bài viết được nhắc tới
              </Link>
            </>
          )}
        </p>
        {admin && (
          <p className="mt-3 flex items-center gap-3 border-t border-rule pt-3">
            <Avatar src={ticket.user?.avatar} name={ticket.user?.name} />
            <span className="min-w-0">
              <Link to={`/profile/${ticket.userId}`} className="block truncate font-semibold text-body no-underline hover:underline">
                {ticket.user?.name || 'Người dùng'}
              </Link>
              <span className="block truncate text-sm text-muted">{ticket.user?.email}</span>
            </span>
          </p>
        )}
      </header>

      <ol className="mt-4 grid gap-3">
        <Turn name={ticket.user?.name} avatar={ticket.user?.avatar} content={ticket.message} createdAt={ticket.createdAt} />
        {(ticket.replies || []).map((r) => (
          <Turn key={r._id} fromAdmin={r.fromAdmin} name={r.authorName} avatar={r.fromAdmin ? '' : ticket.user?.avatar} content={r.content} createdAt={r.createdAt} />
        ))}
      </ol>

      {!admin && ticket.status === 'resolved' && (
        <p className="mt-4 text-sm text-muted">Quản trị viên đã đánh dấu yêu cầu này là xong. Bạn vẫn có thể trả lời nếu còn vướng mắc.</p>
      )}

      <form onSubmit={submit} className="mt-4 border-t-2 border-ink pt-4">
        <label htmlFor={`reply-${ticket._id}`} className="hand block text-base text-ink-faded">
          {admin ? 'Trả lời người dùng' : 'Trả lời quản trị viên'}
        </label>
        <Textarea
          id={`reply-${ticket._id}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={admin ? 'Người dùng sẽ nhận thông báo ngay khi bạn gửi…' : 'Bổ sung thông tin cho quản trị viên…'}
          maxLength={4000}
          className="mt-1.5 min-h-24"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!text.trim() || sending}>
            {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />} Gửi trả lời
          </Button>
          {admin && (
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              {ticket.status !== 'in_progress' && ticket.status !== 'resolved' && (
                <Button variant="outline" disabled={busy} onClick={() => onStatus('in_progress')}>
                  Nhận xử lý
                </Button>
              )}
              {ticket.status !== 'resolved' ? (
                <Button variant="outline" disabled={busy} onClick={() => onStatus('resolved')}>
                  <Check /> Đánh dấu đã xong
                </Button>
              ) : (
                <Button variant="ghost" disabled={busy} onClick={() => onStatus('in_progress')}>
                  Mở lại
                </Button>
              )}
            </div>
          )}
        </div>
      </form>
    </article>
  )
}
