import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '~/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export const DialogTitle = ({ className, ...props }) => (
  <DialogPrimitive.Title className={cn('hand text-[1.625rem] leading-tight text-ink', className)} {...props} />
)
export const DialogDescription = ({ className, ...props }) => (
  <DialogPrimitive.Description className={cn('text-base text-body', className)} {...props} />
)

export function DialogOverlay({ className, ...props }) {
  return <DialogPrimitive.Overlay className={cn('anim-overlay fixed inset-0 z-50 bg-[rgb(20_42_102/0.32)]', className)} {...props} />
}

// Hộp thoại bìa băng: viền mực 2px + đường viền trong lùi 7px, nền giấy.
// size: sm | md | lg ; sheetOnMobile: toàn màn hình trên điện thoại
export function DialogContent({ className, children, size = 'md', sheetOnMobile = false, hideClose = false, ...props }) {
  const width = { sm: 'sm:max-w-md', md: 'sm:max-w-2xl', lg: 'sm:max-w-4xl' }[size]
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          'anim-pop fixed z-50 flex flex-col border-2 border-ink bg-paper text-body shadow-[var(--shadow-dialog)] outline outline-1 outline-offset-[-7px] outline-ink focus:outline-ink',
          'left-1/2 top-1/2 w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-[2px]',
          sheetOnMobile && 'max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:translate-x-0 max-sm:translate-y-0',
          width,
          className
        )}
        {...props}
      >
        {children}
        {!hideClose && (
          <DialogPrimitive.Close aria-label="Đóng" className="absolute right-3 top-3 grid size-11 place-items-center rounded-[2px] text-ink transition-colors hover:bg-ink-wash">
            <X className="size-5" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
