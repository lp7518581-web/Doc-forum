import { useEffect, useId, useState } from 'react'
import { Check, Flag } from 'lucide-react'
import { toast } from 'sonner'
import { postApi } from '~/api'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { FieldHint, Label, Textarea } from '~/components/ui/input'
import { Skeleton } from '~/components/ui/misc'
import { REPORT_REASONS, REPORT_REASON_LABEL, isDiscussion } from '~/utils/constants'
import { cn } from '~/lib/utils'
import { timeAgo } from '~/utils/format'

const MAX = 500

// Báo cáo một bài của người khác ngay trên bài (bài đánh giá hoặc bài thảo luận).
// Mở ra thì hỏi máy chủ xem mình đã báo cáo bài này chưa: đã báo thì chỉ hiện trạng thái, không cho gửi lại.
function ReportDialog({ post, onClose }) {
  const open = Boolean(post)
  const ids = { reasons: useId(), detail: useId() }
  const [status, setStatus] = useState('loading') // loading | form | done | error
  const [existing, setExisting] = useState(null)
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState('')
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!post) return
    let alive = true
    setStatus('loading')
    setReason('')
    setDetail('')
    setTouched(false)
    setExisting(null)
    postApi
      .reportStatus(post._id)
      .then((res) => {
        if (!alive) return
        setExisting(res.report || null)
        setStatus(res.reported ? 'done' : 'form')
      })
      .catch(() => alive && setStatus('form')) // không kiểm tra được thì vẫn cho gửi; máy chủ chặn trùng
    return () => {
      alive = false
    }
  }, [post])

  const errors = {
    reason: !reason ? 'Hãy chọn một lý do.' : '',
    detail: reason === 'other' && detail.trim().length < 10 ? 'Hãy mô tả vấn đề (ít nhất 10 ký tự).' : ''
  }

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (errors.reason || errors.detail || sending) return
    setSending(true)
    try {
      const res = await postApi.report(post._id, { reason, detail: detail.trim() })
      setExisting(res.report)
      setStatus('done')
      toast.success('Đã gửi báo cáo. Cảm ơn bạn!')
    } catch (error) {
      if (error.response?.status === 409) setStatus('done')
      toast.error(error.message)
    } finally {
      setSending(false)
    }
  }

  const kindLabel = post && isDiscussion(post) ? 'bài thảo luận' : 'bài đánh giá'

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !sending && onClose()}>
      {/* block: nội dung dài thì cuộn cả hộp, không để flex ép dòng tên bài về 0 */}
      <DialogContent size="sm" sheetOnMobile className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle className="flex items-center gap-2">
          <Flag aria-hidden className="size-5 shrink-0" /> Báo cáo {kindLabel}
        </DialogTitle>
        <DialogDescription className="mt-1.5 line-clamp-2">“{post?.title}”</DialogDescription>

        {status === 'loading' && (
          <div className="mt-5 space-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        )}

        {status === 'done' && (
          <div className="mt-5">
            <p className="flex items-start gap-2.5 border-[1.5px] border-ink bg-ink-wash px-3.5 py-3">
              <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-ink" />
              <span>
                <strong className="font-semibold">Bạn đã báo cáo bài này</strong>
                {existing && (
                  <span className="block text-sm text-body">
                    {REPORT_REASON_LABEL[existing.reason] || 'Lý do khác'} · {timeAgo(existing.createdAt)}
                    {existing.status === 'resolved' && ' · đã được xử lý'}
                  </span>
                )}
              </span>
            </p>
            <p className="mt-3 text-sm text-muted">Quản trị viên sẽ xem xét. Khi bài bị gỡ hoặc được giữ lại, bạn nhận thông báo kết quả.</p>
            <div className="mt-6 flex justify-end">
              <Button onClick={onClose}>Đóng</Button>
            </div>
          </div>
        )}

        {status === 'form' && (
          <form onSubmit={submit} className="mt-5" noValidate>
            <fieldset>
              <legend id={ids.reasons} className="hand text-[1.0625rem] text-ink">
                Bài này có vấn đề gì?
              </legend>
              <div role="radiogroup" aria-labelledby={ids.reasons} aria-invalid={touched && Boolean(errors.reason)} className="mt-2 grid gap-2">
                {REPORT_REASONS.map((r) => {
                  const active = reason === r.value
                  return (
                    <button
                      key={r.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setReason(r.value)}
                      className={cn(
                        'flex items-start gap-3 border-[1.5px] px-3.5 py-2.5 text-left transition-colors',
                        active ? 'border-ink bg-ink-wash' : 'border-rule-strong bg-white hover:border-ink'
                      )}
                    >
                      <span aria-hidden className={cn('mt-1 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] border-ink', active && 'bg-ink')}>
                        {active && <span className="size-1.5 rounded-full bg-white" />}
                      </span>
                      <span>
                        <span className="block font-semibold leading-snug">{r.label}</span>
                        <span className="block text-sm text-muted">{r.hint}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              {touched && errors.reason && <FieldHint error>{errors.reason}</FieldHint>}
            </fieldset>

            <div className="mt-4">
              <Label htmlFor={ids.detail}>{reason === 'other' ? 'Mô tả vấn đề *' : 'Ghi thêm (không bắt buộc)'}</Label>
              <Textarea
                id={ids.detail}
                value={detail}
                maxLength={MAX}
                aria-invalid={touched && Boolean(errors.detail)}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="VD: Bác sĩ này làm ở phòng khám tư, không phải bệnh viện như bài ghi."
                className="mt-1.5 min-h-20"
              />
              <FieldHint error={touched && Boolean(errors.detail)}>{(touched && errors.detail) || `Người viết không biết ai đã báo cáo. ${detail.length}/${MAX}`}</FieldHint>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose} disabled={sending}>
                Huỷ
              </Button>
              <Button type="submit" variant="destructive" disabled={sending}>
                <Flag /> {sending ? 'Đang gửi…' : 'Gửi báo cáo'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default ReportDialog
