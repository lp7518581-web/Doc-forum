import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '~/lib/utils'

// Radix Select không cho giá trị rỗng: dùng ALL làm "tất cả" rồi đổi về '' ở chỗ gọi
export const ALL = '__all__'

// label: nhãn viết tay nổi trên viền (14px), luôn hiện để trạng thái lọc đọc được ngay
export function Select({ value, onValueChange, placeholder, children, className, label, id, floating = true }) {
  return (
    <SelectPrimitive.Root value={value || ALL} onValueChange={(v) => onValueChange(v === ALL ? '' : v)}>
      <div className={cn('relative min-w-0', className)}>
        {label && floating && (
          <span aria-hidden className="hand pointer-events-none absolute -top-[8px] left-2.5 z-[1] bg-[linear-gradient(to_bottom,transparent_45%,white_45%)] px-1 text-[0.875rem] leading-none text-ink-faded">
            {label}
          </span>
        )}
        <SelectPrimitive.Trigger
          id={id}
          aria-label={label}
          className="flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-[2px] border-[1.5px] border-ink bg-white px-3 text-left text-base text-body transition-[border-width,box-shadow] hover:border-2 focus-visible:border-2 focus-visible:shadow-[inset_0_0_0_1px_var(--color-ink)] data-[state=open]:border-2"
        >
          <span className="truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="size-4 shrink-0 text-ink" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
      </div>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="anim-menu z-[60] max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[2px] border-2 border-ink bg-paper shadow-[var(--shadow-pop)]"
        >
          <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

export function SelectItem({ value, children, className }) {
  return (
    <SelectPrimitive.Item
      value={value || ALL}
      className={cn(
        'relative flex min-h-10 cursor-pointer select-none items-center rounded-[2px] py-2 pl-3 pr-9 text-[0.9375rem] text-body outline-none data-[highlighted]:bg-ink-wash data-[state=checked]:bg-ink-wash data-[state=checked]:font-semibold data-[state=checked]:text-ink',
        className
      )}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-3">
        <Check className="size-4" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

export function SelectGroup({ label, children }) {
  return (
    <SelectPrimitive.Group>
      <SelectPrimitive.Label className="hand px-3 pb-1 pt-2.5 text-[0.875rem] text-ink-faded">{label}</SelectPrimitive.Label>
      {children}
    </SelectPrimitive.Group>
  )
}
