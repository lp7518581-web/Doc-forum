import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, BookOpenText, ClipboardCheck, ExternalLink, FileText, Inbox, LogOut, Stethoscope, Users } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import useInbox from '~/hooks/useInbox'
import { GoogleMark, LogoMark, Wordmark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'
import { InboxPanel } from '~/components/InboxPanels'
import PostDetail from '~/components/PostDetail'
import { Button } from '~/components/ui/button'
import { Avatar, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger, Skeleton } from '~/components/ui/misc'
import { cn } from '~/lib/utils'

/* Tiêu đề mỗi trang quản trị: chữ viết tay + vạch mực + một dòng mô tả, hành động bên phải */
 
export function AdminTitle({ title, children, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
      <div className="min-w-0 flex-[1_1_380px]">
        <h1 className="hand text-balance text-[2.25rem] leading-[0.98] text-ink sm:text-[2.875rem]">{title}</h1>
        <div aria-hidden className="mb-3 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
        {children && <p className="text-pretty text-muted">{children}</p>}
      </div>
      {action}
    </div>
  )
}

/* Cổng vào trang quản trị: đăng nhập bằng tài khoản Google đã được cấp quyền (ADMIN_EMAILS) */
function AdminLogin() {
  const { user, login, logout, isSigningIn } = useAuth()
  const denied = Boolean(user) && !user.isAdmin

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Wordmark className="mb-6 justify-center" />
        <div className="flex border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink">
          <div aria-hidden className="my-1.5 ml-1.5 flex w-14 shrink-0 flex-col items-center gap-4 border-r-2 border-ink py-4">
            <BrandStripe className="w-8" />
            <span className="hand text-[1.5rem] text-ink [writing-mode:vertical-rl]">Quản trị</span>
          </div>
          <div className="min-w-0 flex-1 p-5 sm:p-8">
            <h1 className="hand text-[2.5rem] leading-none text-ink">Đăng nhập quản trị</h1>
            <div aria-hidden className="mb-4 mt-2.5 h-[3px] w-28 bg-ink" />
            {denied ? (
              <>
                <p className="text-body" role="alert">
                  Tài khoản <strong className="break-all">{user.email}</strong> không có quyền quản trị.
                </p>
                <p className="mt-2 text-[0.9375rem] text-muted">Hãy đăng nhập bằng tài khoản Google đã được cấp quyền quản trị viên.</p>
                <Button size="lg" onClick={() => logout()} className="mt-6 w-full">
                  <LogOut /> Đăng xuất để đổi tài khoản
                </Button>
              </>
            ) : (
              <>
                <p className="text-body">Dùng tài khoản Google đã được cấp quyền quản trị viên để quản lý bài viết, danh bạ bác sĩ, người dùng và yêu cầu liên hệ.</p>
                <Button size="lg" onClick={login} disabled={isSigningIn} className="mt-6 w-full whitespace-normal">
                  <GoogleMark />
                  {isSigningIn ? 'Đang mở cửa sổ Google…' : 'Đăng nhập với Google'}
                </Button>
              </>
            )}
            <p className="mt-5 border-t border-rule pt-3 text-[0.9375rem] text-muted">
              Không phải quản trị viên? <Link to="/forum">Về bảng tin</Link>
              {' · '}
              <Link to="/lien-he">Liên hệ quản trị viên</Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

// Ô đếm đỏ: số việc chưa xử lý
function Count({ value }) {
  if (!value) return null
  return (
    <span className="grid h-5 min-w-5 place-items-center bg-mark px-1 font-sans text-sm font-bold normal-case leading-none tracking-normal text-white tabular">
      {value > 99 ? '99+' : value}
    </span>
  )
}

/* Khu quản trị: thanh trên riêng (không có Bảng tin / Liên hệ), các mục quản lý */
function AdminLayout() {
  const { user, status, logout } = useAuth()
  const inbox = useInbox()
  const navigate = useNavigate()
  const [notiOpen, setNotiOpen] = useState(false)

  if (status !== 'ready') {
    return (
      <main className="mx-auto max-w-md px-4 py-24">
        <Skeleton className="h-64" />
      </main>
    )
  }
  if (!user?.isAdmin) return <AdminLogin />

  const nav = [
    { to: '/admin/duyet-bai', label: 'Duyệt bài', short: 'Duyệt', icon: ClipboardCheck, count: inbox.moderationCount },
    { to: '/admin/bai-viet', label: 'Quản lý bài viết', short: 'Bài viết', icon: FileText },
    { to: '/admin/danh-ba', label: 'Danh bạ bác sĩ', short: 'Danh bạ', icon: Stethoscope },
    { to: '/admin/nguoi-dung', label: 'Quản lý người dùng', short: 'Người dùng', icon: Users },
    { to: '/admin/yeu-cau', label: 'Quản lý yêu cầu', short: 'Yêu cầu', icon: Inbox, count: inbox.adminNewCount },
    { to: '/admin/tri-thuc', label: 'Kho tri thức', short: 'Tri thức', icon: BookOpenText }
  ]

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-6 lg:px-8">
          <Link to="/admin" className="flex items-center gap-2 text-ink no-underline" aria-label="Trang quản trị Doc Forum">
            <LogoMark />
            <span className="hand text-[1.625rem] leading-none max-[380px]:hidden">Doc-Forum</span>
          </Link>
          <span className="hand border-[1.5px] border-ink px-2 text-base leading-6 text-ink">Quản trị</span>
          <BrandStripe vertical size={20} className="max-sm:hidden" />

          <div className="ml-auto flex items-center">
            <Popover
              open={notiOpen}
              onOpenChange={(open) => {
                setNotiOpen(open)
                if (open) inbox.refresh()
              }}
            >
              <PopoverTrigger
                aria-label={inbox.unreadCount ? `Thông báo, ${inbox.unreadCount} chưa đọc` : 'Thông báo'}
                className="relative grid size-11 place-items-center text-ink transition-colors hover:bg-ink-wash data-[state=open]:bg-ink-wash"
              >
                <Bell className="size-[22px]" />
                {inbox.unreadCount > 0 && (
                  <span aria-hidden className="absolute -right-0.5 top-0 grid h-[22px] min-w-[22px] place-items-center bg-mark px-1 text-[0.875rem] font-bold leading-none text-white tabular">
                    {inbox.unreadCount > 99 ? '99+' : inbox.unreadCount}
                  </span>
                )}
              </PopoverTrigger>
              <PopoverContent>
                <InboxPanel
                  inbox={inbox}
                  onOpenProfile={(id) => {
                    setNotiOpen(false)
                    navigate(`/profile/${id}`)
                  }}
                  onOpenPost={(noti) => {
                    setNotiOpen(false)
                    inbox.openPost(noti)
                  }}
                />
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Tài khoản quản trị" className="ml-1 grid size-11 place-items-center">
                <Avatar src={user.avatar} name={user.name} />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="border-b border-rule px-3 pb-2 pt-1.5">
                  <p className="truncate font-semibold">{user.name}</p>
                  <p className="truncate text-sm text-muted">{user.email}</p>
                </div>
                <DropdownMenuItem className="mt-1" onSelect={() => navigate('/')}>
                  <ExternalLink /> Xem trang Doc Forum
                </DropdownMenuItem>
                <DropdownMenuItem
                  destructive
                  onSelect={() => {
                    logout()
                    navigate('/admin')
                  }}
                >
                  <LogOut /> Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Các mục quản lý: dải tab gạch chân đỏ, cuộn ngang được trên điện thoại */}
        <nav aria-label="Quản trị" className="overflow-x-auto px-3 sm:px-6 lg:px-8">
          <ul className="flex gap-1">
            {nav.map(({ to, label, short, icon: Icon, count }) => (
              <li key={to} className="shrink-0">
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'hand -mb-[2px] flex min-h-11 items-center gap-2 border-b-[3px] px-3 text-[1.0625rem] no-underline transition-colors hover:text-ink',
                      isActive ? 'border-mark text-ink' : 'border-transparent text-ink-faded'
                    )
                  }
                >
                  <Icon aria-hidden className="size-4" />
                  <span className="max-sm:hidden">{label}</span>
                  <span className="sm:hidden">{short}</span>
                  <Count value={count} />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-10">
        <Outlet />
      </main>
      <PostDetail />
    </div>
  )
}

/* /admin: vào hàng chờ duyệt bài (việc hằng ngày); link cũ /admin?ticket= chuyển sang Quản lý yêu cầu */
 
export function AdminIndex() {
  const [params] = useSearchParams()
  const ticket = params.get('ticket')
  return <Navigate to={ticket ? `/admin/yeu-cau?ticket=${ticket}` : '/admin/duyet-bai'} replace />
}

export default AdminLayout
