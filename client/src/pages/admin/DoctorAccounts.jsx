import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, Download, Eye, EyeOff, ImageOff, KeyRound, Search } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { ConfirmDialog, EmptyState } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { cn, doctorPhotoClass } from '~/lib/utils'
import { timeAgo } from '~/utils/format'

const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

const FILTERS = [
  { value: 'all', label: 'Tất cả', test: () => true },
  { value: 'temp', label: 'Chưa đổi mật khẩu', test: (a) => a.usesTempPassword },
  { value: 'own', label: 'Đã đổi mật khẩu', test: (a) => !a.usesTempPassword }
]

const copy = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`Đã chép ${label}.`)
  } catch {
    toast.error('Trình duyệt chặn sao chép. Hãy chọn và chép bằng tay.')
  }
}

// Danh sách mật khẩu tạm để trao cho bác sĩ (mở được bằng Excel: có BOM UTF-8)
function downloadCsv(accounts) {
  const rows = accounts.filter((a) => a.tempPassword)
  if (!rows.length) return toast.info('Bác sĩ nào cũng đã tự đổi mật khẩu, không còn mật khẩu tạm.')
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [['Bác sĩ', 'Nơi làm việc', 'Tên đăng nhập', 'Mật khẩu tạm'], ...rows.map((a) => [a.doctor?.doctor, a.doctor?.workplace, a.username, a.tempPassword])]
  const blob = new Blob(['﻿' + lines.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: 'tai-khoan-bac-si.csv' })
  link.click()
  URL.revokeObjectURL(url)
}

function statusText(a) {
  if (a.banned) return 'Đã bị khoá'
  if (a.usesTempPassword) return a.lastLoginAt ? `Chưa đổi mật khẩu · vào ${timeAgo(a.lastLoginAt)}` : 'Chưa đăng nhập lần nào'
  return a.lastLoginAt ? `Đã đổi mật khẩu · vào ${timeAgo(a.lastLoginAt)}` : 'Đã đổi mật khẩu'
}

function CopyButton({ text, label }) {
  return (
    <Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`Chép ${label}`} onClick={() => copy(text, label)}>
      <Copy className="size-4" />
    </Button>
  )
}

function AccountRow({ account: a, reveal, busy, onReset, onRemovePhoto }) {
  const d = a.doctor || {}
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-b border-rule px-1 py-3 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,18rem)_19rem]">
      <Avatar src={d.photoUrl} name={d.doctor} className={cn('size-11', doctorPhotoClass(d))} />
      <div className="min-w-0">
        <p className="truncate font-semibold leading-snug">BS. {d.doctor || 'Hồ sơ không còn'}</p>
        <p className="truncate text-sm text-muted">{d.workplace || 'Chưa rõ nơi làm việc'}</p>
      </div>
      <div className="col-span-2 min-w-0 md:col-span-1">
        <p className="flex items-center gap-1 text-[0.9375rem]">
          <span className="truncate font-semibold tabular text-ink">{a.username}</span>
          <CopyButton text={a.username} label={`tên đăng nhập ${a.username}`} />
        </p>
        {a.tempPassword && (
          <p className="-mt-1 flex items-center gap-1 text-sm text-muted">
            <span className="shrink-0">Mật khẩu tạm:</span>
            <span className="tabular text-body">{reveal ? a.tempPassword : '••••-••••-••••'}</span>
            <CopyButton text={a.tempPassword} label={`mật khẩu tạm của ${a.username}`} />
          </p>
        )}
        <p className={cn('text-sm', a.banned ? 'text-mark' : 'text-muted')}>{statusText(a)}</p>
      </div>
      <div className="col-span-2 flex flex-wrap gap-1 md:col-span-1 md:justify-end">
        <Button variant="outline" size="sm" disabled={busy} onClick={() => onReset(a)}>
          <KeyRound /> Cấp lại mật khẩu
        </Button>
        {d.ownPhoto && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => onRemovePhoto(a)}>
            <ImageOff /> Gỡ ảnh tự đăng
          </Button>
        )}
      </div>
    </li>
  )
}

// Quản trị → Danh bạ → Tài khoản bác sĩ: mỗi bác sĩ có sẵn một tài khoản; trao tên đăng nhập + mật khẩu tạm cho bác sĩ
function DoctorAccounts({ version }) {
  const [accounts, setAccounts] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [issued, setIssued] = useState(null) // { username, tempPassword } vừa cấp

  const refresh = useCallback(
    () =>
      adminApi
        .doctorAccounts()
        .then((res) => (setAccounts(res.accounts || []), setError('')))
        .catch((e) => setError(e.message)),
    []
  )

  useEffect(() => {
    refresh()
  }, [refresh, version])

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, (accounts || []).filter(f.test).length])), [accounts])
  const shown = useMemo(() => {
    const test = FILTERS.find((f) => f.value === filter).test
    const q = plain(query).trim()
    return (accounts || []).filter((a) => test(a) && (!q || plain(`${a.doctor?.doctor} ${a.doctor?.workplace} ${a.username}`).includes(q)))
  }, [accounts, filter, query])

  const reset = async () => {
    setBusy(true)
    try {
      const res = await adminApi.resetDoctorPassword(resetFor._id)
      setIssued(res)
      setResetFor(null)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const removePhoto = async (a) => {
    setBusy(true)
    try {
      const res = await adminApi.removeDoctorPhoto(a.doctor._id)
      toast.success(res.message)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p className="mb-4 max-w-[70ch] text-pretty text-muted">Mỗi bác sĩ trong danh bạ có sẵn một tài khoản. Trao tên đăng nhập và mật khẩu tạm cho bác sĩ; mật khẩu tạm ẩn đi khi bác sĩ tự đổi.</p>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_16rem]">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bác sĩ, bệnh viện hoặc tên đăng nhập" aria-label="Tìm tài khoản bác sĩ" className="pl-9" />
        </div>
        <Button variant="ghost" size="sm" onClick={() => setReveal((v) => !v)} aria-pressed={reveal}>
          {reveal ? <EyeOff /> : <Eye />} {reveal ? 'Ẩn mật khẩu tạm' : 'Hiện mật khẩu tạm'}
        </Button>
        <Button variant="outline" size="sm" disabled={!accounts} onClick={() => downloadCsv(accounts || [])}>
          <Download /> Tải danh sách (CSV)
        </Button>
      </div>

      <Tabs value={filter} onValueChange={setFilter} className="mb-2 max-w-full">
        <TabsList className="overflow-x-auto">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {f.label} {accounts && <span className="tabular">({counts[f.value]})</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {!accounts && !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="mb-2 h-16" />)}
      {error && (
        <EmptyState
          title="Chưa tải được tài khoản"
          action={
            <Button variant="outline" onClick={refresh}>
              Thử lại
            </Button>
          }
        >
          {error}
        </EmptyState>
      )}
      {accounts && !shown.length && (
        <EmptyState title={accounts.length ? 'Không có tài khoản khớp' : 'Chưa có tài khoản bác sĩ'}>
          {accounts.length ? 'Thử từ khoá khác hoặc chọn mục Tất cả.' : 'Tài khoản được tạo tự động cho mỗi bác sĩ đã xác minh trong danh bạ.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <ul className="border-t-2 border-ink">
          {shown.map((a) => (
            <AccountRow key={a._id} account={a} reveal={reveal} busy={busy} onReset={setResetFor} onRemovePhoto={removePhoto} />
          ))}
        </ul>
      )}

      <ConfirmDialog open={Boolean(resetFor)} title="Cấp lại mật khẩu?" confirmLabel="Cấp mật khẩu mới" busy={busy} onConfirm={reset} onClose={() => setResetFor(null)}>
        Mật khẩu hiện tại của {resetFor?.username} sẽ hết dùng được, bác sĩ bị đăng xuất trong vòng một giờ. Bạn sẽ thấy mật khẩu tạm mới để trao cho bác sĩ.
      </ConfirmDialog>

      <Dialog open={Boolean(issued)} onOpenChange={(next) => !next && setIssued(null)}>
        <DialogContent size="sm" className="p-6">
          <DialogTitle>Mật khẩu tạm mới</DialogTitle>
          <DialogDescription className="mt-2">Trao cho bác sĩ. Bác sĩ được nhắc đổi mật khẩu khi đăng nhập.</DialogDescription>
          {issued && (
            <dl className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-y border-rule py-2">
              <dt className="text-sm text-muted">Tên đăng nhập</dt>
              <dd className="font-semibold tabular text-ink">{issued.username}</dd>
              <CopyButton text={issued.username} label="tên đăng nhập" />
              <dt className="text-sm text-muted">Mật khẩu tạm</dt>
              <dd className="font-semibold tabular text-ink">{issued.tempPassword}</dd>
              <CopyButton text={issued.tempPassword} label="mật khẩu tạm" />
            </dl>
          )}
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setIssued(null)}>Xong</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default DoctorAccounts
