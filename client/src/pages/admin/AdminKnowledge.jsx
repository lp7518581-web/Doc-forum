import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpenText, DatabaseZap, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { EmptyState, JCard, TrackHead, TrackRow, trackNo } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/misc'
import { cn } from '~/lib/utils'
import { timeAgo } from '~/utils/format'
import { AdminTitle } from './AdminLayout'

const num = (n) => Number(n || 0).toLocaleString('vi-VN')

/* Một dòng trong bảng "Trong kho": tên + mô tả, số đoạn căn phải, ghi chú cảnh báo nếu lệch */
function StoreRow({ index, title, detail, value, warn }) {
  return (
    <TrackRow no={trackNo(index)} value={<span className="hand text-[1.1875rem]">{value}</span>}>
      <span className="block font-semibold text-ink">{title}</span>
      <span className="block text-[0.9375rem] text-body">{detail}</span>
      {warn && <span className="mt-0.5 block text-sm text-mark">{warn}</span>}
    </TrackRow>
  )
}

function Fact({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-2 last:border-b-0">
      <dt className="text-[0.9375rem] text-muted">{label}</dt>
      <dd className="m-0 text-right text-[0.9375rem] text-body">{children}</dd>
    </div>
  )
}

/**
 * Quản trị → Kho tri thức: những gì trợ lý (/tro-ly) dùng để trả lời.
 * Bài viết tự vào kho khi đổi và được đối chiếu định kỳ; nút ở đây để cập nhật ngay.
 * Việc cập nhật chạy nền ở máy chủ, trang hỏi lại trạng thái mỗi 3 giây khi đang chạy.
 */
export default function AdminKnowledge() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [, setParams] = useSearchParams()
  const wasRunning = useRef(false)

  const load = useCallback(() => {
    return adminApi
      .knowledge()
      .then((res) => {
        setData(res)
        setError('')
        const running = Boolean(res.job?.running)
        if (wasRunning.current && !running && res.job?.last) {
          const last = res.job.last
          if (last.status === 'failed') toast.error(`Cập nhật kho lỗi: ${last.error}`)
          else toast.success(last.message)
        }
        wasRunning.current = running
      })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const polling = Boolean(data?.job?.running) || data?.sync?.pending > 0
  useEffect(() => {
    if (!polling) return
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [polling, load])

  const start = async (scope) => {
    setBusy(true)
    try {
      const res = await adminApi.syncKnowledge(scope)
      toast.success(res.message)
      wasRunning.current = true
      await load()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const openPost = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('post', id)
      next.delete('side')
      return next
    })

  const running = data?.job?.running
  const disabled = !data?.enabled
  const title = (
    <AdminTitle
      title="Kho tri thức"
      action={
        data?.enabled && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => start('posts')} disabled={busy || Boolean(running) || !data.postsIndexed}>
              <RefreshCw className={cn(running?.scope === 'posts' && 'animate-spin')} /> Đồng bộ bài viết
            </Button>
            <Button variant="outline" onClick={() => start('all')} disabled={busy || Boolean(running)}>
              <DatabaseZap /> Nạp lại toàn bộ
            </Button>
          </div>
        )
      }
    >
      Trang <strong className="font-semibold text-body">Trợ lý</strong> chỉ trả lời bằng những gì có ở đây. Bài viết tự vào kho vài giây sau khi được đăng, sửa, duyệt, ẩn hay xoá
      {data?.syncMinutes > 0 ? `, và được đối chiếu lại mỗi ${data.syncMinutes} phút` : ''}. Chỉ cần bấm khi bạn vừa sửa hướng dẫn, quy tắc, hoặc thấy số bài bị lệch.
    </AdminTitle>
  )

  if (error) {
    return (
      <>
        {title}
        <EmptyState title="Chưa tải được kho tri thức" action={<Button variant="outline" onClick={load}>Thử lại</Button>}>
          {error}
        </EmptyState>
      </>
    )
  }
  if (!data) {
    return (
      <>
        {title}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-80" />
          <Skeleton className="h-64" />
        </div>
      </>
    )
  }

  if (disabled) {
    return (
      <>
        {title}
        <EmptyState title="Trợ lý AI đang tắt">
          Chưa có model AI nên chưa có kho tri thức; trợ lý đang trả lời bằng bộ câu hỏi thường gặp. Để bật miễn phí: điền <code>GEMINI_API_KEY</code> hoặc đặt <code>LLM_PROVIDER=ollama</code> trong{' '}
          <code>server/.env</code>, rồi khởi động lại máy chủ.
        </EmptyState>
      </>
    )
  }

  const { counts, sources, sync, job, recent } = data
  const postGap = data.postsIndexed ? sources.posts - counts.post : 0
  const last = job?.last

  return (
    <>
      {title}

      {running && (
        <div role="status" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-2 border-ink bg-ink-wash px-4 py-3">
          <RefreshCw aria-hidden className="size-[18px] shrink-0 animate-spin text-ink" />
          <p className="min-w-0 flex-1 font-semibold text-ink">
            Đang {running.label.toLowerCase()} · {running.step}
            <span className="font-normal text-body">
              {running.startedBy ? ` · ${running.startedBy}` : ''} · bắt đầu {timeAgo(running.startedAt)}
            </span>
          </p>
        </div>
      )}
      {!running && last && (
        <p className={cn('mb-5 border-[1.5px] px-4 py-2.5 text-[0.9375rem]', last.status === 'failed' ? 'border-mark bg-white text-mark' : 'border-rule-strong bg-white text-body')} role="status">
          <strong className="font-semibold">{last.label}</strong> {timeAgo(last.finishedAt)}
          {last.startedBy ? ` (${last.startedBy})` : ''}: {last.status === 'failed' ? `lỗi, ${last.error}` : last.message}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <JCard className="p-5 sm:p-6">
            <TrackHead value="Số đoạn">Trong kho</TrackHead>
            <ul>
              <StoreRow
                index={0}
                title="Bài viết công khai"
                value={data.postsIndexed ? `${num(counts.post)} / ${num(sources.posts)}` : 'Tắt'}
                detail={
                  data.postsIndexed
                    ? `${num(sources.reviews)} bài đánh giá, ${num(sources.discussions)} bài thảo luận. Mỗi bài kèm tối đa 3 phản hồi của bác sĩ; đã che số điện thoại, email, không ghi tên người viết.`
                    : 'Đang tắt bằng RAG_INDEX_POSTS=off: trợ lý không kể lại trải nghiệm của cộng đồng.'
                }
                warn={postGap > 0 ? `Còn ${num(postGap)} bài chưa vào kho. Bấm "Đồng bộ bài viết" để cập nhật ngay.` : postGap < 0 ? 'Kho còn bài không còn công khai. Bấm "Đồng bộ bài viết" để gỡ.' : ''}
              />
              <StoreRow
                index={1}
                title="Hướng dẫn dùng trang"
                value={num(counts.guide)}
                detail={`${num(sources.guide)} mục hỏi đáp: đăng bài, tài khoản, tài khoản bác sĩ, điểm bác sĩ, báo cáo…`}
                warn={counts.guide ? '' : 'Chưa nạp. Máy chủ tự nạp ở câu hỏi đầu tiên, hoặc bấm "Nạp lại toàn bộ".'}
              />
              <StoreRow
                index={2}
                title="Quy tắc cộng đồng"
                value={num(counts.rule)}
                detail="Các mục QT-xx, trợ lý trích khi được hỏi về quy định và dùng khi duyệt bài."
                warn={counts.rule ? '' : 'Chưa nạp. Bấm "Nạp lại toàn bộ".'}
              />
              <StoreRow index={3} title="Án lệ duyệt bài" value={num(counts.precedent)} detail="Bài đã được duyệt hoặc từ chối trước đây, dùng khi xem xét bài mới." />
            </ul>
          </JCard>

          <JCard className="p-5 sm:p-6">
            <TrackHead>Bài vừa vào kho</TrackHead>
            {recent.length ? (
              <ol>
                {recent.map((p, i) => (
                  <TrackRow key={p.postId} no={trackNo(i)} value={<span className="text-sm text-muted">{timeAgo(p.updatedAt)}</span>} onClick={() => openPost(p.postId)}>
                    <span className="block truncate font-semibold text-ink">{p.title || 'Không tiêu đề'}</span>
                    <span className="block truncate text-sm text-muted">{p.kind === 'discussion' ? 'Bài thảo luận' : `Đánh giá BS. ${p.doctor || 'không rõ'}`}</span>
                  </TrackRow>
                ))}
              </ol>
            ) : (
              <p className="pt-3 text-[0.9375rem] text-muted">Chưa có bài nào trong kho. Bấm "Đồng bộ bài viết" để nạp các bài công khai.</p>
            )}
          </JCard>
        </div>

        <div className="min-w-0 space-y-6">
          <JCard className="p-5">
            <TrackHead>Đồng bộ tự động</TrackHead>
            <dl className="m-0">
              <Fact label="Bài đổi gần nhất vào kho">{sync.lastSyncAt ? timeAgo(sync.lastSyncAt) : 'chưa có từ lúc bật máy chủ'}</Fact>
              <Fact label="Đối chiếu toàn bộ">{sync.lastFullAt ? timeAgo(sync.lastFullAt) : 'chưa chạy'}</Fact>
              <Fact label="Đang chờ cập nhật">{sync.pending ? `${num(sync.pending)} bài` : 'không có'}</Fact>
              <Fact label="Từ khi bật máy chủ">
                {num(sync.embedded)} cập nhật · {num(sync.removed)} gỡ
              </Fact>
            </dl>
            {sync.lastError && <p className="mt-2 text-sm text-mark">Lần gần nhất lỗi: {sync.lastError}</p>}
          </JCard>

          <JCard className="p-5">
            <TrackHead>Đọc trực tiếp lúc hỏi</TrackHead>
            <p className="pt-2 text-[0.9375rem] text-body">Không cần cập nhật: trợ lý đọc thẳng cơ sở dữ liệu mỗi lần được hỏi, nên luôn khớp với trang.</p>
            <ul className="mt-2 space-y-1.5 text-[0.9375rem] text-body">
              {[
                'Danh bạ bác sĩ: điểm, lượt chấm, khoa, xác minh, tài khoản bác sĩ',
                'Số bài và các bài mới đăng (hỏi "mới nhất", "bao nhiêu bài")',
                'Bảng xếp hạng: bài nhiều lượt thích, bác sĩ điểm cao',
                'Bài của chính người hỏi và trạng thái duyệt'
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <BookOpenText aria-hidden className="mt-1 size-4 shrink-0 text-ink-faded" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </JCard>

          <p className="px-1 text-sm text-muted">
            Model: {data.provider.label} · {data.provider.model}
            <br />
            Embedding: {data.provider.embedModel} · tìm kiếm {data.vectorSearch === 'atlas' ? 'Atlas Vector Search' : 'cục bộ trong máy chủ'}
            {!data.assistant && (
              <>
                <br />
                Trợ lý đang đặt ASSISTANT_AI=off: kho vẫn được cập nhật nhưng trợ lý trả lời bằng câu hỏi thường gặp.
              </>
            )}
          </p>
        </div>
      </div>
    </>
  )
}
