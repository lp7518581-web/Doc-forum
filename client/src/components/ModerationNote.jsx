import { Ban, Clock, EyeOff } from 'lucide-react'
import { cn } from '~/lib/utils'
import { postStatus } from '~/utils/constants'

// Bài chưa công khai: chỉ người viết và quản trị viên thấy, kèm lời giải thích vì sao
const NOTE = {
  pending: {
    icon: Clock,
    title: 'Chờ duyệt',
    short: 'Chỉ bạn và quản trị viên thấy bài này',
    text: 'Chỉ người viết và quản trị viên thấy bài này. Quản trị viên sẽ xem và đăng sớm; trong lúc chờ, bài chưa tính vào điểm bác sĩ và chưa nhận bình luận.'
  },
  rejected: {
    icon: Ban,
    title: 'Chưa được đăng',
    short: 'Sửa bài để gửi duyệt lại',
    text: 'Quản trị viên chưa đăng bài này. Sửa bài theo góp ý rồi lưu, bài sẽ tự gửi duyệt lại.'
  },
  hidden: {
    icon: EyeOff,
    title: 'Tạm ẩn',
    short: 'Đang chờ quản trị viên xem báo cáo',
    text: 'Bài có nhiều báo cáo nên tạm ẩn khỏi diễn đàn trong lúc quản trị viên xem lại. Bạn không cần làm gì thêm.'
  }
}

/**
 * compact: một dòng trên thẻ bài (PostBox); đầy đủ: khung trong hộp chi tiết (PostDetail) kèm lý do.
 * Không hiện gì với bài đã đăng.
 */
export function ModerationNote({ post, compact = false, className }) {
  const status = postStatus(post)
  if (status === 'published') return null
  const note = NOTE[status]
  const Icon = note.icon
  const m = post.moderation || {}
  const flags = (m.flags || []).filter((f) => f.code !== 'mode_all')

  if (compact) {
    return (
      <p className={cn('flex items-center gap-2 text-sm text-ink', className)}>
        <Icon aria-hidden className="size-4 shrink-0" />
        <span className="hand text-base leading-none">{note.title}</span>
        <span className="truncate text-muted">{status === 'rejected' && m.reasonLabel ? m.reasonLabel : note.short}</span>
      </p>
    )
  }

  return (
    <div role="status" className={cn('border-[1.5px] border-ink bg-ink-wash px-4 py-3', className)}>
      <p className="flex items-center gap-2 text-ink">
        <Icon aria-hidden className="size-[18px] shrink-0" />
        <span className="hand text-[1.25rem] leading-none">{note.title}</span>
      </p>
      <p className="mt-1.5 max-w-[64ch] text-[0.9375rem] text-body">{note.text}</p>
      {status === 'rejected' && (m.reasonLabel || m.message) && (
        <p className="mt-2 max-w-[64ch] text-[0.9375rem] text-body">
          {m.reasonLabel && <strong className="font-semibold">Lý do: {m.reasonLabel}.</strong>}
          {m.message && <span className="mt-1 block whitespace-pre-line">Lời nhắn của quản trị viên: “{m.message}”</span>}
        </p>
      )}
      {status === 'pending' && flags.length > 0 && <p className="mt-2 text-sm text-muted">Cần xem trước vì: {flags.map((f) => f.label.toLowerCase()).join('; ')}.</p>}
    </div>
  )
}

export default ModerationNote
