import { Fragment, useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Bookmark, Flag, Heart, MessageCircle, Reply, Stethoscope, X } from 'lucide-react'
import { toast } from 'sonner'
import { postApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import PostFormDialog from '~/components/PostFormDialog'
import ReportDialog from '~/components/ReportDialog'
import CommentComposer from '~/components/CommentComposer'
import { BrandStripe, ConfirmDialog, DoctorAccountTag, EmptyState, RatingMark, TrackRow, VerifiedMark, trackNo } from '~/components/doc'
import DoctorDialog from '~/components/DoctorDialog'
import { Button } from '~/components/ui/button'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { Dialog, DialogContent } from '~/components/ui/dialog'
import { emitPostChange, emitPostsChanged, onPostChange } from '~/utils/postEvents'
import { dateTime, sameId, timeAgo } from '~/utils/format'
import { isDiscussion, isPublicPost } from '~/utils/constants'
import { ModerationNote } from '~/components/ModerationNote'
import { DiscussionMark } from '~/components/PostBox'
import { cn, doctorPhotoClass } from '~/lib/utils'

function Field({ label, children }) {
  return (
    <div className="flex items-baseline gap-4 border-b border-rule py-1.5">
      <dt className="hand w-[112px] shrink-0 text-base text-ink-faded">{label}</dt>
      <dd className="min-w-0 flex-1 font-medium">{children}</dd>
    </div>
  )
}

// Người viết / người bình luận. Tài khoản bác sĩ có nhãn "Bác sĩ"; chính bác sĩ được đánh giá trong bài thì ghi rõ
function Person({ person, size = 'size-8', reviewedDoctorId }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <Link to={`/profile/${person?._id}`} className="inline-flex min-h-9 items-center gap-2 text-body no-underline [&:hover_span]:underline">
        <Avatar src={person?.avatar} name={person?.name} className={size} />
        <span className="text-[0.9375rem] font-semibold">{person?.name || 'Người dùng'}</span>
      </Link>
      {person?.doctorId && <DoctorAccountTag self={Boolean(reviewedDoctorId) && String(person.doctorId) === String(reviewedDoctorId)} />}
    </span>
  )
}

// Bình luận của tài khoản bác sĩ được đưa lên đầu: bác sĩ được đánh giá trong bài trước, rồi bác sĩ khác,
// rồi các bình luận có bác sĩ trả lời bên dưới. Trong mỗi nhóm giữ nguyên thứ tự cũ.
const isDoctorPerson = (person) => Boolean(person?.doctorId)
function doctorRank(comment, reviewedDoctorId) {
  if (isDoctorPerson(comment.user)) return reviewedDoctorId && String(comment.user.doctorId) === String(reviewedDoctorId) ? 3 : 2
  return (comment.replies || []).some((r) => isDoctorPerson(r.user)) ? 1 : 0
}

function Attachment({ src, onZoom }) {
  return (
    <button type="button" onClick={() => onZoom(src)} className="mt-2 block cursor-zoom-in" aria-label="Phóng to ảnh đính kèm">
      <img src={src} alt="Ảnh đính kèm" className="max-h-44 max-w-56 border-[1.5px] border-ink object-cover" />
    </button>
  )
}

// Hộp chi tiết bài, mở bằng ?post=<id>&side=B trên bất kỳ trang nào.
// Hai tab: lời kể và bình luận; đổi tab thì nội dung lật quanh trục dọc, khung không nhảy.
function PostDetail() {
  const [params, setParams] = useSearchParams()
  const postId = params.get('post')
  const side = params.get('side') === 'B' ? 'B' : 'A'
  const focusId = params.get('binhluan') // bình luận / trả lời cần làm nổi bật (mở từ "BS. … đã phản hồi")
  const { user, askLogin, savedIds, toggleSave } = useAuth()

  const [post, setPost] = useState(null)
  const [status, setStatus] = useState('loading')
  const [replyTo, setReplyTo] = useState(null)
  const [zoom, setZoom] = useState(null)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [doctorOpen, setDoctorOpen] = useState(null)
  const [spotlight, setSpotlight] = useState(null)

  // Mở từ "BS. … đã phản hồi": chờ tab Bình luận lật xong rồi cuộn tới phản hồi đó và làm nó sáng lên
  const loadedId = post?._id
  useEffect(() => {
    if (!focusId || side !== 'B' || !loadedId) return
    const timer = setTimeout(() => {
      const el = document.querySelector(`[data-comment-id="${CSS.escape(focusId)}"]`)
      if (!el) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      setSpotlight(focusId)
    }, 340)
    return () => clearTimeout(timer)
  }, [focusId, side, loadedId])

  const close = useCallback(() => {
    const next = new URLSearchParams(params)
    next.delete('post')
    next.delete('side')
    next.delete('binhluan')
    setParams(next)
  }, [params, setParams])

  const setSide = (value) => {
    const next = new URLSearchParams(params)
    if (value === 'B') next.set('side', 'B')
    else next.delete('side')
    next.delete('binhluan')
    setParams(next, { replace: true })
  }

  const reload = useCallback(async () => {
    if (!postId) return
    try {
      const data = await postApi.get(postId)
      setPost(data)
      setStatus('ready')
      return data
    } catch (error) {
      setStatus(error.message)
    }
  }, [postId])

  useEffect(() => {
    if (!postId) return
    setStatus('loading')
    setPost(null)
    setReplyTo(null)
    reload()
  }, [postId, reload])

  useEffect(() => onPostChange((changed) => sameId(changed?._id, postId) && setPost((prev) => (prev ? { ...prev, ...changed } : prev))), [postId])

  if (!postId) return null

  const likes = post?.likes || []
  const liked = user ? likes.some((id) => sameId(id, user._id)) : false
  const comments = post?.comments || []
  const ordered = comments.map((comment, i) => ({ comment, i, rank: doctorRank(comment, post?.doctorId) })).sort((a, b) => b.rank - a.rank || a.i - b.i)
  const pinnedCount = ordered.filter((c) => c.rank > 0).length
  const isOwner = sameId(post?.author?._id, user?._id)
  // Bài chờ duyệt / bị từ chối / tạm ẩn: chỉ tác giả và quản trị viên mở được, chưa thích / bình luận / lưu / báo cáo
  const locked = Boolean(post) && !isPublicPost(post)
  const discussion = isDiscussion(post)
  const saved = post ? savedIds.has(String(post._id)) : false

  const toggleLike = async () => {
    if (!user) return askLogin('Đăng nhập để thích bài viết. Lượt thích giúp bài hữu ích được nhiều người thấy hơn.')
    const optimistic = liked ? likes.filter((id) => !sameId(id, user._id)) : [...likes, user._id]
    emitPostChange({ _id: post._id, likes: optimistic })
    try {
      await postApi.like(post._id)
    } catch (error) {
      emitPostChange({ _id: post._id, likes })
      toast.error(error.message)
    }
  }

  const afterComment = async () => {
    const fresh = await reload()
    if (fresh) emitPostChange({ _id: fresh._id, comments: fresh.comments })
  }
  const addComment = async (body) => {
    await postApi.comment(post._id, body)
    await afterComment()
  }
  const addReply = async (commentId, body) => {
    await postApi.reply(post._id, commentId, body)
    setReplyTo(null)
    await afterComment()
  }

  const confirmDelete = async () => {
    setBusy(true)
    try {
      await postApi.remove(post._id)
      toast.success('Đã xoá bài viết.')
      setDeleting(false)
      close()
      emitPostsChanged()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  const sideA = post && (
    <div>
      <h2 className="hand text-balance text-[1.875rem] leading-[1.04] text-ink sm:text-[2.375rem]">{post.title}</h2>
      <div aria-hidden className="mb-4 mt-2.5 h-[3px] max-w-[360px] bg-ink" />
      {locked && <ModerationNote post={post} className="mb-5" />}
      {discussion ? (
        <dl className="mb-5">
          <Field label="Loại bài">
            <DiscussionMark className="h-8 text-base" />
          </Field>
          {post.tags?.[0] && <Field label="Chủ đề">{post.tags[0]}</Field>}
        </dl>
      ) : (
        <dl className="mb-5">
          <Field label="Bác sĩ">
            {post.doctor ? (
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                {post.doctorPhotoUrl && (
                  <Avatar src={post.doctorPhotoUrl} name={post.doctor} className={cn('size-14', doctorPhotoClass({ ownPhoto: post.doctorPhotoOwn }))} />
                )}
                {post.doctorId ? (
                  <button
                    type="button"
                    onClick={() => setDoctorOpen({ _id: String(post.doctorId), doctor: post.doctor, workplace: post.workplace, city: post.city })}
                    className="text-left font-semibold text-ink underline decoration-[1.5px] underline-offset-[3px] hover:decoration-2"
                  >
                    BS. {post.doctor}
                    <span className="sr-only"> (xem hồ sơ bác sĩ)</span>
                  </button>
                ) : (
                  <span>BS. {post.doctor}</span>
                )}
                {post.doctorId && <VerifiedMark verified={Boolean(post.doctorVerified)} />}
              </span>
            ) : (
              <span className="font-normal text-muted">Chưa ghi</span>
            )}
          </Field>
          <Field label="Nơi khám">{[post.workplace, post.city].filter(Boolean).join(' · ') || <span className="font-normal text-muted">Chưa ghi</span>}</Field>
          {post.tags?.[0] && <Field label="Chuyên khoa">{post.tags[0]}</Field>}
          <Field label="Đánh giá">
            <RatingMark value={post.rating} />
          </Field>
        </dl>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-x-2">
        <Person person={post.author} />
        <span className="text-sm text-muted" title={dateTime(post.createdAt)}>
          {discussion ? 'đăng' : 'kể'} {timeAgo(post.createdAt)}
        </span>
      </div>
      <p className="max-w-[64ch] whitespace-pre-line text-[1.0625rem] leading-[1.7]">{post.content}</p>
      {post.imageUrl && (
        <button type="button" onClick={() => setZoom(post.imageUrl)} className="mt-5 block cursor-zoom-in" aria-label="Phóng to ảnh minh hoạ">
          <img src={post.imageUrl} alt="Ảnh minh hoạ của bài viết" className="max-h-[380px] w-full max-w-[560px] border-2 border-ink object-cover" />
        </button>
      )}
      <p className="mt-5 max-w-[64ch] text-sm text-muted">
        {discussion ? 'Đây là chia sẻ cá nhân trong cộng đồng, không thay cho lời khuyên của bác sĩ.' : 'Đây là trải nghiệm cá nhân của người bệnh, không thay cho lời khuyên của bác sĩ.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-rule pt-4">
        <Button variant={liked ? 'destructive' : 'outline'} onClick={toggleLike} aria-pressed={liked} disabled={locked}>
          <Heart className={liked ? 'fill-current' : ''} />
          {liked ? 'Đã thích' : 'Thích'} · <span className="tabular">{likes.length}</span>
        </Button>
        <Button variant="outline" onClick={() => setSide('B')}>
          <MessageCircle /> Xem <span className="tabular">{comments.length}</span> bình luận
        </Button>
        <Button variant="outline" onClick={() => toggleSave(post)} aria-pressed={saved} disabled={locked}>
          <Bookmark className={saved ? 'fill-current' : ''} />
          {saved ? 'Đã lưu' : 'Lưu bài'}
        </Button>
        {/* Chỉ báo cáo được bài của người khác; khách được mời đăng nhập trước */}
        {!isOwner && !user?.isAdmin && !locked && (
          <Button
            variant="ghost"
            className="sm:ml-auto"
            onClick={() => (user ? setReporting(true) : askLogin('Đăng nhập để báo cáo bài viết sai hoặc vi phạm. Người viết không biết ai đã báo cáo.'))}
          >
            <Flag /> Báo cáo
          </Button>
        )}
        {isOwner && (
          <div className="flex gap-1 sm:ml-auto">
            <Button variant="ghost" onClick={() => setEditing(true)}>
              Sửa
            </Button>
            <Button variant="ghost" className="text-mark" onClick={() => setDeleting(true)}>
              Xoá
            </Button>
          </div>
        )}
      </div>
    </div>
  )

  const sideB = post && (
    <div>
      {locked ? (
        <p className="mb-6 border-[1.5px] border-ink bg-ink-wash px-4 py-3 text-[0.9375rem] text-body">Bình luận mở khi bài được duyệt và hiện trên diễn đàn.</p>
      ) : user ? (
        <div className="mb-6">
          <CommentComposer placeholder="Viết bình luận của bạn…" submitLabel="Gửi bình luận" onSubmit={addComment} />
        </div>
      ) : (
        <EmptyState
          title="Đăng nhập để bình luận"
          className="mb-6 py-5"
          action={<Button onClick={() => askLogin('Đăng nhập để bình luận và trả lời người khác.')}>Đăng nhập với Google</Button>}
        >
          Bạn vẫn đọc được mọi bình luận bên dưới.
        </EmptyState>
      )}
      {comments.length === 0 ? (
        <p className="text-muted">
          {discussion ? 'Chưa có bình luận. Hãy là người đầu tiên trả lời thảo luận này.' : 'Chưa có bình luận. Nếu bạn từng khám với bác sĩ này, hãy kể thêm.'}
        </p>
      ) : (
        <ol>
          {ordered.map(({ comment, rank }, index) => (
            <Fragment key={comment._id}>
            {pinnedCount > 0 && (index === 0 || index === pinnedCount) && (
              <li className={cn('hand flex items-center gap-1.5 text-[1.0625rem] text-ink', index === 0 ? 'pb-1' : 'pb-1 pt-4')}>
                {index === 0 ? (
                  <>
                    <Stethoscope aria-hidden className="size-4" /> Bác sĩ phản hồi
                  </>
                ) : (
                  'Bình luận khác'
                )}
              </li>
            )}
            <TrackRow no={trackNo(index)}>
              {/* Bình luận của bác sĩ: khung mực + nền nhạt để nổi bật */}
              <span
                data-comment-id={comment._id}
                className={cn('block scroll-mt-24', rank >= 2 && '-mx-1 border-[1.5px] border-ink bg-ink-wash px-3 py-2', spotlight === String(comment._id) && 'anim-spotlight')}
              >
                <span className="flex flex-wrap items-center gap-x-2">
                  <Person person={comment.user} size="size-7" reviewedDoctorId={post.doctorId} />
                  <span className="text-sm text-muted">{timeAgo(comment.createdAt)}</span>
                </span>
                {comment.content && <span className={cn('mt-1 block whitespace-pre-line', rank >= 2 && 'text-[1.0625rem]')}>{comment.content}</span>}
                {comment.imageUrl && <Attachment src={comment.imageUrl} onZoom={setZoom} />}
              </span>
              {comment.replies?.length > 0 && (
                <span className="ml-1 mt-2 grid gap-2.5 border-l border-rule-strong pl-3.5">
                  {comment.replies.map((reply) => (
                    <span
                      key={reply._id}
                      data-comment-id={reply._id}
                      className={cn('block', isDoctorPerson(reply.user) && '-ml-1 border-[1.5px] border-ink bg-ink-wash px-2.5 py-1.5', spotlight === String(reply._id) && 'anim-spotlight')}
                    >
                      <span className="flex flex-wrap items-center gap-x-2">
                        <Person person={reply.user} size="size-6" reviewedDoctorId={post.doctorId} />
                        <span className="text-sm text-muted">{timeAgo(reply.createdAt)}</span>
                      </span>
                      {reply.content && <span className="mt-0.5 block whitespace-pre-line">{reply.content}</span>}
                      {reply.imageUrl && <Attachment src={reply.imageUrl} onZoom={setZoom} />}
                    </span>
                  ))}
                </span>
              )}
              {user &&
                !locked &&
                (replyTo === comment._id ? (
                  <span className="mt-3 block">
                    <CommentComposer
                      compact
                      autoFocus
                      placeholder={`Trả lời ${comment.user?.name || ''}…`}
                      submitLabel="Gửi trả lời"
                      onSubmit={(body) => addReply(comment._id, body)}
                      onCancel={() => setReplyTo(null)}
                    />
                  </span>
                ) : (
                  <Button variant="ghost" size="sm" className="-ml-3 mt-1" onClick={() => setReplyTo(comment._id)}>
                    <Reply /> Trả lời
                  </Button>
                ))}
            </TrackRow>
            </Fragment>
          ))}
        </ol>
      )}
    </div>
  )

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && close()}>
        <DialogContent
          size="lg"
          sheetOnMobile
          hideClose
          className="h-[min(860px,calc(100dvh-64px))] overflow-hidden p-0"
          aria-describedby={undefined}
          // Focus vào chính hộp thoại khi mở (trình đọc màn hình vẫn vào trong), không vẽ vòng focus lên tab đầu
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            event.currentTarget?.focus?.()
          }}
        >
          <div className="flex h-full min-h-0">
            {/* Gáy băng của bài: tên bác sĩ viết dọc */}
            <div aria-hidden className="my-1.5 ml-1.5 hidden w-[72px] shrink-0 flex-col items-center border-r-2 border-ink py-4 md:flex">
              <BrandStripe className="w-10" />
              <div className="flex flex-1 items-center overflow-hidden py-4">
                <span className="hand max-h-[420px] overflow-hidden text-ellipsis whitespace-nowrap text-[1.75rem] text-ink [writing-mode:vertical-rl]">
                  {discussion ? 'Thảo luận' : post?.doctor ? `BS. ${post.doctor}` : 'Doc-Forum'}
                </span>
              </div>
            </div>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="flex items-end gap-1 px-4 pt-4 sm:px-6">
                <DialogPrimitive.Title className="sr-only">{post?.title || 'Chi tiết bài viết'}</DialogPrimitive.Title>
                <Tabs value={side} onValueChange={setSide} className="flex-1">
                  <TabsList>
                    <TabsTrigger value="A">{discussion ? 'Bài chia sẻ' : 'Trải nghiệm'}</TabsTrigger>
                    <TabsTrigger value="B">
                      Bình luận <span className="tabular">({comments.length})</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <DialogPrimitive.Close aria-label="Đóng" className="mb-0.5 grid size-11 place-items-center text-ink hover:bg-ink-wash">
                  <X className="size-5" />
                </DialogPrimitive.Close>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                {status === 'loading' && (
                  <div className="space-y-3">
                    <Skeleton className="h-12 w-4/5" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="mt-4 h-32 w-full" />
                  </div>
                )}
                {status !== 'loading' && status !== 'ready' && (
                  <EmptyState title="Không mở được bài viết" action={<Button variant="outline" onClick={close}>Quay lại</Button>}>
                    {status}
                  </EmptyState>
                )}
                {status === 'ready' && (
                  <div key={side} className="anim-flip">
                    {side === 'A' ? sideA : sideB}
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(zoom)} onOpenChange={(open) => !open && setZoom(null)}>
        <DialogContent size="lg" className="p-2" aria-describedby={undefined}>
          <DialogPrimitive.Title className="sr-only">Ảnh phóng to</DialogPrimitive.Title>
          {zoom && <img src={zoom} alt="Ảnh phóng to" className="max-h-[85dvh] w-full object-contain" />}
        </DialogContent>
      </Dialog>

      {isOwner && (
        <>
          <PostFormDialog open={editing} post={post} onClose={() => setEditing(false)} />
          <ConfirmDialog open={deleting} title="Xoá bài viết?" confirmLabel="Xoá bài" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(false)}>
            Bài “{post?.title}” cùng toàn bộ bình luận sẽ bị xoá và không khôi phục được.
          </ConfirmDialog>
        </>
      )}
      {!isOwner && <ReportDialog post={reporting ? post : null} onClose={() => setReporting(false)} />}
      <DoctorDialog
        doctor={doctorOpen}
        onClose={() => setDoctorOpen(null)}
        onOpenPost={(id) => {
          const next = new URLSearchParams(params)
          next.set('post', id)
          next.delete('side')
          setParams(next)
        }}
      />
    </>
  )
}

export default PostDetail
