import { Link } from 'react-router-dom'
import { Eye, MessageSquareText, PenLine, ShieldCheck, UserRound } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { GoogleMark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'

const POINTS = [
  { icon: Eye, text: 'Đọc bài, bình luận và xếp hạng: không cần đăng nhập.' },
  { icon: PenLine, text: 'Đăng nhập để kể trải nghiệm, thích và bình luận.' },
  { icon: UserRound, text: 'Tên và ảnh tài khoản Google của bạn sẽ hiện công khai trên bài và bình luận bạn viết.' },
  { icon: MessageSquareText, text: 'Lần đầu đăng nhập, tài khoản được tạo tự động. Không cần mật khẩu riêng.' }
]

// Hộp giải thích trước khi mở cửa sổ Google: đăng nhập để làm gì, và điều gì sẽ hiện công khai
function LoginDialog({ open, reason, busy, onConfirm, onClose }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="sm" className="p-6 sm:p-7">
        <div className="flex items-center gap-3 pr-12">
          <DialogTitle className="flex-1 text-[1.875rem]">Đăng nhập với Google</DialogTitle>
          <BrandStripe vertical size={24} />
        </div>
        <div aria-hidden className="mb-3 mt-2 h-[3px] w-28 bg-ink" />
        <DialogDescription>{reason}</DialogDescription>
        <ul className="mt-4 border-t border-rule">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 border-b border-rule py-2.5 text-[0.9375rem] leading-snug">
              <Icon aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink" />
              {text}
            </li>
          ))}
        </ul>
        <div className="mt-6 grid gap-2 sm:flex sm:flex-row-reverse">
          <Button size="lg" onClick={onConfirm} disabled={busy} className="sm:flex-1">
            <GoogleMark />
            {busy ? 'Đang mở cửa sổ Google…' : 'Tiếp tục với Google'}
          </Button>
          <Button size="lg" variant="ghost" onClick={onClose}>
            Để sau
          </Button>
        </div>
        <p className="mt-5 border-t border-rule pt-4 text-[0.9375rem] text-muted">
          Bạn là quản trị viên?{' '}
          <Link to="/admin" onClick={onClose} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck aria-hidden className="size-4" /> Đăng nhập trang quản trị
          </Link>
        </p>
      </DialogContent>
    </Dialog>
  )
}

export default LoginDialog
