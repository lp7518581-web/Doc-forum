import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye, Loader2, LogIn, MessageSquareText, PenLine, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { FieldHint, Input, Label } from '~/components/ui/input'
import { GoogleMark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'

const POINTS = [
  { icon: Eye, text: 'Đọc bài, bình luận và xếp hạng: không cần đăng nhập.' },
  { icon: PenLine, text: 'Đăng nhập để kể trải nghiệm, thích và bình luận.' },
  { icon: UserRound, text: 'Tên và ảnh tài khoản Google của bạn sẽ hiện công khai trên bài và bình luận bạn viết.' },
  { icon: MessageSquareText, text: 'Lần đầu đăng nhập, tài khoản được tạo tự động. Không cần mật khẩu riêng.' }
]

function DialogHead({ title }) {
  return (
    <>
      <div className="flex items-center gap-3 pr-12">
        <DialogTitle className="flex-1 text-[1.875rem]">{title}</DialogTitle>
        <BrandStripe vertical size={24} />
      </div>
      <div aria-hidden className="mb-3 mt-2 h-[3px] w-28 bg-ink" />
    </>
  )
}

// Tài khoản bác sĩ: tên đăng nhập + mật khẩu quản trị viên trao (mỗi bác sĩ trong danh bạ có sẵn một tài khoản)
function DoctorLoginForm({ busy, onSubmit, onBack }) {
  const ids = { user: useId(), pass: useId(), error: useId() }
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!username.trim() || !password) return setError('Hãy nhập tên đăng nhập và mật khẩu.')
    setError('')
    try {
      await onSubmit(username.trim(), password)
    } catch (err) {
      setError(err.message || 'Chưa đăng nhập được. Hãy thử lại.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHead title="Tài khoản bác sĩ" />
      <DialogDescription>Đăng nhập bằng tên đăng nhập và mật khẩu quản trị viên đã trao cho bạn.</DialogDescription>
      <div className="mt-5 grid gap-4">
        <div>
          <Label htmlFor={ids.user}>Tên đăng nhập</Label>
          <Input
            id={ids.user}
            className="mt-1.5"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="VD: bs.nguyenvanan"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? ids.error : undefined}
          />
        </div>
        <div>
          <Label htmlFor={ids.pass}>Mật khẩu</Label>
          <Input
            id={ids.pass}
            type="password"
            className="mt-1.5"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? ids.error : undefined}
          />
          {error && (
            <FieldHint id={ids.error} error role="alert">
              {error}
            </FieldHint>
          )}
        </div>
      </div>
      <div className="mt-6 grid gap-2 sm:flex sm:flex-row-reverse">
        <Button type="submit" size="lg" disabled={busy} className="sm:flex-1">
          {busy ? <Loader2 className="animate-spin" /> : <LogIn />}
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={onBack}>
          <ArrowLeft /> Đăng nhập với Google
        </Button>
      </div>
      <p className="mt-5 border-t border-rule pt-4 text-[0.9375rem] text-muted">Chưa nhận được tài khoản hoặc quên mật khẩu? Hãy liên hệ quản trị viên để được cấp mật khẩu mới.</p>
    </form>
  )
}

// Hộp đăng nhập: giải thích trước khi mở cửa sổ Google; bác sĩ chuyển sang đăng nhập bằng tài khoản riêng
function LoginDialog({ open, reason, mode = 'google', onModeChange, busy, onConfirm, onDoctorLogin, onClose }) {
  // Đóng hộp rồi mở lại: về phần mà nơi gọi yêu cầu
  const [view, setView] = useState(mode)
  useEffect(() => {
    if (open) setView(mode)
  }, [open, mode])
  const switchTo = (next) => {
    setView(next)
    onModeChange?.(next)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="sm" className="p-6 sm:p-7">
        {view === 'doctor' ? (
          <DoctorLoginForm busy={busy} onSubmit={onDoctorLogin} onBack={() => switchTo('google')} />
        ) : (
          <>
            <DialogHead title="Đăng nhập với Google" />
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
            <div className="mt-5 grid gap-1 border-t border-rule pt-3 text-[0.9375rem] text-muted">
              <p>
                Bạn là bác sĩ?{' '}
                <button type="button" onClick={() => switchTo('doctor')} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink hover:underline">
                  <Stethoscope aria-hidden className="size-4" /> Đăng nhập tài khoản bác sĩ
                </button>
              </p>
              <p>
                Bạn là quản trị viên?{' '}
                <Link to="/admin" onClick={onClose} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink hover:underline">
                  <ShieldCheck aria-hidden className="size-4" /> Đăng nhập trang quản trị
                </Link>
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default LoginDialog
