import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Eye, Flag, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { EmptyState, RatingMark } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { FieldHint, Label, Textarea } from '~/components/ui/input'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { dayMonthYear, timeAgo } from '~/utils/format'
import { REPORT_REASON_LABEL } from '~/utils/constants'
import { emitPostsChanged } from '~/utils/postEvents'
import { AdminTitle } from './AdminLayout'

const normalize = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

// Bài chưa công khai: nhãn dẫn sang đúng hàng ở trang Duyệt bài
const STATUS_LABEL = { pending: 'Chờ duyệt', hidden: 'Tạm ẩn', rejected: 'Đã từ chối' }
const STATUS_PARAM = { pending: '', hidden: '?muc=tam-an', rejected: '?muc=tu-choi' }

// Ô tìm dùng chung cho các trang quản trị
 
export function AdminSearch({ value, onChange, placeholder }) {
  return (
    <label className="flex h-11 w-full max-w-md items-center gap-2 border-[1.5px] border-ink bg-white px-3 focus-within:border-2 focus-within:shadow-[inset_0_0_0_1px_var(--color-ink)]">
      <Search aria-hidden className="size-5 shrink-0 text-ink" />
      <span className="sr-only">{placeholder}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
    </label>
  )
}

/* Hộp gỡ bài: lý do (tuỳ chọn) gửi kèm thông báo cho người viết */
function RemoveDialog({ post, onClose, onRemoved }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await adminApi.removePost(post._id, reason.trim())
      toast.success('Đã gỡ bài viết và báo cho người viết.')
      onRemoved(post._id)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(post)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="sm" className="p-6" hideClose>
        <DialogTitle>Gỡ bài viết này?</DialogTitle>
        <DialogDescription className="mt-2">
          “{post?.title}” của {post?.author?.name || 'người dùng'} sẽ bị xoá vĩnh viễn, kèm toàn bộ bình luận. Báo cáo về bài này được đánh dấu đã xong.
        </DialogDescription>
        <div className="mt-4">
          <Label htmlFor="remove-reason">Lý do gửi cho người viết</Label>
          <Textarea id="remove-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Ví dụ: nội dung xúc phạm, thông tin sai về bác sĩ…" className="mt-1.5 min-h-20" />
          <FieldHint>Không bắt buộc. Người viết nhận thông báo kèm lý do này.</FieldHint>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Giữ lại
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={busy}>
            <Trash2 /> {busy ? 'Đang gỡ…' : 'Gỡ bài viết'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* Hộp xem báo cáo của một bài: ai báo, lý do gì, lúc nào; giữ bài (đóng báo cáo) hoặc chuyển sang gỡ bài */
function ReportsDialog({ post, onClose, onDismissed, onRemove }) {
  const [reports, setReports] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!post) return
    let alive = true
    setReports(null)
    setError('')
    adminApi
      .postReports(post._id)
      .then((res) => alive && setReports(res.reports || []))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [post])

  const open = reports?.filter((r) => r.status === 'open') || []
  const done = reports?.filter((r) => r.status !== 'open') || []

  const dismiss = async () => {
    setBusy(true)
    try {
      await adminApi.dismissReports(post._id)
      toast.success('Đã giữ bài và báo kết quả cho người báo cáo.')
      onDismissed(post._id)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const row = (r) => (
    <li key={r._id} className="border-b border-rule py-2.5 last:border-b-0">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold">{REPORT_REASON_LABEL[r.reason] || 'Lý do khác'}</span>
        <span className="text-sm text-muted">
          {r.reporter?.name || 'Người dùng'} · {timeAgo(r.createdAt)}
          {r.status !== 'open' && ` · ${r.resolution === 'removed' ? 'đã gỡ bài' : r.resolution === 'dismissed' ? 'đã giữ bài' : 'đã xử lý'}`}
        </span>
      </p>
      {r.detail && <p className="mt-0.5 whitespace-pre-line text-[0.9375rem] text-body">{r.detail}</p>}
    </li>
  )

  return (
    <Dialog open={Boolean(post)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="md" className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle>Báo cáo về bài viết</DialogTitle>
        <DialogDescription className="mt-1.5 line-clamp-2">
          “{post?.title}” của {post?.author?.name || 'người dùng'}
        </DialogDescription>

        {error && <p className="mt-4 text-mark">{error}</p>}
        {!reports && !error && (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        )}
        {reports && (
          <>
            <h3 className="hand mt-5 text-[1.125rem] text-ink">Đang chờ xử lý ({open.length})</h3>
            {open.length ? <ul>{open.map(row)}</ul> : <p className="mt-1 text-muted">Không còn báo cáo nào đang mở.</p>}
            {done.length > 0 && (
              <>
                <h3 className="hand mt-5 text-[1.125rem] text-ink-faded">Đã xử lý ({done.length})</h3>
                <ul className="text-muted">{done.map(row)}</ul>
              </>
            )}
          </>
        )}

        <p className="mt-5 text-sm text-muted">Giữ bài: đóng các báo cáo đang mở và báo cho người báo cáo rằng bài được giữ lại. Gỡ bài: người viết nhận lý do, người báo cáo nhận kết quả.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy} className="mr-auto">
            Đóng
          </Button>
          <Button variant="outline" onClick={dismiss} disabled={busy || !open.length}>
            <Check /> {busy ? 'Đang lưu…' : 'Giữ bài'}
          </Button>
          <Button variant="destructive" onClick={() => onRemove(post)} disabled={busy}>
            <Trash2 /> Gỡ bài
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AdminPosts() {
  const [params, setParams] = useSearchParams()
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  // Thông báo "có báo cáo mới" mở thẳng tab Bị báo cáo (?loc=bao-cao)
  const [filter, setFilter] = useState(() => (params.get('loc') === 'bao-cao' ? 'reported' : 'all'))
  const [removing, setRemoving] = useState(null)
  const [viewingReports, setViewingReports] = useState(null)

  useEffect(() => {
    let alive = true
    adminApi
      .posts()
      .then((res) => alive && (setPosts(res.posts || []), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [reload])

  const reported = posts?.filter((p) => p.reports > 0).length || 0
  const visible = useMemo(() => {
    if (!posts) return []
    const q = normalize(query.trim())
    return posts.filter((p) => {
      if (filter === 'reported' && !p.reports) return false
      if (!q) return true
      return normalize([p.title, p.doctor, p.workplace, p.city, p.author?.name, p.author?.email].join(' ')).includes(q)
    })
  }, [posts, query, filter])

  const openPost = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('post', id)
      return next
    })

  return (
    <>
      <AdminTitle title="Quản lý bài viết">
        {posts ? `${posts.length} bài viết${reported ? `\u00a0· ${reported} bài đang bị báo cáo` : ''}` : 'Đang tải bài viết…'}
      </AdminTitle>

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <AdminSearch value={query} onChange={setQuery} placeholder="Tìm theo tiêu đề, bác sĩ, bệnh viện, người viết…" />
        <Tabs value={filter} onValueChange={setFilter} className="max-w-full">
          <TabsList className="overflow-x-auto">
            <TabsTrigger value="all">Tất cả{posts && <span className="tabular"> ({posts.length})</span>}</TabsTrigger>
            <TabsTrigger value="reported">Bị báo cáo{posts && <span className="tabular"> ({reported})</span>}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {error ? (
        <EmptyState title="Chưa tải được bài viết" action={<Button variant="outline" onClick={() => setReload((n) => n + 1)}>Thử lại</Button>}>
          {error}
        </EmptyState>
      ) : !posts ? (
        <div className="grid gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState title={filter === 'reported' ? 'Không có bài nào bị báo cáo' : 'Không tìm thấy bài viết'}>
          {query ? 'Thử từ khoá khác.' : filter === 'reported' ? 'Khi người dùng báo cáo một bài, bài đó hiện ở đây.' : 'Chưa có bài viết nào.'}
        </EmptyState>
      ) : (
        <div className="border-2 border-ink bg-white">
          {/* Đầu bảng: chỉ trên màn rộng */}
          <div className="hand hidden grid-cols-[minmax(0,1fr)_200px_96px_110px_160px] gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid">
            <span>Bài viết</span>
            <span>Người viết</span>
            <span>Điểm</span>
            <span>Ngày đăng</span>
            <span className="text-right">Thao tác</span>
          </div>
          <ul>
            {visible.map((p) => (
              <li key={p._id} className="grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_200px_96px_110px_160px] lg:items-center">
                <div className="min-w-0">
                  <button type="button" onClick={() => openPost(p._id)} className="block max-w-full truncate text-left font-semibold text-ink hover:underline">
                    {p.title || '(Không có tiêu đề)'}
                  </button>
                  <p className="truncate text-sm text-muted">
                    {p.kind === 'discussion' ? (
                      <>Thảo luận{p.tags?.[0] && `\u00a0· ${p.tags[0]}`}</>
                    ) : (
                      <>
                        BS. {p.doctor || 'chưa ghi tên'}
                        {[p.workplace, p.city].filter(Boolean).map((x) => `\u00a0· ${x}`)}
                      </>
                    )}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted tabular">
                    {STATUS_LABEL[p.status] && (
                      <Link to={`/admin/duyet-bai${STATUS_PARAM[p.status]}`} className="inline-flex min-h-7 items-center border-[1.5px] border-ink px-1.5 font-semibold text-ink no-underline hover:bg-ink-wash">
                        {STATUS_LABEL[p.status]}
                      </Link>
                    )}
                    <span>{p.likesCount} thích</span>
                    <span>{p.commentsCount} bình luận</span>
                    {p.reports > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewingReports(p)}
                        className="inline-flex min-h-7 items-center gap-1 border-[1.5px] border-mark px-1.5 font-semibold text-mark hover:bg-mark-wash"
                      >
                        <Flag aria-hidden className="size-3.5" /> {p.reports} báo cáo · xem lý do
                      </button>
                    )}
                  </p>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar src={p.author?.avatar} name={p.author?.name} className="size-7" />
                  <span className="min-w-0">
                    <Link to={`/profile/${p.author?._id}`} className="block truncate text-sm font-semibold text-body no-underline hover:underline">
                      {p.author?.name || 'Người dùng'}
                    </Link>
                    <span className="block truncate text-sm text-muted">{p.author?.email}</span>
                  </span>
                </div>
                <div className="max-lg:hidden">
                  {p.kind === 'discussion' ? <span className="text-sm text-muted">Không chấm</span> : <RatingMark value={p.rating} showStars={false} />}
                </div>
                <span className="text-sm text-muted tabular max-lg:hidden">{dayMonthYear(p.createdAt)}</span>
                <div className="-ml-3 flex gap-1 lg:ml-0 lg:justify-end">
                  <Button variant="ghost" size="sm" onClick={() => openPost(p._id)}>
                    <Eye /> Xem
                  </Button>
                  <Button variant="ghost" size="sm" className="text-mark hover:bg-mark-wash" onClick={() => setRemoving(p)}>
                    <Trash2 /> Gỡ
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ReportsDialog
        post={viewingReports}
        onClose={() => setViewingReports(null)}
        onDismissed={(id) => {
          setViewingReports(null)
          setPosts((prev) => prev.map((p) => (p._id === id ? { ...p, reports: 0 } : p)))
        }}
        onRemove={(post) => {
          setViewingReports(null)
          setRemoving(post)
        }}
      />
      <RemoveDialog
        key={removing?._id}
        post={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(id) => {
          setRemoving(null)
          setPosts((prev) => prev.filter((p) => p._id !== id))
          emitPostsChanged()
        }}
      />
    </>
  )
}

export default AdminPosts
