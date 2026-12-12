import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Ban, Check, ExternalLink, Eye, Flag, History } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { EmptyState, RatingMark, VerifiedMark } from '~/components/doc'
import { DiscussionMark } from '~/components/PostBox'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { FieldHint, Label, Textarea } from '~/components/ui/input'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import useInbox from '~/hooks/useInbox'
import { cn } from '~/lib/utils'
import { dateTime, dayMonthYear, timeAgo } from '~/utils/format'
import { emitPostsChanged } from '~/utils/postEvents'
import { AdminTitle } from './AdminLayout'
import { AiStatusBar, AiSuggestion } from './AiPanel'

// Tab ↔ tham số URL (?muc=), để thông báo và link mở thẳng đúng hàng
const TABS = [
  { value: 'pending', param: '', label: 'Chờ duyệt' },
  { value: 'hidden', param: 'tam-an', label: 'Tạm ẩn' },
  { value: 'rejected', param: 'tu-choi', label: 'Đã từ chối' }
]
const tabFromParam = (p) => TABS.find((t) => t.param && t.param === p)?.value || 'pending'

// Cờ nặng tô đặc để quét mắt nhanh; cờ nhẹ chỉ viền
const SEVERE = new Set(['offensive', 'serious_claim', 'contact_info', 'reported', 'ai_risk'])
// Lý do từ chối gợi ý sẵn theo cờ
const SUGGEST = { offensive: 'offensive', contact_info: 'personal_info', link: 'spam', serious_claim: 'unverified_claim', unverified_doctor: 'wrong_doctor', burst: 'spam' }
const suggestReason = (flags = []) => flags.map((f) => SUGGEST[f.code]).find(Boolean) || ''

function FlagChip({ flag: raw }) {
  // Số báo cáo đã có bộ đếm sống bên cạnh, chip "bị báo cáo" chỉ cần nhãn
  const flag = raw.code === 'reported' ? { ...raw, detail: '' } : raw
  const severe = SEVERE.has(flag.code)
  return (
    <span
      title={flag.detail ? `${flag.label}: ${flag.detail}` : flag.label}
      className={cn(
        'inline-flex min-h-7 max-w-full items-center gap-1 border-[1.5px] border-ink px-2 py-0.5 text-sm leading-tight',
        severe ? 'bg-ink font-semibold text-white' : 'bg-white text-ink'
      )}
    >
      <span className="min-w-0 break-words">
        {flag.label}
        {flag.detail && <span className={severe ? 'font-normal text-white/80' : 'text-muted'}>: {flag.detail}</span>}
      </span>
    </span>
  )
}

function DoctorLine({ doctor }) {
  if (!doctor) return null
  const sources = doctor.sources?.length ? doctor.sources : doctor.sourceUrl ? [{ label: 'Nguồn', url: doctor.sourceUrl }] : []
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] text-body">
      <strong className="font-semibold">
        {doctor.title ? `${doctor.title} ` : 'BS. '}
        {doctor.name}
      </strong>
      <VerifiedMark verified={doctor.verification === 'verified'} compact />
      {doctor.workplace && <span className="text-muted">{doctor.workplace}</span>}
      {sources.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm">
          {s.label} <ExternalLink aria-hidden className="size-3.5" />
        </a>
      ))}
      {doctor.verification !== 'verified' && (
        <Link to="/admin/danh-ba" className="text-sm">
          Xác minh trong Danh bạ
        </Link>
      )}
    </p>
  )
}

// Nội dung dài: thu gọn 6 dòng, bấm để đọc hết
function Content({ text }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 420 || text.split('\n').length > 6
  return (
    <div className="mt-3">
      <p className={cn('max-w-[72ch] whitespace-pre-line text-base leading-relaxed', long && !open && 'line-clamp-6')}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 text-sm font-semibold text-ink underline underline-offset-2">
          {open ? 'Thu gọn' : 'Đọc hết bài'}
        </button>
      )}
    </div>
  )
}

function HistoryList({ history }) {
  if (!history?.length) return null
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-ink-faded hover:text-ink">
        <History aria-hidden className="size-4" /> Lịch sử duyệt ({history.length})
      </summary>
      <ol className="mt-1 space-y-1 border-t border-rule pt-2">
        {[...history].reverse().map((h, i) => (
          <li key={i} className="flex flex-wrap gap-x-2 text-muted">
            <span className="tabular" title={dateTime(h.at)}>
              {timeAgo(h.at)}
            </span>
            <span className="font-semibold text-body">{h.label}</span>
            <span>{h.by?.name ? `bởi ${h.by.name}` : 'tự động'}</span>
            {h.reports ? <span>· {h.reports} báo cáo</span> : null}
            {h.edit ? <span>· sau khi người viết sửa</span> : null}
          </li>
        ))}
      </ol>
    </details>
  )
}

function QueueItem({ post, tab, selected, onSelect, onApprove, onReject, onOpen, busy, aiEnabled, aiBusy, onRunAi }) {
  const discussion = post.kind === 'discussion'
  return (
    <li className={cn('min-w-0 border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink', selected && 'shadow-[var(--shadow-lift)]')}>
      {/* Nhãn trên: chọn, các cờ, thời điểm */}
      <div className="mx-1.5 flex flex-wrap items-center gap-2 border-b-[1.5px] border-ink px-3 py-2.5 sm:px-4">
        {tab !== 'rejected' && (
          <label className="-m-1.5 grid size-10 shrink-0 cursor-pointer place-items-center">
            <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} className="size-5 accent-[var(--color-ink)]" />
            <span className="sr-only">Chọn bài “{post.title}”</span>
          </label>
        )}
        {post.flags.length ? post.flags.map((f) => <FlagChip key={f.code} flag={f} />) : <span className="text-sm text-muted">Không có cờ</span>}
        {post.reports > 0 && (
          <span className="inline-flex min-h-7 items-center gap-1 text-sm font-semibold text-ink">
            <Flag aria-hidden className="size-3.5" /> {post.reports} báo cáo đang mở
          </span>
        )}
        <span className="ml-auto text-sm text-muted tabular" title={dateTime(post.createdAt)}>
          gửi {timeAgo(post.createdAt)}
        </span>
      </div>

      <div className="flex flex-col gap-x-6 gap-y-4 px-4 pb-4 pt-3.5 sm:px-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <h3 className="hand min-w-0 flex-1 text-balance text-[1.5rem] leading-[1.08] text-ink">{post.title || 'Chưa có tiêu đề'}</h3>
            {discussion ? <DiscussionMark className="h-8 text-base" /> : <RatingMark value={post.rating} />}
          </div>
          {discussion ? post.tags?.[0] && <p className="mt-1.5 text-[0.9375rem] text-muted">Chủ đề: {post.tags[0]}</p> : <DoctorLine doctor={post.doctor} />}
          <Content text={post.content} />
          {post.imageUrl && (
            <a href={post.imageUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block">
              <img src={post.imageUrl} alt="Ảnh đính kèm của bài" loading="lazy" className="max-h-40 border-2 border-ink object-cover" />
            </a>
          )}
          {tab === 'rejected' && (
            <p className="mt-3 text-[0.9375rem] text-body">
              <strong className="font-semibold">Đã từ chối: {post.reasonLabel || 'không rõ lý do'}.</strong>
              {post.message && <span className="block text-muted">Lời nhắn: “{post.message}”</span>}
            </p>
          )}
          <AiSuggestion ai={post.ai} enabled={aiEnabled} busy={aiBusy} onRun={onRunAi} />
          <HistoryList history={post.history} />
        </div>

        {/* Người viết + thao tác */}
        <aside className="flex shrink-0 flex-col gap-3 border-rule max-lg:border-t max-lg:pt-3 lg:w-[248px] lg:border-l lg:pl-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar src={post.author.avatar} name={post.author.name} />
            <span className="min-w-0 text-sm">
              <Link to={`/profile/${post.author._id}`} className="block truncate font-semibold text-body no-underline hover:underline">
                {post.author.name}
              </Link>
              <span className="block text-muted">
                {post.author.publishedPosts ? `${post.author.publishedPosts} bài đã đăng` : 'Chưa có bài nào được đăng'}
                {post.author.joinedAt && ` · tham gia ${dayMonthYear(post.author.joinedAt)}`}
              </span>
              {post.author.banned && <span className="block font-semibold text-ink">Tài khoản đang bị khoá</span>}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onApprove} disabled={busy} className="flex-1">
              <Check /> {tab === 'hidden' ? 'Hiện lại' : 'Duyệt'}
            </Button>
            {tab !== 'rejected' && (
              <Button variant="outline" onClick={onReject} disabled={busy} className="flex-1">
                <Ban /> Từ chối
              </Button>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={onOpen} className="-ml-3 self-start">
            <Eye /> Xem như người đọc
          </Button>
        </aside>
      </div>
    </li>
  )
}

/* Hộp từ chối: chọn lý do (gửi cho người viết) + lời nhắn tuỳ chọn. Một bài hoặc nhiều bài đã chọn. */
function RejectDialog({ target, reasons, onClose, onDone }) {
  // Điền sẵn theo gợi ý của AI (nếu có), không thì theo cờ của hệ thống luật
  const fromAi = Boolean(target?.ai?.reasonCode)
  const [reason, setReason] = useState(() => target?.ai?.reasonCode || suggestReason(target?.flags))
  const [message, setMessage] = useState(() => target?.ai?.authorMessage || '')
  const [busy, setBusy] = useState(false)
  const many = target?.ids?.length > 1
  const needMessage = reason === 'other' && message.trim().length < 10

  const confirm = async () => {
    setBusy(true)
    try {
      const res = many ? await adminApi.moderateBulk(target.ids, 'reject', reason, message.trim()) : await adminApi.rejectPost(target.ids[0], reason, message.trim())
      toast.success(res.message)
      onDone(target.ids)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="sm" className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6" hideClose>
        <DialogTitle>{many ? `Từ chối ${target.ids.length} bài?` : 'Từ chối bài này?'}</DialogTitle>
        <DialogDescription className="mt-2">
          {many ? 'Các bài' : `“${target?.title}”`} không hiện trên diễn đàn. Người viết nhận thông báo kèm lý do, sửa bài là tự gửi duyệt lại. Báo cáo đang mở về bài được đóng.
        </DialogDescription>
        <fieldset className="mt-4">
          <legend className="hand text-[1.125rem] text-ink">Lý do gửi cho người viết</legend>
          <div className="mt-1.5 grid gap-1">
            {Object.entries(reasons).map(([value, label]) => (
              <label
                key={value}
                className={cn('flex min-h-11 cursor-pointer items-center gap-3 border-[1.5px] px-3', reason === value ? 'border-ink bg-ink-wash' : 'border-rule hover:border-ink')}
              >
                <input type="radio" name="reject-reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="size-4 accent-[var(--color-ink)]" />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4">
          <Label htmlFor="reject-message">Lời nhắn cho người viết</Label>
          <Textarea
            id="reject-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
            placeholder="Ví dụ: bỏ số điện thoại của bác sĩ rồi gửi lại nhé."
            className="mt-1.5 min-h-20"
          />
          <FieldHint>
            {reason === 'other' ? 'Bắt buộc với "Lý do khác" (ít nhất 10 ký tự).' : 'Không bắt buộc. Gợi ý cách sửa giúp người viết gửi lại nhanh hơn.'}
            {fromAi && ' Lý do và lời nhắn đã điền sẵn theo gợi ý của AI, hãy đọc lại trước khi gửi.'}
          </FieldHint>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Quay lại
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={busy || !reason || needMessage}>
            <Ban /> {busy ? 'Đang gửi…' : 'Từ chối bài'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AdminModeration() {
  const inbox = useInbox()
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('muc'))
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [selected, setSelected] = useState(() => new Set())
  const [busy, setBusy] = useState('')
  const [rejecting, setRejecting] = useState(null)
  const [aiBusy, setAiBusy] = useState('')

  const runAi = async (id) => {
    setAiBusy(id)
    try {
      const res = await adminApi.analyzePost(id)
      setData((prev) => prev && { ...prev, posts: prev.posts.map((p) => (p._id === id ? { ...p, ai: res.ai } : p)) })
    } catch (e) {
      toast.error(e.message)
    } finally {
      setAiBusy('')
    }
  }

  // Tải lại khi đổi tab, bấm thử lại, hoặc có bài mới vào hàng chờ (socket moderation:changed)
  useEffect(() => {
    let alive = true
    adminApi
      .moderation(tab)
      .then((res) => {
        if (!alive) return
        setData(res)
        setError('')
        setSelected((prev) => new Set([...prev].filter((id) => res.posts.some((p) => p._id === id))))
      })
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [tab, reload, inbox.moderationVersion])

  const posts = useMemo(() => (data?.status === tab ? data.posts : null), [data, tab])
  const counts = data?.counts || {}

  const setTab = (value) => {
    setSelected(new Set())
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      const param = TABS.find((t) => t.value === value)?.param
      if (param) next.set('muc', param)
      else next.delete('muc')
      return next
    })
  }
  const openPost = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('post', id)
      return next
    })

  // Bỏ các bài vừa xử lý khỏi danh sách ngay, không chờ tải lại
  const drop = (ids) => {
    const gone = new Set(ids)
    setData((prev) => prev && { ...prev, posts: prev.posts.filter((p) => !gone.has(p._id)), counts: { ...prev.counts, [tab]: Math.max(0, (prev.counts[tab] || 0) - ids.length) } })
    setSelected((prev) => new Set([...prev].filter((id) => !gone.has(id))))
    emitPostsChanged()
    inbox.refreshModeration()
  }

  const approve = async (ids) => {
    setBusy(ids.join())
    try {
      const res = ids.length > 1 ? await adminApi.moderateBulk(ids, 'approve') : await adminApi.approvePost(ids[0])
      toast.success(res.message)
      drop(ids)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy('')
    }
  }

  const allSelected = Boolean(posts?.length) && posts.every((p) => selected.has(p._id))
  const toggleAll = (on) => setSelected(on ? new Set(posts.map((p) => p._id)) : new Set())
  const chosen = [...selected]

  const intro =
    data?.mode === 'all'
      ? 'Chế độ duyệt mọi bài đánh giá: bài đánh giá nào cũng chờ ở đây trước khi hiện. Bài thảo luận chỉ bị giữ khi có dấu hiệu rủi ro.'
      : 'Duyệt theo rủi ro: bài sạch đăng ngay, chỉ bài có dấu hiệu cần xem trước mới vào đây. Bài chờ duyệt chưa hiện công khai và chưa tính vào điểm bác sĩ.'

  return (
    <>
      <AdminTitle title="Duyệt bài">
        {intro}
        {data?.reportThreshold ? ` Bài có từ ${data.reportThreshold} báo cáo đang mở tự tạm ẩn.` : ''}
      </AdminTitle>
      <AiStatusBar />

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Tabs value={tab} onValueChange={setTab} className="max-w-full">
          <TabsList className="overflow-x-auto">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
                {data && <span className="tabular"> ({counts[t.value] || 0})</span>}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {tab !== 'rejected' && posts?.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 pr-2 text-[0.9375rem]">
              <input type="checkbox" checked={allSelected} onChange={(e) => toggleAll(e.target.checked)} className="size-5 accent-[var(--color-ink)]" />
              Chọn tất cả
            </label>
            {chosen.length > 0 && (
              <>
                <Button size="sm" onClick={() => approve(chosen)} disabled={Boolean(busy)}>
                  <Check /> {tab === 'hidden' ? 'Hiện lại' : 'Duyệt'} {chosen.length} bài
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRejecting({ ids: chosen, flags: [] })} disabled={Boolean(busy)}>
                  <Ban /> Từ chối {chosen.length} bài
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {error ? (
        <EmptyState
          title="Chưa tải được hàng chờ"
          action={
            <Button variant="outline" onClick={() => setReload((n) => n + 1)}>
              Thử lại
            </Button>
          }
        >
          {error}
        </EmptyState>
      ) : !posts ? (
        <div className="grid gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState title={tab === 'pending' ? 'Không còn bài nào chờ duyệt' : tab === 'hidden' ? 'Không có bài nào bị tạm ẩn' : 'Chưa từ chối bài nào'}>
          {tab === 'pending'
            ? 'Bài mới có dấu hiệu cần xem trước sẽ hiện ở đây, kèm thông báo trên chuông.'
            : tab === 'hidden'
              ? 'Bài bị nhiều người báo cáo tự tạm ẩn và chờ ở đây.'
              : 'Bài bị từ chối nằm ở đây cho tới khi người viết sửa và gửi lại.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-5">
          {posts.map((p) => (
            <QueueItem
              key={p._id}
              post={p}
              tab={tab}
              busy={Boolean(busy)}
              selected={selected.has(p._id)}
              onSelect={(on) =>
                setSelected((prev) => {
                  const next = new Set(prev)
                  if (on) next.add(p._id)
                  else next.delete(p._id)
                  return next
                })
              }
              onApprove={() => approve([p._id])}
              onReject={() => setRejecting({ ids: [p._id], title: p.title, flags: p.flags, ai: p.ai?.status === 'done' ? p.ai : null })}
              onOpen={() => openPost(p._id)}
              aiEnabled={Boolean(data?.aiEnabled)}
              aiBusy={aiBusy === p._id}
              onRunAi={() => runAi(p._id)}
            />
          ))}
        </ul>
      )}

      {rejecting && (
        <RejectDialog
          key={rejecting.ids.join()}
          target={rejecting}
          reasons={data?.reasons || {}}
          onClose={() => setRejecting(null)}
          onDone={(ids) => {
            setRejecting(null)
            drop(ids)
          }}
        />
      )}
    </>
  )
}

export default AdminModeration
