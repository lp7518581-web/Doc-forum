import { useEffect, useState } from 'react'
import { Bot, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/misc'
import { cn } from '~/lib/utils'
import { timeAgo } from '~/utils/format'

const ISSUE_LABEL = {
  personal_info: 'Thông tin cá nhân',
  offensive: 'Xúc phạm',
  unverified_claim: 'Cáo buộc chưa có căn cứ',
  not_experience: 'Không phải trải nghiệm thật',
  wrong_doctor: 'Sai bác sĩ / nơi khám',
  spam: 'Quảng cáo, spam',
  medical_harm: 'Thông tin y khoa có hại',
  other: 'Khác'
}

/* Gợi ý của lớp AI (RAG + model ngôn ngữ) cho một bài trong hàng chờ. AI chỉ gợi ý, quản trị viên quyết định. */
export function AiSuggestion({ ai, enabled, busy, onRun }) {
  if (!enabled && !ai) return null
  const frame = 'mt-4 border-[1.5px] border-ink bg-paper px-4 py-3'
  const head = (
    <span className="flex items-center gap-2 text-ink">
      <Bot aria-hidden className="size-[18px] shrink-0" />
      <span className="hand text-[1.125rem] leading-none">Gợi ý của AI</span>
    </span>
  )

  if (!ai) {
    return (
      <div className={cn(frame, 'flex flex-wrap items-center justify-between gap-2')}>
        {head}
        <Button variant="outline" size="sm" onClick={onRun} disabled={busy}>
          <Bot /> {busy ? 'Đang phân tích…' : 'Nhờ AI phân tích'}
        </Button>
      </div>
    )
  }
  if (ai.status === 'queued' || ai.status === 'running') {
    return (
      <div className={frame} role="status">
        {head}
        <p className="mt-1.5 text-sm text-muted">AI đang đọc bài cùng quy tắc cộng đồng và các quyết định trước đây…</p>
        <Skeleton className="mt-2 h-4 w-2/3" />
      </div>
    )
  }
  if (ai.status === 'error') {
    return (
      <div className={cn(frame, 'flex flex-wrap items-center gap-x-3 gap-y-2')}>
        {head}
        <span className="min-w-0 flex-1 text-sm text-muted">Chưa phân tích được: {ai.error}</span>
        <Button variant="outline" size="sm" onClick={onRun} disabled={busy || !enabled}>
          <RefreshCw /> Thử lại
        </Button>
      </div>
    )
  }

  const strong = ai.recommendation === 'reject' || ai.risk === 'high'
  return (
    <div className={frame}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {head}
        <span className={cn('inline-flex min-h-7 items-center border-[1.5px] border-ink px-2 text-sm font-semibold', strong ? 'bg-ink text-white' : 'bg-white text-ink')}>
          {ai.recommendationLabel}
          {ai.reasonLabel && `: ${ai.reasonLabel.toLowerCase()}`}
        </span>
        <span className="text-sm text-ink-faded">{ai.riskLabel}</span>
        <span className="ml-auto flex items-center gap-1">
          <span className="text-sm text-muted" title={ai.model}>
            {timeAgo(ai.at)}
          </span>
          {enabled && (
            <Button variant="ghost" size="sm" onClick={onRun} disabled={busy} aria-label="Phân tích lại bằng AI">
              <RefreshCw className={cn(busy && 'animate-spin')} />
            </Button>
          )}
        </span>
      </div>
      {ai.summary && <p className="mt-2 max-w-[72ch] text-[0.9375rem] text-body">{ai.summary}</p>}
      {ai.issues?.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {ai.issues.map((i, n) => (
            <li key={n} className="text-[0.9375rem] text-body">
              <span className="font-semibold">{ISSUE_LABEL[i.type] || 'Khác'}</span>
              {i.ruleId && <span className="text-muted"> ({i.ruleId})</span>}
              {i.quote && <span className="text-body">: “{i.quote}”</span>}
              {i.explanation && <span className="block text-sm text-muted">{i.explanation}</span>}
            </li>
          ))}
        </ul>
      )}
      {(ai.citedRules?.length > 0 || ai.citedPrecedents?.length > 0) && (
        <p className="mt-2 border-t border-rule pt-2 text-sm text-muted">
          Căn cứ: {ai.citedRules.map((r) => `${r.id} ${r.title}`).join('; ')}
          {ai.citedRules.length > 0 && ai.citedPrecedents.length > 0 && '; '}
          {ai.citedPrecedents
            .map((p) => `bài tương tự “${p.title}” đã được ${p.action === 'rejected' ? `từ chối${p.reasonLabel ? ` (${p.reasonLabel.toLowerCase()})` : ''}` : 'duyệt'}`)
            .join('; ')}
        </p>
      )}
    </div>
  )
}

/* Dải trạng thái lớp AI ở đầu trang Duyệt bài + nút cập nhật kho tri thức */
export function AiStatusBar() {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let alive = true
    adminApi
      .aiStatus()
      .then((res) => alive && setStatus(res))
      .catch(() => alive && setStatus({ error: true }))
    return () => {
      alive = false
    }
  }, [version])

  if (!status || status.error) return null

  if (!status.enabled) {
    return (
      <p className="mb-5 flex items-start gap-2 border-[1.5px] border-rule-strong bg-white px-4 py-2.5 text-[0.9375rem] text-muted">
        <Bot aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink-faded" />
        <span>
          AI hỗ trợ duyệt đang tắt, hàng chờ vẫn chạy theo luật. Để bật miễn phí: điền <code>GEMINI_API_KEY</code> (Google AI Studio) hoặc đặt <code>LLM_PROVIDER='ollama'</code>{' '}
          trong <code>server/.env</code>, rồi chạy <code>npm run rag:index</code> (xem docs/RAG.md).
        </span>
      </p>
    )
  }

  const rules = status.knowledge?.rule || 0
  const precedents = status.knowledge?.precedent || 0
  const reindex = async () => {
    setBusy(true)
    try {
      const res = await adminApi.reindexAi()
      toast.success(res.message)
      setVersion((v) => v + 1)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-[1.5px] border-ink bg-white px-4 py-2.5 text-[0.9375rem]">
      <Bot aria-hidden className="size-[18px] shrink-0 text-ink" />
      <span className="min-w-0 flex-1 text-body">
        <strong className="font-semibold text-ink">AI hỗ trợ duyệt đang bật</strong>
        <span className="text-muted">
          {' · '}
          {status.mode === 'all' ? 'phân tích mọi bài, được giữ lại bài rủi ro cao' : 'phân tích bài trong hàng chờ'} · {status.label || status.model} ({status.model}) · kho tri
          thức {rules} quy tắc, {precedents} án lệ · tìm kiếm vector {status.vectorSearch === 'atlas' ? 'Atlas' : 'cục bộ'}
          {status.queue?.waiting ? ` · đang chờ ${status.queue.waiting} bài` : ''}
        </span>
        {rules === 0 && <span className="block font-semibold text-ink">Kho tri thức còn trống: bấm "Cập nhật kho tri thức" trước khi dùng.</span>}
      </span>
      <Button variant="outline" size="sm" onClick={reindex} disabled={busy}>
        <RefreshCw className={cn(busy && 'animate-spin')} /> {busy ? 'Đang cập nhật…' : 'Cập nhật kho tri thức'}
      </Button>
    </div>
  )
}
