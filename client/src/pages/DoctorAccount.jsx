import { useCallback, useEffect, useId, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bell, Camera, Hospital, ImageOff, KeyRound, Loader2, MessagesSquare, Stethoscope, X } from 'lucide-react'
import { toast } from 'sonner'
import { doctorAccountApi, doctorApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import { EmptyState, JCard, RatingMark, TrackHead, TrackRow, VerifiedMark, trackNo } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { FieldHint, Input, Label } from '~/components/ui/input'
import { Avatar, Skeleton } from '~/components/ui/misc'
import { dayMonthYear } from '~/utils/format'
import { uploadImageToCloudinary } from '~/utils/uploadImage'
import { cn, doctorPhotoClass } from '~/lib/utils'

const MAX_MB = 8
const countOf = (d) => (d?.ratings || []).filter((r) => typeof r === 'number' && r > 0).length
const specialtyOf = (d) => (d.specialtyLabels?.length ? d.specialtyLabels.join(', ') : d.specialty || '')

// Tài khoản bác sĩ làm được gì
function Rules() {
  const rows = [
    { icon: Bell, text: 'Nhận thông báo ngay khi có bài đánh giá mới về bạn được đăng.' },
    { icon: Camera, text: 'Tự cập nhật ảnh hồ sơ. Ảnh này hiện trên mọi bài đánh giá về bạn.' },
    { icon: MessagesSquare, text: 'Đọc mọi bài, mở thảo luận và bình luận. Tên bạn có nhãn “Bác sĩ”.' },
    { icon: X, text: 'Không viết bài đánh giá, kể cả về đồng nghiệp, và không sửa hay xoá được bài người bệnh viết về mình. Bài sai sự thật thì dùng nút Báo cáo trên bài.' }
  ]
  return (
    <ul className="grid gap-2">
      {rows.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-start gap-2.5 text-[0.9375rem] text-body">
          <Icon aria-hidden className="mt-[3px] size-4 shrink-0 text-ink" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  )
}

// Đổi mật khẩu. Còn dùng mật khẩu tạm quản trị viên trao thì mở sẵn và nhắc đổi.
function PasswordCard({ account, onChanged }) {
  const ids = { current: useId(), next: useId(), again: useId() }
  const temp = account?.usesTempPassword
  const [open, setOpen] = useState(Boolean(temp))
  const [form, setForm] = useState({ current: '', next: '', again: '' })
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const errors = {
    current: !form.current ? (temp ? 'Hãy nhập mật khẩu tạm quản trị viên đã trao.' : 'Hãy nhập mật khẩu hiện tại.') : '',
    next: form.next.length < 8 ? 'Mật khẩu mới cần ít nhất 8 ký tự.' : '',
    again: form.again !== form.next ? 'Hai lần nhập chưa khớp.' : ''
  }

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (errors.current || errors.next || errors.again || saving) return
    setSaving(true)
    try {
      const res = await doctorAccountApi.changePassword({ currentPassword: form.current, newPassword: form.next })
      toast.success(res.message)
      setForm({ current: '', next: '', again: '' })
      setTouched(false)
      setOpen(false)
      onChanged()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  const field = (key, label, autoComplete) => (
    <div>
      <Label htmlFor={ids[key]}>{label}</Label>
      <Input
        id={ids[key]}
        type="password"
        className="mt-1.5"
        value={form[key]}
        maxLength={72}
        autoComplete={autoComplete}
        aria-invalid={(touched && Boolean(errors[key])) || undefined}
        onChange={set(key)}
      />
      {touched && errors[key] && <FieldHint error>{errors[key]}</FieldHint>}
    </div>
  )

  return (
    <JCard className="px-5 py-4">
      <p className={cn('hand text-[1.1875rem]', temp ? 'text-mark' : 'text-ink')}>{temp ? 'Bạn đang dùng mật khẩu tạm' : 'Đăng nhập'}</p>
      <p className="mt-1 text-[0.9375rem] text-body">
        Tên đăng nhập: <span className="font-semibold tabular">{account?.username}</span>
      </p>
      {temp && <p className="mt-1 text-[0.9375rem] text-muted">Hãy đặt mật khẩu của riêng bạn.</p>}
      {open ? (
        <form onSubmit={submit} noValidate className="mt-3 grid gap-3">
          {field('current', temp ? 'Mật khẩu tạm' : 'Mật khẩu hiện tại', 'current-password')}
          {field('next', 'Mật khẩu mới', 'new-password')}
          {field('again', 'Nhập lại mật khẩu mới', 'new-password')}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <KeyRound />}
              {saving ? 'Đang lưu…' : 'Đổi mật khẩu'}
            </Button>
            {!temp && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Huỷ
              </Button>
            )}
          </div>
        </form>
      ) : (
        <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setOpen(true)}>
          <KeyRound /> Đổi mật khẩu
        </Button>
      )}
    </JCard>
  )
}

// Ảnh hồ sơ: tải ảnh mới lên kho ảnh rồi lưu; có ảnh tự đăng thì cho dùng lại ảnh Hello Bacsi
function PhotoEditor({ doctor, onChange }) {
  const inputId = useId()
  const [busy, setBusy] = useState('')

  const save = async (photoUrl, label) => {
    setBusy(label)
    try {
      const res = await doctorAccountApi.setPhoto(photoUrl)
      toast.success(res.message)
      onChange(res.doctor)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy('')
    }
  }

  const pick = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast.error('Chỉ nhận tệp ảnh (JPG, PNG, WEBP…).')
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`Ảnh lớn hơn ${MAX_MB} MB, hãy chọn ảnh nhỏ hơn.`)
    setBusy('upload')
    let url
    try {
      url = await uploadImageToCloudinary(file)
    } catch {
      setBusy('')
      return toast.error('Chưa tải được ảnh lên. Hãy thử lại.')
    }
    await save(url, 'upload')
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Avatar src={doctor.photoUrl} name={doctor.doctor} className={cn('size-[148px] border-2 text-[2.5rem]', doctorPhotoClass(doctor))} />
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={Boolean(busy)}
        onChange={(e) => {
          pick(e.target.files[0])
          e.target.value = ''
        }}
      />
      <Button asChild variant="outline" size="sm" className={cn(busy && 'pointer-events-none opacity-60')}>
        <label htmlFor={inputId} className="cursor-pointer">
          {busy === 'upload' ? <Loader2 className="animate-spin" /> : <Camera />}
          {busy === 'upload' ? 'Đang tải ảnh…' : doctor.photoUrl ? 'Đổi ảnh' : 'Thêm ảnh'}
        </label>
      </Button>
      {doctor.ownPhoto && (
        <Button type="button" variant="ghost" size="sm" className="-ml-3" disabled={Boolean(busy)} onClick={() => save('', 'reset')}>
          <ImageOff /> {doctor.sourcePhotoUrl ? 'Dùng lại ảnh Hello Bacsi' : 'Gỡ ảnh'}
        </Button>
      )}
    </div>
  )
}

// Trang của bác sĩ: hồ sơ, ảnh, điểm, các bài đánh giá về mình, mật khẩu
function DoctorHome({ doctor: initial, account, onAccountChanged }) {
  const [doctor, setDoctor] = useState(initial)
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState('')
  const [, setParams] = useSearchParams()

  useEffect(() => setDoctor(initial), [initial])
  useEffect(() => {
    let alive = true
    doctorApi
      .profile(initial._id)
      .then((res) => alive && (setPosts(res.posts || []), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [initial._id])

  const specialty = specialtyOf(doctor)
  const openPost = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('post', id)
      return next
    })

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <JCard className="flex flex-wrap gap-6 px-5 py-5 sm:px-7 sm:py-6">
          <PhotoEditor doctor={doctor} onChange={setDoctor} />
          <div className="min-w-0 flex-[1_1_16rem]">
            <p className="hand text-[2rem] leading-[1.02] text-ink sm:text-[2.375rem]">BS. {doctor.doctor}</p>
            {doctor.title && <p className="mt-1 text-[0.9375rem] text-muted">{doctor.title}</p>}
            <p className="mt-2 flex items-start gap-1.5">
              <Hospital aria-hidden className="mt-[3px] size-[18px] shrink-0 text-ink" />
              <span>{doctor.workplace || 'Chưa rõ nơi làm việc'}</span>
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-muted">
              <Stethoscope aria-hidden className="mt-[3px] size-[18px] shrink-0 text-ink" />
              <span>{specialty || 'Chưa rõ chuyên khoa'}</span>
            </p>
            <VerifiedMark verified={doctor.verification === 'verified'} className="mt-2" />
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t-2 border-ink pt-3">
              <RatingMark value={doctor.rating} size="lg" />
              <span className="text-sm text-muted tabular">
                {countOf(doctor)} lượt chấm{countOf(doctor) > 0 && countOf(doctor) < 3 && ' · ít dữ liệu'}
              </span>
            </div>
            <p className="mt-3 text-sm text-muted">
              Ảnh hiện trên mọi bài đánh giá về bạn. Hãy dùng ảnh chân dung rõ mặt, không chèn chữ hay logo. {doctor.ownPhoto ? 'Đang dùng ảnh bạn tải lên.' : doctor.photoUrl ? 'Đang dùng ảnh từ Hello Bacsi.' : ''}
            </p>
          </div>
        </JCard>

        <TrackHead value={posts ? posts.length : null} className="mt-8">
          Bài đánh giá về bạn
        </TrackHead>
        {!posts && !error && [0, 1, 2].map((i) => <Skeleton key={i} className="mt-2 h-14" />)}
        {error && <p className="py-3 text-muted">Chưa tải được bài đánh giá: {error}</p>}
        {posts?.length === 0 && (
          <EmptyState title="Chưa có bài đánh giá nào" className="mt-4">
            Khi người bệnh kể trải nghiệm khám với bạn, bài sẽ hiện ở đây và bạn nhận được thông báo.
          </EmptyState>
        )}
        {posts?.length > 0 && (
          <ol>
            {posts.map((post, i) => (
              <TrackRow key={post._id} no={trackNo(i)} onClick={() => openPost(String(post._id))} value={<RatingMark value={post.rating} showStars={false} />}>
                <span className="block font-semibold leading-snug">{post.title}</span>
                <span className="text-sm text-muted">
                  {post.author?.name || 'Người dùng'} · {dayMonthYear(post.createdAt)}
                </span>
              </TrackRow>
            ))}
          </ol>
        )}
        <p className="mt-4 text-sm text-muted">Đây là trải nghiệm cá nhân của người bệnh, không thay lời khuyên y khoa. Bạn trả lời được bằng bình luận trên từng bài.</p>
      </div>

      <aside className="grid content-start gap-6 lg:pt-1">
        <PasswordCard account={account} onChanged={onAccountChanged} />
        <div>
          <TrackHead>Tài khoản bác sĩ</TrackHead>
          <div className="mt-3">
            <Rules />
          </div>
        </div>
      </aside>
    </div>
  )
}

function DoctorAccount() {
  const { user, status, askLogin, logout } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const isDoctorUser = user?.role === 'doctor'

  const load = useCallback(() => {
    if (!isDoctorUser) return
    doctorAccountApi
      .get()
      .then((res) => (setData(res), setError('')))
      .catch((e) => setError(e.message))
  }, [isDoctorUser])

  useEffect(() => {
    load()
  }, [load])

  const isDoctor = isDoctorUser && data?.role === 'doctor' && data.doctor

  let body
  if (status !== 'ready' || (isDoctorUser && !data && !error)) {
    body = <Skeleton className="h-72" />
  } else if (!user) {
    body = (
      <EmptyState title="Đăng nhập tài khoản bác sĩ" action={<Button onClick={() => askLogin('Đăng nhập bằng tên đăng nhập và mật khẩu quản trị viên đã trao cho bạn.', 'doctor')}>Đăng nhập</Button>}>
        Mỗi bác sĩ trong danh bạ có sẵn một tài khoản. Chưa nhận được tên đăng nhập? Hãy liên hệ quản trị viên.
      </EmptyState>
    )
  } else if (!isDoctorUser) {
    body = (
      <EmptyState title="Trang này dành cho bác sĩ" action={<Button variant="outline" onClick={logout}>Đăng xuất</Button>}>
        Bạn đang đăng nhập bằng tài khoản Google. Bác sĩ đăng nhập bằng tài khoản riêng do quản trị viên cấp: đăng xuất rồi chọn “Bạn là bác sĩ?” trong hộp đăng nhập.
      </EmptyState>
    )
  } else if (error || !isDoctor) {
    body = (
      <EmptyState title="Chưa tải được tài khoản" action={<Button variant="outline" onClick={load}>Thử lại</Button>}>
        {error || 'Không tìm thấy hồ sơ bác sĩ của tài khoản này. Hãy liên hệ quản trị viên.'}
      </EmptyState>
    )
  } else {
    body = <DoctorHome doctor={data.doctor} account={data.account} onAccountChanged={load} />
  }

  return (
    <AppShell>
      <div className="mb-7 max-w-3xl">
        <h1 className="hand text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Tài khoản bác sĩ</h1>
        <div aria-hidden className="mb-2.5 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
        <p className="text-muted">Theo dõi bài đánh giá về bạn và cập nhật ảnh hồ sơ.</p>
      </div>
      {body}
    </AppShell>
  )
}

export default DoctorAccount
