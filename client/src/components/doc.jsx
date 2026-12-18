import { useEffect, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { BadgeCheck, CircleDashed, Star, StarHalf, Stethoscope } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'

export const hasRating = (value) => Number.isFinite(Number(value)) && Number(value) > 0

/* Khung bìa băng. interactive: hover nhấc 2px kèm vệt mực, focus viền đỏ. double=false: bỏ viền trong */
export function JCard({ as: Comp = 'div', interactive = false, double = true, className, ...props }) {
  return (
    <Comp
      className={cn(
        'relative rounded-[2px] border-2 border-ink bg-white',
        double && 'outline outline-1 outline-offset-[-6px] outline-ink',
        interactive && 'cursor-pointer transition-[transform,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] focus-within:shadow-[var(--shadow-lift)]',
        className
      )}
      {...props}
    />
  )
}

/* Ba sọc đỏ in sẵn trên nhãn băng. vertical: sọc dọc (góc thẻ); mặc định: sọc ngang */
export function BrandStripe({ vertical = false, size = 22, className }) {
  return (
    <span aria-hidden className={cn('flex shrink-0 gap-[3px]', vertical ? 'flex-row' : 'flex-col', className)}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="bg-mark" style={vertical ? { width: 3, height: size } : { height: 3, width: '100%' }} />
      ))}
    </span>
  )
}

/* Năm sao mực (đỏ dành cho sọc nhãn và "đã thích") */
export function Stars({ value, size = 16, className }) {
  const v = Number(value) || 0
  return (
    <span className={cn('inline-flex items-center text-ink', className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => {
        const s = { width: size, height: size }
        if (v >= n) return <Star key={n} style={s} className="fill-current" strokeWidth={1.5} />
        if (v >= n - 0.5)
          return (
            <span key={n} className="relative inline-block" style={s}>
              <Star style={s} className="absolute inset-0 text-rule-strong" strokeWidth={1.5} />
              <StarHalf style={s} className="absolute inset-0 fill-current" strokeWidth={1.5} />
            </span>
          )
        return <Star key={n} style={s} className="text-rule-strong" strokeWidth={1.5} />
      })}
    </span>
  )
}

/* Số đếm lên bằng lò xo khi lọt vào khung nhìn; giảm chuyển động thì hiện ngay */
export function CountUp({ value, decimals = 1, className }) {
  const reduce = useReducedMotion()
  const target = Number(value) || 0
  const [shown, setShown] = useState(reduce ? target : 0)

  // Đếm ngay khi hiện ra (không chờ cuộn tới): không để số giả "0.0" đứng yên trên màn hình
  useEffect(() => {
    if (reduce) {
      setShown(target)
      return
    }
    const controls = animate(0, target, { type: 'spring', stiffness: 70, damping: 20, onUpdate: setShown })
    return () => controls.stop()
  }, [target, reduce])

  return <span className={cn('tabular', className)}>{Math.min(shown, target).toFixed(decimals)}</span>
}

/* Ô "mặt băng" chứa điểm: số viết tay + 5 sao mực. Không có điểm thì ghi rõ "Chưa chấm" */
export function RatingMark({ value, size = 'md', showStars = true, className }) {
  const rating = Number(value)
  const rated = hasRating(value)
  const big = size === 'lg'
  return (
    <span role="img" aria-label={rated ? `Đánh giá ${rating.toFixed(1)} trên 5 sao` : 'Chưa chấm sao'} className={cn('inline-flex items-center gap-2', className)}>
      <span
        className={cn(
          'grid place-items-center border-2 bg-white px-1.5 font-[family-name:var(--font-hand)] leading-none tabular',
          big ? 'h-10 min-w-[52px] text-[1.5rem]' : 'h-[30px] min-w-10 text-[1.1875rem]',
          rated ? 'border-ink text-ink' : 'border-rule-strong text-muted'
        )}
      >
        {rated ? rating.toFixed(1) : '—'}
      </span>
      {rated && showStars && <Stars value={rating} size={big ? 20 : 16} />}
      {!rated && <span className="text-sm text-muted">Chưa chấm</span>}
    </span>
  )
}

/* Thang 0–5 cố định cho mọi bác sĩ: năm ô vuông 9px, nửa ô cho .5 */
export function ScaleCells({ value, className }) {
  const v = Number(value) || 0
  return (
    <span aria-hidden className={cn('inline-flex gap-[3px]', className)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = v >= n ? 100 : v >= n - 0.5 ? 50 : 0
        return <span key={n} className="size-[9px] border-[1.5px] border-ink" style={{ background: `linear-gradient(90deg, var(--color-ink) ${fill}%, transparent ${fill}%)` }} />
      })}
    </span>
  )
}

/* Độ nổi bật đọc bằng cỡ dấu vuông (4 bậc) so với giá trị lớn nhất, không bằng màu */
const RAMP = [6, 9, 12, 15]
export function Magnitude({ value, max }) {
  const ratio = max > 0 ? value / max : 0
  const size = RAMP[Math.min(RAMP.length - 1, Math.floor(ratio * RAMP.length - 0.0001))] || RAMP[0]
  return (
    <span aria-hidden className="grid w-4 place-items-center">
      <span className="bg-ink" style={{ width: size, height: size }} />
    </span>
  )
}

/* Trạng thái bác sĩ / bệnh viện trong danh bạ. Không chỉ dựa vào màu: luôn có chữ (compact: chữ cho trình đọc màn hình).
   compact + chưa xác minh: không hiện gì, để bảng tin không rối; hộp chi tiết và hồ sơ luôn ghi rõ. */
export function VerifiedMark({ verified, compact = false, className }) {
  if (verified) {
    return (
      <span className={cn('inline-flex items-center gap-1 align-[-3px] text-ink', className)} title="Quản trị viên đã đối chiếu với nguồn công khai">
        <BadgeCheck aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />
        <span className={compact ? 'sr-only' : 'text-sm font-semibold'}>Đã xác minh</span>
      </span>
    )
  }
  if (compact) return null
  return (
    <span className={cn('inline-flex items-center gap-1 align-[-3px] text-muted', className)} title="Người dùng đề xuất, quản trị viên chưa đối chiếu">
      <CircleDashed aria-hidden className="size-4 shrink-0" strokeWidth={2} />
      <span className="text-sm">Chưa xác minh</span>
    </span>
  )
}

/* Nhãn cạnh tên người viết / người bình luận là tài khoản bác sĩ (quản trị viên đã xác nhận).
   self: chính bác sĩ được đánh giá trong bài đang xem */
export function DoctorAccountTag({ self = false, className }) {
  return (
    <span
      className={cn('hand inline-flex items-center gap-1 border-[1.5px] border-ink bg-white px-1.5 text-[0.9375rem] leading-5 text-ink', className)}
      title="Tài khoản bác sĩ đã được quản trị viên xác nhận"
    >
      <Stethoscope aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
      {self ? 'Bác sĩ được đánh giá' : 'Bác sĩ'}
    </span>
  )
}

/* Nhãn chuyên khoa: khung mực 1.5px, chữ hoa viết tay, luôn đọc "Khoa …" */
export function SpecialtyTag({ children, className }) {
  if (!children) return null
  return <span className={cn('hand inline-block border-[1.5px] border-ink bg-white px-2 text-[0.9375rem] leading-6 text-ink', className)}>Khoa {children}</span>
}

/* Đầu mục kiểu "SIDE A ........ 44:00": nhãn viết tay, gạch chân, giá trị căn phải */
export function TrackHead({ children, value, as: Comp = 'h3', className }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 border-b-2 border-ink pb-1', className)}>
      <Comp className="hand m-0 text-[1.3125rem] leading-tight text-ink">{children}</Comp>
      {value != null && <span className="hand tabular text-[1.125rem] text-ink">{value}</span>}
    </div>
  )
}

/* Một dòng tracklist: số thứ tự | nội dung | giá trị căn phải. onClick => cả dòng bấm được */
export function TrackRow({ no, children, value, onClick, as: Comp = 'li', className }) {
  const inner = (
    <>
      {no != null && <span className="w-7 shrink-0 pt-0.5 font-[family-name:var(--font-hand)] text-[1.0625rem] text-ink-faded tabular">{no}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {value != null && <span className="shrink-0 pt-0.5 text-right text-ink tabular">{value}</span>}
    </>
  )
  const row = 'flex w-full items-start gap-2.5 px-1 py-2 text-left'
  return (
    <Comp className={cn('border-b border-rule', className)}>
      {onClick ? (
        <button type="button" onClick={onClick} className={cn(row, 'transition-colors duration-150 hover:bg-ink-wash focus-visible:-outline-offset-2')}>
          {inner}
        </button>
      ) : (
        <div className={row}>{inner}</div>
      )}
    </Comp>
  )
}

export const trackNo = (index) => String(index + 1).padStart(2, '0')

/* Ô trống: nhãn băng chưa ghi — khung gạch đứt, tiêu đề viết tay, một câu, một hành động */
export function EmptyState({ title, children, action, className }) {
  return (
    <div className={cn('border-2 border-dashed border-rule-strong bg-white px-6 py-8 text-center', className)}>
      <p className="hand text-[1.3125rem] text-ink">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-[46ch] text-pretty text-base text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

/* Xác nhận thao tác không hoàn tác được */
export function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onClose }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="sm" className="p-6" hideClose>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-2">{children}</DialogDescription>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Giữ lại
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            {busy ? 'Đang xử lý…' : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
