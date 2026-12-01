import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, PenLine, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import { GoogleMark, Wordmark } from '~/components/Brand'
import { Button } from '~/components/ui/button'
import { BrandStripe } from '~/components/doc'

const POINTS = [
  { icon: Eye, text: 'Đọc bài, bình luận và xếp hạng không cần đăng nhập.' },
  { icon: PenLine, text: 'Đăng nhập để kể trải nghiệm, thích và bình luận.' },
  { icon: UserRound, text: 'Tên và ảnh Google của bạn hiện công khai trên bài và bình luận bạn viết.' }
]

function Login() {
  const { user, login, isSigningIn } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) navigate('/forum', { replace: true })
  }, [user, navigate])

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Wordmark className="mb-6 justify-center" />
        <div className="flex border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink">
          <div aria-hidden className="my-1.5 ml-1.5 flex w-14 shrink-0 flex-col items-center gap-4 border-r-2 border-ink py-4">
            <BrandStripe className="w-8" />
            <span className="hand text-[1.5rem] text-ink [writing-mode:vertical-rl]">Doc-Forum</span>
          </div>
          <div className="min-w-0 flex-1 p-5 sm:p-8">
            <h1 className="hand text-[2.75rem] leading-none text-ink">Đăng nhập</h1>
            <div aria-hidden className="mb-4 mt-2.5 h-[3px] w-28 bg-ink" />
            <p className="mt-2 text-body">Doc Forum dùng tài khoản Google. Lần đầu đăng nhập, tài khoản được tạo tự động.</p>
            <ul className="mt-5 grid gap-3 border-t border-rule pt-5">
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-[0.9375rem] text-body">
                  <Icon aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink" />
                  {text}
                </li>
              ))}
            </ul>
            <Button size="lg" onClick={login} disabled={isSigningIn} className="mt-6 w-full whitespace-normal">
              <GoogleMark />
              {isSigningIn ? 'Đang mở cửa sổ Google…' : 'Tiếp tục với Google'}
            </Button>
            <p className="mt-5 text-[0.9375rem] text-body">
              Chỉ muốn đọc? <Link to="/forum">Xem bảng tin</Link> mà không cần đăng nhập.
            </p>
            <p className="mt-3 border-t border-rule pt-3 text-[0.9375rem] text-muted">
              Bạn là quản trị viên?{' '}
              <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck aria-hidden className="size-4" /> Đăng nhập trang quản trị
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

export default Login
