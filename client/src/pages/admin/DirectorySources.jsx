import { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, RefreshCw, Square } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { EmptyState } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/misc'
import { timeAgo } from '~/utils/format'

const STATUS = { done: 'Hoàn tất', failed: 'Lỗi', stopped: 'Đã dừng', running: 'Đang chạy' }

// Kết quả một lần đồng bộ, viết thành câu ngắn
const statsText = (s = {}) =>
  [
    `đọc ${s.fetched || 0} bác sĩ`,
    s.created && `thêm ${s.created}`,
    s.verified && `xác minh ${s.verified} bản chờ`,
    s.updated && `bổ sung ${s.updated}`,
    s.facilitiesCreated && `${s.facilitiesCreated} cơ sở mới`,
    s.missing && `${s.missing} không còn trên nguồn`
  ]
    .filter(Boolean)
    .join(', ')

/**
 * Quản trị → Danh bạ → Nguồn dữ liệu: các trang công khai dùng để đồng bộ danh bạ bác sĩ Hà Nội.
 * Đồng bộ chạy ở máy chủ (vài phút); trang hỏi lại trạng thái mỗi 4 giây khi đang chạy.
 * onSynced: gọi khi một lần đồng bộ vừa xong để tải lại danh bạ.
 */
export default function DirectorySources({ onSynced }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const wasRunning = useRef(false)
  const onSyncedRef = useRef(onSynced)
  useEffect(() => {
    onSyncedRef.current = onSynced
  }, [onSynced])

  const load = useCallback(() => {
    return adminApi
      .directorySources()
      .then((res) => {
        setData(res)
        setError('')
        if (wasRunning.current && !res.running) onSyncedRef.current?.()
        wasRunning.current = Boolean(res.running)
      })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!data?.running) return
    const timer = setInterval(load, 4000)
    return () => clearInterval(timer)
  }, [data?.running, load])

  const start = async (source) => {
    setBusy(true)
    try {
      const res = await adminApi.syncDirectory(source)
      toast.success(res.message)
      wasRunning.current = true
      await load()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const stop = async () => {
    try {
      toast.success((await adminApi.stopSync()).message)
      await load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (error) {
    return (
      <EmptyState title="Chưa tải được nguồn dữ liệu" action={<Button variant="outline" onClick={load}>Thử lại</Button>}>
        {error}
      </EmptyState>
    )
  }
  if (!data) return <Skeleton className="h-48" />

  const running = data.running
  const runningLabel = running && (data.sources.find((s) => s.key === running.source)?.label || running.source)

  return (
    <section aria-label="Nguồn dữ liệu danh bạ">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-[70ch] text-[0.9375rem] text-body">
          Danh bạ bác sĩ Hà Nội được đồng bộ từ trang công khai của các bệnh viện và Hello Bacsi: họ tên, học hàm, chuyên khoa, nơi làm việc và đường dẫn hồ sơ gốc. Mỗi lần đồng bộ chỉ thêm hoặc bổ sung, không xoá bác sĩ nào. Bác sĩ không còn trên nguồn được đếm riêng để bạn xem lại.
        </p>
        <Button onClick={() => start('all')} disabled={busy || Boolean(running)}>
          <RefreshCw /> Đồng bộ tất cả
        </Button>
      </div>

      {running && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-ink-wash px-4 py-3">
          <div className="min-w-0">
            <p className="font-semibold text-ink">
              Đang đồng bộ {runningLabel}
              {running.startedBy ? ` · ${running.startedBy}` : ''} · bắt đầu {timeAgo(running.startedAt)}
            </p>
            <p className="truncate text-sm text-body">{running.lastLog || 'Đang tải trang đầu tiên…'}</p>
          </div>
          <Button variant="outline" size="sm" onClick={stop}>
            <Square /> Dừng
          </Button>
        </div>
      )}

      <ul className="border-2 border-ink bg-white">
        {data.sources.map((s) => (
          <li key={s.key} className="grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <strong className="font-semibold text-ink">{s.label}</strong>
                <a href={s.homepage} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sm">
                  {new URL(s.homepage).hostname.replace(/^www\./, '')}
                  <ExternalLink aria-hidden className="size-3.5" />
                  <span className="sr-only">(mở tab mới)</span>
                </a>
              </p>
              <p className="text-[0.9375rem] text-body">{s.description}</p>
              <p className="mt-0.5 text-sm text-muted">
                <span className="tabular">{s.doctorCount}</span> bác sĩ trong danh bạ từ nguồn này ·{' '}
                {s.last ? (
                  <span className={s.last.status === 'failed' ? 'text-mark' : undefined}>
                    {STATUS[s.last.status] || s.last.status} {timeAgo(s.last.finishedAt || s.last.startedAt)}
                    {s.last.status === 'failed' ? `: ${s.last.error}` : `: ${statsText(s.last.stats)}`}
                  </span>
                ) : (
                  'chưa đồng bộ lần nào'
                )}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => start(s.key)} disabled={busy || Boolean(running)} className="justify-self-start">
              <RefreshCw /> Đồng bộ nguồn này
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
