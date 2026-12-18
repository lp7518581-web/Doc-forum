import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { Bookmark, Flag, Heart, Hospital, MessageCircle, MessagesSquare, MoreVertical, Pencil, Stethoscope, Trash2 } from 'lucide-react'
import { Avatar, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/misc'
import { BrandStripe, DoctorAccountTag, RatingMark, SpecialtyTag, VerifiedMark } from '~/components/doc'
import { cn, doctorPhotoClass } from '~/lib/utils'
import { sameId, timeAgo } from '~/utils/format'
import { isDiscussion, isPublicPost } from '~/utils/constants'
import { ModerationNote } from '~/components/ModerationNote'

// Nơi khám bấm được để lọc bảng tin; chạy như chữ thường, dấu "·" dính chữ trước.
// Mọi bài đều ở Hà Nội nên chỉ hiện bệnh viện.
function Place({ post, onFilterPlace }) {
  const parts = [
    post.workplace && { label: post.workplace, filter: { workplace: post.workplace } }
  ].filter(Boolean)
  // Nút là khối inline nên trình duyệt được ngắt dòng ngay sau nó: dấu "·" phía sau phải nằm cùng cụm nowrap với nút
  return parts.map((part, i) => (
    <span key={part.label}>
      {i === 0 && ' · '}
      <span className={onFilterPlace ? 'whitespace-nowrap' : undefined}>
      {onFilterPlace ? (
        <button
          type="button"
          onClick={() => onFilterPlace(part.filter)}
          aria-label={`Lọc bảng tin theo ${part.label}`}
          className="relative z-10 inline py-1 text-left underline decoration-rule-strong underline-offset-[0.2em] hover:text-mark hover:decoration-mark"
        >
          {part.label}
        </button>
      ) : (
        part.label
      )}
      {i < parts.length - 1 && ' ·'}
      </span>
      {i < parts.length - 1 && ' '}
    </span>
  ))
}

// Ảnh trên thẻ bài đánh giá là ảnh của bác sĩ được đánh giá (ảnh bác sĩ tự đăng, hoặc từ Hello Bacsi).
// Màn rộng: khung ảnh bên phải. Màn hẹp: ảnh nhỏ đầu dòng tên bác sĩ (xem PostBox), để cột chữ không bị ép.
// Ảnh hỏng thì ẩn khung, không để ô trống
function DoctorPhoto({ post }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <span className={cn('hidden size-[132px] shrink-0 rotate-[1.2deg] overflow-hidden border-2 border-ink shadow-[var(--shadow-photo)] sm:block', doctorPhotoClass({ ownPhoto: post.doctorPhotoOwn }))}>
      <img
        src={post.doctorPhotoUrl}
        alt={`Ảnh BS. ${post.doctor}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="size-full object-cover"
      />
    </span>
  )
}

// Nhãn trên của bài thảo luận: không có điểm, chỉ ghi loại bài.
// compact: màn hình hẹp chỉ còn biểu tượng (chữ vẫn đọc được bằng trình đọc màn hình) để nhãn trên không tràn
export function DiscussionMark({ className, compact = false }) {
  return (
    <span
      title="Bài thảo luận"
      className={cn('hand inline-flex h-9 shrink-0 items-center gap-2 border-[1.5px] border-ink px-2.5 text-[1.0625rem] leading-none text-ink', compact && 'max-sm:w-9 max-sm:justify-center max-sm:px-0', className)}
    >
      <MessagesSquare aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
      <span className={cn(compact && 'max-sm:sr-only')}>Thảo luận</span>
    </span>
  )
}

// Nút lưu bài (đánh dấu trang): dùng chung cho thẻ bài và hộp chi tiết
export function SaveToggle({ saved, onToggle, disabled, className }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={saved}
      aria-label={saved ? 'Bỏ lưu bài' : 'Lưu bài'}
      title={saved ? 'Bỏ lưu bài' : 'Lưu bài để đọc lại'}
      onClick={onToggle}
      className={cn('grid size-11 place-items-center text-ink transition-colors hover:bg-ink-wash', className)}
    >
      <Bookmark className={cn('size-5', saved && 'fill-current')} />
    </button>
  )
}

// Một bài = một bìa băng: nhãn trên (điểm, số liệu, sọc đỏ), tiêu đề viết tay, dòng bác sĩ, chân thẻ tác giả.
// Bài thảo luận: nhãn "Thảo luận" thay cho điểm, không có dòng bác sĩ / nơi khám.
// Phản hồi của bác sĩ (tài khoản bác sĩ) trong bài: { user, id } của bình luận / trả lời mới nhất,
// ưu tiên bác sĩ được đánh giá trong bài. id dùng để mở thẳng và làm nổi bật phản hồi đó.
function doctorResponder(post) {
  if (!Array.isArray(post.comments)) return null
  const items = post.comments
    .flatMap((c) => [{ user: c.user, id: c._id, at: c.createdAt }, ...(c.replies || []).map((r) => ({ user: r.user, id: r._id, at: r.createdAt }))])
    .filter((x) => x.user?.doctorId)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
  return items.find((x) => post.doctorId && String(x.user.doctorId) === String(post.doctorId)) || items[0] || null
}

function PostBox({ post, currentUserId, onOpen, onLike, onFilterPlace, onEdit, onDelete, saved = false, onSave, onReport, preview = false }) {
  const reduce = useReducedMotion()
  const likes = post.likes || []
  const liked = currentUserId ? likes.some((id) => sameId(id, currentUserId)) : false
  const commentCount = Array.isArray(post.comments) ? post.comments.length : post.comments || 0
  const isOwner = !preview && sameId(post.author?._id, currentUserId)
  const canReport = !preview && !isOwner && Boolean(onReport)
  const specialty = post.tags?.[0]
  const discussion = isDiscussion(post)
  // Bài chờ duyệt / bị từ chối / tạm ẩn (chỉ tác giả thấy trên trang cá nhân): chưa thích, bình luận, lưu được
  const locked = !preview && !isPublicPost(post)
  const responder = doctorResponder(post)

  return (
    <motion.article
      layout={!preview && !reduce}
      initial={preview || reduce ? false : { opacity: 0.35, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'group relative rounded-[2px] border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink',
        !preview && 'transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] focus-within:shadow-[var(--shadow-lift)]'
      )}
    >
      {/* Nhãn trên */}
      <div className="mx-1.5 flex items-center gap-3 border-b-[1.5px] border-ink px-3.5 pb-2.5 pt-3.5 sm:px-4">
        {discussion ? <DiscussionMark compact /> : <RatingMark value={post.rating} />}
        <span className="hand ml-auto whitespace-nowrap text-base text-ink-faded tabular">
          {commentCount} bình luận · {likes.length} thích
        </span>
        <BrandStripe vertical size={22} />
      </div>

      {locked && <ModerationNote post={post} compact className="mx-1.5 border-b border-rule px-3.5 py-2 sm:px-4" />}

      {/* Thân */}
      <div className="flex gap-5 px-4 pb-3.5 pt-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <h3 className="hand line-clamp-2 text-balance text-[1.5rem] leading-[1.08] text-ink sm:text-[1.75rem]">
            {preview ? (
              post.title || 'Chưa có tiêu đề'
            ) : (
              <button type="button" onClick={() => onOpen?.(post)} className="hand text-left after:absolute after:inset-0 after:content-['']">
                {post.title || 'Chưa có tiêu đề'}
              </button>
            )}
          </h3>
          {!discussion && (
            <p className="mt-2 flex items-start gap-1.5 text-base leading-snug text-body">
              {post.doctorPhotoUrl && <Avatar src={post.doctorPhotoUrl} name={post.doctor} className={cn('size-10 sm:hidden', doctorPhotoClass({ ownPhoto: post.doctorPhotoOwn }))} />}
              <Hospital aria-hidden className={cn('mt-[3px] size-[18px] shrink-0 text-ink', post.doctorPhotoUrl && 'max-sm:hidden')} />
              <span>
                <strong className="font-bold">{post.doctor ? `BS. ${post.doctor}` : 'Chưa ghi tên bác sĩ'}</strong>
                {post.doctorVerified && <VerifiedMark verified compact className="ml-1" />}
                <Place post={post} onFilterPlace={preview ? null : onFilterPlace} />
              </span>
            </p>
          )}
          {post.content && <p className={cn('mt-2 max-w-[62ch] text-base', discussion ? 'line-clamp-3 text-body' : 'line-clamp-2 text-muted')}>{post.content}</p>}
          {specialty && <SpecialtyTag className="mt-2.5">{specialty}</SpecialtyTag>}
        </div>
        {!discussion && post.doctorPhotoUrl ? (
          <DoctorPhoto key={post.doctorPhotoUrl} post={post} />
        ) : (
          post.imageUrl && (
          <img
            src={post.imageUrl}
            alt=""
            loading="lazy"
            className="hidden size-[132px] shrink-0 rotate-[1.2deg] border-2 border-ink object-cover shadow-[var(--shadow-photo)] sm:block"
          />
          )
        )}
      </div>

      {/* Bác sĩ đã phản hồi: hiện nổi bật ngay trên thẻ, bấm để mở bình luận */}
      {responder && !locked && (
        <button
          type="button"
          disabled={preview}
          onClick={() => onOpen?.(post, 'B', String(responder.id))}
          className="relative z-10 mx-1.5 flex w-[calc(100%-0.75rem)] items-center gap-2 border-t border-rule bg-ink-wash px-3.5 py-2 text-left text-[0.9375rem] text-ink transition-colors hover:bg-ink-wash/70 sm:px-4"
        >
          <Stethoscope aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 truncate">
            <span className="font-semibold">BS. {responder.user.name}</span> đã phản hồi
          </span>
          <span className="hand ml-auto shrink-0 text-base">Xem</span>
        </button>
      )}

      {/* Chân thẻ */}
      <footer className="mx-1.5 mb-1.5 flex items-center gap-1 border-t border-rule px-2 py-1 sm:px-3.5">
        <Link
          to={preview ? '#' : `/profile/${post.author?._id}`}
          className="relative z-10 flex min-h-11 min-w-0 items-center gap-2 text-sm text-body no-underline [&:hover_.name]:underline"
          onClick={(e) => preview && e.preventDefault()}
        >
          <Avatar src={post.author?.avatar} name={post.author?.name} className="size-7" />
          <span className="truncate">
            <span className="name font-semibold">{post.author?.name || 'Người dùng'}</span>
            {post.author?.doctorId && <DoctorAccountTag className="ml-1.5 align-[1px]" />}
            {' · '}
            <span className="text-muted">{preview ? 'vừa xong' : timeAgo(post.createdAt)}</span>
          </span>
        </Link>

        <div className="relative z-10 ml-auto flex items-center">
          <button
            type="button"
            disabled={preview || locked}
            aria-pressed={liked}
            aria-label={liked ? 'Bỏ thích' : 'Thích'}
            title={liked ? 'Bỏ thích' : 'Thích bài này'}
            onClick={() => onLike?.(post)}
            className={cn('grid size-11 place-items-center transition-colors hover:bg-ink-wash', liked ? 'text-mark' : 'text-ink', locked && 'text-pencil hover:bg-transparent')}
          >
            <Heart className={cn('size-5', liked && 'fill-current')} />
          </button>
          <button type="button" disabled={preview || locked} aria-label="Mở bình luận" title="Bình luận" onClick={() => onOpen?.(post, 'B')} className={cn('grid size-11 place-items-center text-ink transition-colors hover:bg-ink-wash', locked && 'text-pencil hover:bg-transparent')}>
            <MessageCircle className="size-5" />
          </button>
          {!locked && <SaveToggle saved={saved} disabled={preview} onToggle={() => onSave?.(post)} />}
          {/* Bài của mình: sửa / xoá. Bài người khác: báo cáo (không có onReport — vd. quản trị viên — thì không hiện) */}
          {(isOwner || canReport) && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Tuỳ chọn bài viết" className="grid size-11 place-items-center text-ink hover:bg-ink-wash">
                <MoreVertical className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {isOwner ? (
                  <>
                    <DropdownMenuItem onSelect={() => onEdit?.(post)}>
                      <Pencil /> Sửa bài
                    </DropdownMenuItem>
                    <DropdownMenuItem destructive onSelect={() => onDelete?.(post)}>
                      <Trash2 /> Xoá bài
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem destructive onSelect={() => onReport(post)}>
                    <Flag /> Báo cáo bài
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </footer>
    </motion.article>
  )
}

export default PostBox
