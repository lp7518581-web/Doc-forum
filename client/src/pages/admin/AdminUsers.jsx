import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { KeyRound, Lock, LockOpen, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import { EmptyState } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { FieldHint, Label, Textarea } from '~/components/ui/input'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { dayMonthYear, sameId, timeAgo } from '~/utils/format'
import { cn, doctorPhotoClass } from '~/lib/utils'
import { AdminTitle } from './AdminLayout'
import { AdminSearch } from './AdminPosts'

const normalize = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

const TAG = 'hand inline-flex items-center gap-1 border-[1.5px] px-1.5 text-[0.9375rem] leading-5'
// Tên hiện trong hộp khoá: tài khoản bác sĩ không có email thật, dùng tên đăng nhập
const identityOf = (u) => (u?.kind === 'doctor' ? `tài khoản ${u.doctor.username}` : u?.email)

/* Nhãn vai trò / trạng thái cạnh tên */
function RoleTag({ user }) {
  if (user.kind === 'doctor' && user.doctor.retired)
    return <span className={cn(TAG, 'border-pencil text-pencil')}>Đã gỡ</span>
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
            ? `${target?.name} (${identityOf(target)}) sẽ bị đăng xuất và không thể đăng bài, bình luận, thích, nhắn tin hay gửi liên hệ. Bài viết cũ vẫn được giữ.`
            : `${target?.name} (${identityOf(target)}) sẽ dùng lại được mọi chức năng.`}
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

const GROUPS = {
  user: {
    filters: [
      { value: 'all', label: 'Tất cả', test: () => true },
      { value: 'banned', label: 'Đã khoá', test: (u) => u.banned }
    ],
    search: (u) => `${u.name} ${u.email}`,
    placeholder: 'Tìm theo tên hoặc email…'
  },
  admin: {
    filters: [],
    search: (u) => `${u.name} ${u.email}`,
    placeholder: 'Tìm theo tên hoặc email…'
  },
  doctor: {
    filters: [
      { value: 'all', label: 'Tất cả', test: () => true },
      { value: 'temp', label: 'Chưa đổi mật khẩu', test: (u) => !u.doctor.retired && u.doctor.usesTempPassword },
      { value: 'banned', label: 'Đã khoá', test: (u) => u.banned },
      { value: 'retired', label: 'Đã gỡ', test: (u) => u.doctor.retired, hideEmpty: true }
    ],
    search: (u) => `${u.name} ${u.doctor.workplace} ${u.doctor.username}`,
    placeholder: 'Tìm bác sĩ, bệnh viện hoặc tên đăng nhập…'
  }
}

function BanButton({ user, onClick }) {
  if (user.isAdmin) return null
  return user.banned ? (
    <Button variant="ghost" size="sm" onClick={onClick}>
      <LockOpen /> Mở khoá
    </Button>
  ) : (
    <Button variant="ghost" size="sm" className="text-mark hover:bg-mark-wash" onClick={onClick}>
      <Lock /> Khoá
    </Button>
  )
}

function ProfileButton({ user }) {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link to={`/profile/${user._id}`} className="no-underline">
        <UserRound /> Trang cá nhân
      </Link>
    </Button>
  )
}

const USER_COLS = 'lg:grid-cols-[minmax(0,1fr)_110px_80px_80px_300px]'
const DOCTOR_COLS = 'lg:grid-cols-[minmax(0,1fr)_170px_80px_300px]'

function UserRow({ u, me, onBan }) {
  return (
    <li className={cn('grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:items-center', USER_COLS)}>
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
        <ProfileButton user={u} />
        <BanButton user={u} onClick={() => onBan(u)} />
      </div>
    </li>
  )
}

function DoctorRow({ u, onBan }) {
  const d = u.doctor
  const login = d.retired ? 'Không đăng nhập được' : d.lastLoginAt ? timeAgo(d.lastLoginAt) : 'Chưa đăng nhập'
  return (
    <li className={cn('grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:items-center', DOCTOR_COLS)}>
      <div className="flex min-w-0 items-center gap-3">
        <Avatar src={d.photoUrl || u.avatar} name={u.name} className={doctorPhotoClass(d)} />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-body">BS. {u.name}</span>
            <RoleTag user={u} />
            {!d.retired && d.usesTempPassword && <span className={cn(TAG, 'border-ink-faded text-ink-faded')}>Mật khẩu tạm</span>}
          </span>
          {d.workplace && <span className="block truncate text-sm text-muted">{d.workplace}</span>}
          <span className="block truncate text-sm tabular text-ink-faded">{d.username}</span>
          {u.banned && u.banReason && <span className="block truncate text-sm text-mark">Lý do khoá: {u.banReason}</span>}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-3 text-sm text-muted tabular lg:contents">
        <span>
          <span className="lg:hidden">Đăng nhập: </span>
          {login}
        </span>
        <span className="lg:text-right lg:text-body">
          {u.postCount}
          <span className="lg:hidden"> bài viết</span>
        </span>
      </div>
      <div className="-ml-3 flex flex-wrap gap-1 lg:ml-0 lg:flex-nowrap lg:justify-end">
        <ProfileButton user={u} />
        {/* Tài khoản đã gỡ không đăng nhập được nữa: không cần khoá */}
        {!d.retired && <BanButton user={u} onClick={() => onBan(u)} />}
      </div>
    </li>
  )
}

// Ba nhóm tài khoản, mỗi nhóm một tab: thành viên thường, bác sĩ (tài khoản tự tạo), quản trị viên (ADMIN_EMAILS)
const groupOf = (u) => (u.kind === 'doctor' ? 'doctor' : u.isAdmin ? 'admin' : 'user')
const GROUP_PARAM = { doctor: 'bac-si', admin: 'quan-tri' }
const GROUP_PARAM_TO_KEY = { 'bac-si': 'doctor', 'quan-tri': 'admin' }
const GROUP_NOUN = { user: 'người dùng', doctor: 'tài khoản bác sĩ', admin: 'quản trị viên' }

function AdminUsers() {
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const group = GROUP_PARAM_TO_KEY[params.get('nhom')] || 'user'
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

  const switchGroup = (next) => {
    setFilter('all')
    setQuery('')
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (GROUP_PARAM[next]) p.set('nhom', GROUP_PARAM[next])
        else p.delete('nhom')
        return p
      },
      { replace: true }
    )
  }

  const config = GROUPS[group]
  const inGroup = useMemo(() => (users || []).filter((u) => groupOf(u) === group), [users, group])
  const groupCounts = useMemo(() => {
    const c = { user: 0, doctor: 0, admin: 0 }
    for (const u of users || []) c[groupOf(u)] += 1
    return c
  }, [users])
  const counts = useMemo(() => Object.fromEntries(config.filters.map((f) => [f.value, inGroup.filter(f.test).length])), [config, inGroup])
  const banned = inGroup.filter((u) => u.banned).length

  const visible = useMemo(() => {
    const test = config.filters.find((f) => f.value === filter)?.test || (() => true)
    const q = normalize(query.trim())
    return inGroup.filter((u) => test(u) && (!q || normalize(config.search(u)).includes(q)))
  }, [inGroup, config, query, filter])

  const isDoctor = group === 'doctor'

  return (
    <>
      <AdminTitle title="Quản lý người dùng">
        {users
          ? `${groupCounts[group]} ${GROUP_NOUN[group]}${banned ? `\u00a0· ${banned} đang bị khoá` : ''}`
          : 'Đang tải người dùng…'}
      </AdminTitle>

      <Tabs value={group} onValueChange={switchGroup} className="mb-5 max-w-full">
        <TabsList className="overflow-x-auto">
          <TabsTrigger value="user">
            <UserRound aria-hidden className="size-4" /> Người dùng{users && <span className="tabular"> ({groupCounts.user})</span>}
          </TabsTrigger>
          <TabsTrigger value="doctor">
            <Stethoscope aria-hidden className="size-4" /> Bác sĩ{users && <span className="tabular"> ({groupCounts.doctor})</span>}
          </TabsTrigger>
          <TabsTrigger value="admin">
            <ShieldCheck aria-hidden className="size-4" /> Quản trị viên{users && <span className="tabular"> ({groupCounts.admin})</span>}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <AdminSearch value={query} onChange={setQuery} placeholder={config.placeholder} />
        {config.filters.length > 0 && <div className="flex flex-wrap gap-1" role="group" aria-label="Lọc">
          {config.filters
            .filter((f) => !f.hideEmpty || counts[f.value] > 0 || filter === f.value)
            .map((f) => (
              <Button key={f.value} size="sm" variant={filter === f.value ? 'default' : 'ghost'} aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label}
                {users && <span className="tabular"> ({counts[f.value]})</span>}
              </Button>
            ))}
        </div>}
      </div>

      {isDoctor && (
        <p className="mb-4 text-[0.9375rem] text-muted">
          Tài khoản tự tạo cho mỗi bác sĩ trong danh bạ. Tên đăng nhập và mật khẩu tạm ở{' '}
          <Link to="/admin/danh-ba?muc=tai-khoan" className="inline-flex items-center gap-1 font-semibold text-ink">
            <KeyRound aria-hidden className="size-4" /> Danh bạ → Tài khoản bác sĩ
          </Link>
          .
        </p>
      )}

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
        <EmptyState title={isDoctor ? 'Không tìm thấy tài khoản bác sĩ' : group === 'admin' ? 'Không tìm thấy quản trị viên' : 'Không tìm thấy người dùng'}>
          {query ? 'Thử từ khoá khác.' : group === 'admin' ? 'Quản trị viên là các email trong ADMIN_EMAILS (server/.env), hiện ở đây sau lần đăng nhập đầu tiên.' : 'Không có ai trong mục này.'}
        </EmptyState>
      ) : (
        <div className="border-2 border-ink bg-white">
          {isDoctor ? (
            <div className={cn('hand hidden gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid', DOCTOR_COLS)}>
              <span>Bác sĩ</span>
              <span>Đăng nhập gần nhất</span>
              <span className="text-right">Bài viết</span>
              <span className="text-right">Thao tác</span>
            </div>
          ) : (
            <div className={cn('hand hidden gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid', USER_COLS)}>
              <span>{group === 'admin' ? 'Quản trị viên' : 'Người dùng'}</span>
              <span>Tham gia</span>
              <span className="text-right">Bài viết</span>
              <span className="text-right">Bạn bè</span>
              <span className="text-right">Thao tác</span>
            </div>
          )}
          <ul>{visible.map((u) => (isDoctor ? <DoctorRow key={u._id} u={u} onBan={setTarget} /> : <UserRow key={u._id} u={u} me={me} onBan={setTarget} />))}</ul>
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
