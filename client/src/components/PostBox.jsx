import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { Heart, Hospital, MessageCircle, MoreVertical, Pencil, Trash2 } from 'lucide-react'
import { Avatar, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/misc'
import { BrandStripe, RatingMark, SpecialtyTag } from '~/components/doc'
import { cn } from '~/lib/utils'
import { sameId, timeAgo } from '~/utils/format'

// Nơi khám bấm được để lọc bảng tin; chạy như chữ thường, dấu "·" dính chữ trước
function Place({ post, onFilterPlace }) {
  const parts = [
    post.workplace && { label: post.workplace, filter: { city: post.city || '', workplace: post.workplace } },
    post.city && { label: post.city, filter: { city: post.city, workplace: '' } }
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

// Một bài = một bìa băng: nhãn trên (điểm, số liệu, sọc đỏ), tiêu đề viết tay, dòng bác sĩ, chân thẻ tác giả.
function PostBox({ post, currentUserId, onOpen, onLike, onFilterPlace, onEdit, onDelete, preview = false }) {
  const reduce = useReducedMotion()
  const likes = post.likes || []
  const liked = currentUserId ? likes.some((id) => sameId(id, currentUserId)) : false
  const commentCount = Array.isArray(post.comments) ? post.comments.length : post.comments || 0
  const isOwner = !preview && sameId(post.author?._id, currentUserId)
  const specialty = post.tags?.[0]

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
        <RatingMark value={post.rating} />
        <span className="hand ml-auto whitespace-nowrap text-base text-ink-faded tabular">
          {commentCount} bình luận · {likes.length} thích
        </span>
        <BrandStripe vertical size={22} />
      </div>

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
          <p className="mt-2 flex items-start gap-1.5 text-base leading-snug text-body">
            <Hospital aria-hidden className="mt-[3px] size-[18px] shrink-0 text-ink" />
            <span>
              <strong className="font-bold">{post.doctor ? `BS. ${post.doctor}` : 'Chưa ghi tên bác sĩ'}</strong>
              <Place post={post} onFilterPlace={preview ? null : onFilterPlace} />
            </span>
          </p>
          {post.content && <p className="mt-2 line-clamp-2 max-w-[62ch] text-base text-muted">{post.content}</p>}
          {specialty && <SpecialtyTag className="mt-2.5">{specialty}</SpecialtyTag>}
        </div>
        {post.imageUrl && (
          <img
            src={post.imageUrl}
            alt=""
            loading="lazy"
            className="hidden size-[132px] shrink-0 rotate-[1.2deg] border-2 border-ink object-cover shadow-[var(--shadow-photo)] sm:block"
          />
        )}
      </div>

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
            {' · '}
            <span className="text-muted">{preview ? 'vừa xong' : timeAgo(post.createdAt)}</span>
          </span>
        </Link>

        <div className="relative z-10 ml-auto flex items-center">
          <button
            type="button"
            disabled={preview}
            aria-pressed={liked}
            aria-label={liked ? 'Bỏ thích' : 'Thích'}
            title={liked ? 'Bỏ thích' : 'Thích bài này'}
            onClick={() => onLike?.(post)}
            className={cn('grid size-11 place-items-center transition-colors hover:bg-ink-wash', liked ? 'text-mark' : 'text-ink')}
          >
            <Heart className={cn('size-5', liked && 'fill-current')} />
          </button>
          <button type="button" disabled={preview} aria-label="Mở bình luận" title="Bình luận" onClick={() => onOpen?.(post, 'B')} className="grid size-11 place-items-center text-ink transition-colors hover:bg-ink-wash">
            <MessageCircle className="size-5" />
          </button>
          {isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Tuỳ chọn bài viết" className="grid size-11 place-items-center text-ink hover:bg-ink-wash">
                <MoreVertical className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => onEdit?.(post)}>
                  <Pencil /> Sửa bài
                </DropdownMenuItem>
                <DropdownMenuItem destructive onSelect={() => onDelete?.(post)}>
                  <Trash2 /> Xoá bài
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </footer>
    </motion.article>
  )
}

export default PostBox
