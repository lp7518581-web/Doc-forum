import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Gộp class Tailwind, lớp sau thắng lớp trước (chuẩn shadcn/ui)
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
