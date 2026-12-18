import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, Bookmark, Bot, LifeBuoy, LogOut, MessageCircle, Search, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import useInbox from '~/hooks/useInbox'
import { Wordmark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'
import { InboxPanel, FriendsPanel } from '~/components/InboxPanels'
import { Button } from '~/components/ui/button'
import { Avatar, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger } from '~/components/ui/misc'
import { cn } from '~/lib/utils'
import { forumUrl } from '~/utils/constants'

// Ô tìm: trên bảng tin thì lọc ngay khi gõ; ở trang khác thì Enter để sang bảng tin
function SearchBox() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const [value, setValue] = useState(params.get('q') || '')
  const onForum = pathname === '/forum'

  useEffect(() => {
    setValue(params.get('q') || '')
  }, [params])

  const update = (next) => {
    setValue(next)
    if (!onForum) return
    const p = new URLSearchParams(params)
    if (next.trim()) p.set('q', next)
    else p.delete('q')
    setParams(p, { replace: true })
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (!onForum) navigate(forumUrl('review', { q: value.trim() }))
      }}
      className="flex h-[42px] w-full max-w-[460px] items-center gap-2 border-[1.5px] border-ink bg-white px-2.5 focus-within:border-2 focus-within:shadow-[inset_0_0_0_1px_var(--color-ink)]"
    >
      <Search aria-hidden className="size-5 shrink-0 text-ink" />
      <input
        type="search"
        value={value}
        onChange={(e) => update(e.target.value)}
        placeholder="Tìm bác sĩ, bệnh viện, nội dung…"
        aria-label="Tìm bác sĩ, bệnh viện, nội dung"
        className="h-full min-w-0 flex-1 bg-transparent text-base text-body outline-none placeholder:text-muted"
      />
    </form>
  )
}

const iconButton = 'relative grid size-11 place-items-center text-ink transition-colors hover:bg-ink-wash data-[state=open]:bg-ink-wash'

// Ô số đỏ trên nút: chưa đọc
function CountBadge({ count }) {
  if (!count) return null
  return (
    <span aria-hidden className="absolute -right-0.5 top-0 grid h-[22px] min-w-[22px] place-items-center bg-mark px-1 text-[0.875rem] font-bold leading-none text-white tabular">
      {count > 99 ? '99+' : count}
    </span>
  )
}

function SiteHeader({ search = true }) {
  const { user, status, askLogin, logout } = useAuth()
  const navigate = useNavigate()
  const inbox = useInbox()
  const [notiOpen, setNotiOpen] = useState(false)
  const [friendsOpen, setFriendsOpen] = useState(false)

  const openProfile = (id) => {
    setNotiOpen(false)
    setFriendsOpen(false)
    navigate(`/profile/${id}`)
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper">
        <div className="flex h-[72px] items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <Wordmark hideLogoOnDesktop compact={search} />
          <nav aria-label="Chính" className="flex items-center max-sm:hidden">
            {[
              { to: '/forum', label: 'Bảng tin' },
              { to: '/tro-ly', label: 'Trợ lý' },
              { to: '/lien-he', label: 'Liên hệ', count: inbox.contactUnread, hint: 'trả lời mới' }
            ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={item.count ? `${item.label}, ${item.count} ${item.hint}` : undefined}
                  className={({ isActive }) =>
                    cn(
                      'hand flex min-h-11 items-center gap-1.5 whitespace-nowrap px-2 text-[1.125rem] no-underline hover:bg-ink-wash',
                      isActive ? 'text-ink underline decoration-mark decoration-[3px] underline-offset-[10px]' : 'text-ink-faded'
                    )
                  }
                >
                  {item.label}
                  {item.count > 0 && (
                    <span aria-hidden className="grid h-5 min-w-5 place-items-center bg-mark px-1 font-sans text-sm font-bold normal-case leading-none tracking-normal text-white tabular">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </NavLink>
              ))}
          </nav>

          <div className="flex min-w-0 flex-1 justify-center">{search && <SearchBox />}</div>

          {user && (
            <div className="flex items-center">
              <Popover open={friendsOpen} onOpenChange={setFriendsOpen}>
                <PopoverTrigger aria-label={inbox.messageCount ? `Tin nhắn và bạn bè, ${inbox.messageCount} tin chưa đọc` : 'Tin nhắn và bạn bè'} className={iconButton}>
                  <MessageCircle className="size-[22px]" />
                  <CountBadge count={inbox.messageCount} />
                </PopoverTrigger>
                <PopoverContent className="w-[min(340px,calc(100vw-24px))]">
                  <FriendsPanel
                    unread={inbox.unreadMessages}
                    onOpenProfile={openProfile}
                    onChat={(friend) => {
                      setFriendsOpen(false)
                      inbox.openChat(friend)
                    }}
                  />
                </PopoverContent>
              </Popover>

              <Popover
                open={notiOpen}
                onOpenChange={(open) => {
                  setNotiOpen(open)
                  if (open) inbox.refresh()
                }}
              >
                <PopoverTrigger aria-label={inbox.unreadCount ? `Thông báo, ${inbox.unreadCount} chưa đọc` : 'Thông báo'} className={iconButton}>
                  <Bell className="size-[22px]" />
                  <CountBadge count={inbox.unreadCount} />
                </PopoverTrigger>
                <PopoverContent>
                  <InboxPanel
                    inbox={inbox}
                    onOpenProfile={openProfile}
                    onOpenPost={(noti) => {
                      setNotiOpen(false)
                      inbox.openPost(noti)
                    }}
                  />
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownMenuTrigger aria-label="Tài khoản" className="ml-1 grid size-11 place-items-center">
                  <Avatar src={user.avatar} name={user.name} />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <div className="border-b border-rule px-3 pb-2 pt-1.5">
                    <p className="truncate font-semibold">{user.name}</p>
                    <p className="truncate text-sm text-muted">{user.email}</p>
                  </div>
                  <DropdownMenuItem className="mt-1" onSelect={() => navigate(`/profile/${user._id}`)}>
                    <UserRound /> Trang cá nhân
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate('/da-luu')}>
                    <Bookmark /> Bài đã lưu
                  </DropdownMenuItem>
                  {/* Tài khoản bác sĩ: trang theo dõi bài đánh giá về mình, ảnh hồ sơ, mật khẩu */}
                  {user.role === 'doctor' && (
                    <DropdownMenuItem onSelect={() => navigate('/bac-si')}>
                      <Stethoscope /> Trang bác sĩ của tôi
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => navigate('/tro-ly')}>
                    <Bot /> Hỏi trợ lý
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate('/lien-he')}>
                    <LifeBuoy /> Liên hệ quản trị viên{inbox.contactUnread > 0 && <span className="ml-auto text-sm font-bold text-mark tabular">{inbox.contactUnread}</span>}
                  </DropdownMenuItem>
                  {user.isAdmin && (
                    <DropdownMenuItem onSelect={() => navigate('/admin')}>
                      <ShieldCheck /> Quản trị{inbox.adminNewCount > 0 && <span className="ml-auto text-sm font-bold text-mark tabular">{inbox.adminNewCount}</span>}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    destructive
                    onSelect={() => {
                      logout()
                      navigate('/')
                    }}
                  >
                    <LogOut /> Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {!user && status === 'ready' && (
            <Button onClick={() => askLogin()} className="shrink-0">
              Đăng nhập
            </Button>
          )}
        </div>
        {/* Trên điện thoại không có gáy băng: sọc nhãn đỏ ngang ngay dưới thanh trên */}
        <BrandStripe className="-mb-[2px] md:hidden" />
      </header>
    </>
  )
}

export default SiteHeader
