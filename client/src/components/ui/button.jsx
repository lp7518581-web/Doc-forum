import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '~/lib/utils'

// shadcn/ui Button trong thế giới bìa băng: viền mực 2px, chữ hoa viết tay, góc 2px, vùng bấm ≥42px
// eslint-disable-next-line react-refresh/only-export-components
export const buttonVariants = cva(
  'hand inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[2px] border-2 text-[1.0625rem] leading-tight transition-[background-color,color,border-color] duration-150 ease-out disabled:pointer-events-none disabled:border-rule-strong disabled:text-pencil [&_svg]:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'hatch border-ink bg-ink text-white hover:border-ink-deep hover:bg-ink-deep active:bg-ink-pressed disabled:bg-ink-wash disabled:bg-none',
        outline: 'border-ink bg-paper text-ink hover:bg-ink-wash',
        ghost: 'border-transparent text-ink hover:bg-ink-wash',
        destructive: 'hatch border-mark bg-mark text-white hover:border-mark-deep hover:bg-mark-deep',
        'outline-mark': 'border-mark bg-paper text-mark hover:bg-mark-wash',
        link: 'h-auto border-transparent px-0 text-ink underline underline-offset-4 decoration-rule-strong hover:decoration-ink'
      },
      size: {
        default: 'min-h-[42px] px-[18px] py-[7px]',
        sm: 'min-h-[38px] px-3 py-1 text-[0.9375rem]',
        lg: 'min-h-12 px-5 text-[1.1875rem]',
        icon: 'size-11 border-transparent p-0'
      }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
)

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
