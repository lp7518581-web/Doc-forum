import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Gộp class Tailwind, lớp sau thắng lớp trước (chuẩn shadcn/ui)
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

// Ảnh bác sĩ trong khung vuông. Ảnh Hello Bacsi chụp nửa người, nền trắng rộng: phóng quanh phần đầu cho thấy rõ mặt.
// Ảnh bác sĩ tự tải lên (ownPhoto) thường đã là chân dung: giữ nguyên khung
export const doctorPhotoClass = (doctor) => cn('bg-white', !doctor?.ownPhoto && '[&_img]:origin-[50%_12%] [&_img]:scale-[1.45] [&_img]:object-top')
