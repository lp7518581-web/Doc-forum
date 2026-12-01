import * as AvatarPrimitive from '@radix-ui/react-avatar'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import * as DropdownPrimitive from '@radix-ui/react-dropdown-menu'
import { cn } from '~/lib/utils'
import { initials } from '~/utils/format'

/* Avatar vuông, viền mực 1.5px, chữ viết tay.
   Ảnh Google (lh3.googleusercontent.com) trả 429 khi có Referer từ trang khác: luôn tải không kèm Referer */
export function Avatar({ src, name, className }) {
  return (
    <AvatarPrimitive.Root className={cn('relative inline-flex size-9 shrink-0 overflow-hidden rounded-[2px] border-[1.5px] border-ink bg-ink-wash', className)}>
      {src && <AvatarPrimitive.Image src={src} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />}
      <AvatarPrimitive.Fallback delayMs={src ? 400 : 0} className="grid size-full place-items-center font-[family-name:var(--font-hand)] text-[1rem] text-ink">
        {initials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  )
}

/* Tabs: chữ hoa viết tay, gạch chân đỏ 3px ở tab đang chọn, cả dải có vạch dưới 2px mực */
export const Tabs = TabsPrimitive.Root
export const TabsContent = TabsPrimitive.Content
export function TabsList({ className, ...props }) {
  return <TabsPrimitive.List className={cn('flex border-b-2 border-ink', className)} {...props} />
}
export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'hand relative -mb-[2px] flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-[3px] border-transparent px-3 text-[1.0625rem] text-ink-faded transition-colors hover:text-ink data-[state=active]:border-mark data-[state=active]:text-ink',
        className
      )}
      {...props}
    />
  )
}

/* Popover: viền mực 2px, nền giấy */
export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger
export function PopoverContent({ className, align = 'end', ...props }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={8}
        collisionPadding={12}
        className={cn('anim-menu z-50 w-[min(380px,calc(100vw-24px))] rounded-[2px] border-2 border-ink bg-paper shadow-[var(--shadow-pop)] focus:outline-none', className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

/* Dropdown menu */
export const DropdownMenu = DropdownPrimitive.Root
export const DropdownMenuTrigger = DropdownPrimitive.Trigger
export function DropdownMenuContent({ className, align = 'end', ...props }) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        align={align}
        sideOffset={8}
        className={cn('anim-menu z-50 min-w-48 rounded-[2px] border-2 border-ink bg-paper p-1 shadow-[var(--shadow-pop)]', className)}
        {...props}
      />
    </DropdownPrimitive.Portal>
  )
}
export function DropdownMenuItem({ className, destructive, ...props }) {
  return (
    <DropdownPrimitive.Item
      className={cn(
        'flex min-h-10 cursor-pointer select-none items-center gap-2.5 rounded-[2px] px-3 text-[0.9375rem] outline-none data-[highlighted]:bg-ink-wash [&_svg]:size-4',
        destructive ? 'text-mark' : 'text-body',
        className
      )}
      {...props}
    />
  )
}

/* Skeleton */
export function Skeleton({ className }) {
  return <div aria-hidden className={cn('animate-pulse rounded-[2px] bg-ink-wash', className)} />
}
