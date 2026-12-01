import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, LockOpen, ShieldCheck, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import { EmptyState } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { FieldHint, Label, Textarea } from '~/components/ui/input'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { dayMonthYear, sameId } from '~/utils/format'
import { AdminTitle } from './AdminLayout'
import { AdminSearch } from './AdminPosts'

const normalize = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

/* Nhãn vai trò / trạng thái cạnh tên */
function RoleTag({ user }) {
  if (user.isAdmin)
    return (
      <span className="hand inline-flex items-center gap-1 border-[1.5px] border-ink px-1.5 text-[0.9375rem] leading-5 text-ink">
        <ShieldCheck aria-hidden className="size-3.5" /> Quản trị viên
      </span>
    )
  if (user.banned)
    return (
      <span className="hand inline-flex items-center gap-1 border-[1.5px] border-mark bg-mark-wash px-1.5 text-[0.9375rem] leading-5 text-mark">
        <Lock aria-hidden className="size-3.5" /> Đã khoá
      </span>
    )
  return null
}

/* Hộp khoá / mở khoá tài khoản */
function BanDialog({ target, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const banning = target && !target.banned

  const confirm = async () => {
    setBusy(true)
    try {
      const res = await adminApi.setBanned(target._id, banning, reason.trim())
      toast.success(res.message)
      onDone(target._id, banning, reason.trim())
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="sm" className="p-6" hideClose>
        <DialogTitle>{banning ? 'Khoá tài khoản này?' : 'Mở khoá tài khoản?'}</DialogTitle>
        <DialogDescription className="mt-2">
          {banning
            ? `${target?.name} (${target?.email}) sẽ bị đăng xuất và không thể đăng bài, bình luận, thích, nhắn tin hay gửi liên hệ. Bài viết cũ vẫn được giữ.`
            : `${target?.name} (${target?.email}) sẽ dùng lại được mọi chức năng.`}
        </DialogDescription>
        {banning && (
          <div className="mt-4">
            <Label htmlFor="ban-reason">Lý do khoá (ghi chú nội bộ)</Label>
            <Textarea id="ban-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Ví dụ: đăng nội dung xúc phạm nhiều lần" className="mt-1.5 min-h-20" />
            <FieldHint>Chỉ quản trị viên thấy ghi chú này.</FieldHint>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button variant={banning ? 'destructive' : 'default'} onClick={confirm} disabled={busy}>
            {banning ? <Lock /> : <LockOpen />} {busy ? 'Đang lưu…' : banning ? 'Khoá tài khoản' : 'Mở khoá'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AdminUsers() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [target, setTarget] = useState(null)

  useEffect(() => {
    let alive = true
    adminApi
      .users()
      .then((res) => alive && (setUsers(res.users || []), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [reload])

  const counts = useMemo(
    () => ({
      all: users?.length || 0,
      admin: users?.filter((u) => u.isAdmin).length || 0,
      banned: users?.filter((u) => u.banned).length || 0
    }),
    [users]
  )

  const visible = useMemo(() => {
    if (!users) return []
    const q = normalize(query.trim())
    return users.filter((u) => {
      if (filter === 'admin' && !u.isAdmin) return false
      if (filter === 'banned' && !u.banned) return false
      return !q || normalize(`${u.name} ${u.email}`).includes(q)
    })
  }, [users, query, filter])

  return (
    <>
      <AdminTitle title="Quản lý người dùng">
        {users ? `${counts.all} người dùng${counts.banned ? `\u00a0· ${counts.banned} đang bị khoá` : ''}` : 'Đang tải người dùng…'}
      </AdminTitle>

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <AdminSearch value={query} onChange={setQuery} placeholder="Tìm theo tên hoặc email…" />
        <Tabs value={filter} onValueChange={setFilter} className="max-w-full">
          <TabsList className="overflow-x-auto">
            <TabsTrigger value="all">Tất cả{users && <span className="tabular"> ({counts.all})</span>}</TabsTrigger>
            <TabsTrigger value="admin">Quản trị viên{users && <span className="tabular"> ({counts.admin})</span>}</TabsTrigger>
            <TabsTrigger value="banned">Đã khoá{users && <span className="tabular"> ({counts.banned})</span>}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {error ? (
        <EmptyState title="Chưa tải được người dùng" action={<Button variant="outline" onClick={() => setReload((n) => n + 1)}>Thử lại</Button>}>
          {error}
        </EmptyState>
      ) : !users ? (
        <div className="grid gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState title="Không tìm thấy người dùng">{query ? 'Thử từ khoá khác.' : 'Không có ai trong mục này.'}</EmptyState>
      ) : (
        <div className="border-2 border-ink bg-white">
          <div className="hand hidden grid-cols-[minmax(0,1fr)_110px_80px_80px_300px] gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid">
            <span>Người dùng</span>
            <span>Tham gia</span>
            <span className="text-right">Bài viết</span>
            <span className="text-right">Bạn bè</span>
            <span className="text-right">Thao tác</span>
          </div>
          <ul>
            {visible.map((u) => (
              <li key={u._id} className="grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_110px_80px_80px_300px] lg:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar src={u.avatar} name={u.name} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold text-body">{u.name || 'Người dùng'}</span>
                      <RoleTag user={u} />
                      {sameId(u._id, me?._id) && <span className="text-sm text-muted">(bạn)</span>}
                    </span>
                    <span className="block truncate text-sm text-muted">{u.email}</span>
                    {u.banned && u.banReason && <span className="block truncate text-sm text-mark">Lý do khoá: {u.banReason}</span>}
                  </span>
                </div>
                {/* Điện thoại: một dòng số liệu; màn rộng: ba cột của bảng */}
                <div className="flex flex-wrap gap-x-3 text-sm text-muted tabular lg:contents">
                  <span>
                    <span className="lg:hidden">Tham gia </span>
                    {u.createdAt ? dayMonthYear(u.createdAt) : '—'}
                  </span>
                  <span className="lg:text-right lg:text-body">
                    {u.postCount}
                    <span className="lg:hidden"> bài viết</span>
                  </span>
                  <span className="lg:text-right lg:text-body">
                    {u.friendsCount}
                    <span className="lg:hidden"> bạn bè</span>
                  </span>
                </div>
                <div className="-ml-3 flex flex-wrap gap-1 lg:ml-0 lg:flex-nowrap lg:justify-end">
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/profile/${u._id}`} className="no-underline">
                      <UserRound /> Trang cá nhân
                    </Link>
                  </Button>
                  {!u.isAdmin &&
                    (u.banned ? (
                      <Button variant="ghost" size="sm" onClick={() => setTarget(u)}>
                        <LockOpen /> Mở khoá
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" className="text-mark hover:bg-mark-wash" onClick={() => setTarget(u)}>
                        <Lock /> Khoá
                      </Button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BanDialog
        key={target?._id}
        target={target}
        onClose={() => setTarget(null)}
        onDone={(id, banned, reason) => {
          setTarget(null)
          setUsers((prev) => prev.map((u) => (u._id === id ? { ...u, banned, banReason: banned ? reason : '' } : u)))
        }}
      />
    </>
  )
}

export default AdminUsers
