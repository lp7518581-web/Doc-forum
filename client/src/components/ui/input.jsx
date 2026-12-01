import { cn } from '~/lib/utils'

// Ô nhập kẻ mực: viền 1.5px khi nghỉ, focus lên 2px kèm đường trong (viền đôi)
const field =
  'w-full rounded-[2px] border-[1.5px] border-ink bg-white px-3 text-base text-body placeholder:text-muted transition-[border-width,box-shadow] duration-150 hover:border-2 focus-visible:border-2 focus-visible:shadow-[inset_0_0_0_1px_var(--color-ink)] focus-visible:outline-none aria-invalid:border-mark disabled:opacity-50'

export function Input({ className, ...props }) {
  return <input data-slot="input" className={cn(field, 'h-11', className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return <textarea data-slot="textarea" className={cn(field, 'min-h-28 py-2.5 leading-relaxed', className)} {...props} />
}

// Nhãn ô nhập: chữ hoa viết tay, xanh phai
export function Label({ className, ...props }) {
  return <label className={cn('hand block text-base text-ink-faded', className)} {...props} />
}

export function FieldHint({ className, error, ...props }) {
  return <p className={cn('mt-1.5 text-sm', error ? 'text-mark' : 'text-muted', className)} {...props} />
}
