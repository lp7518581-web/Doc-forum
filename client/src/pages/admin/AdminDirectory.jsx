import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, ExternalLink, GitMerge, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '~/api'
import { ConfirmDialog, EmptyState, RatingMark, VerifiedMark } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { FieldHint, Input, Label } from '~/components/ui/input'
import { Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { Select, SelectItem } from '~/components/ui/select'
import { refreshFacilities } from '~/hooks/useFacilities'
import { CITY, SPECIALTIES } from '~/utils/constants'
import { timeAgo } from '~/utils/format'
import { emitPostsChanged } from '~/utils/postEvents'
import { cn } from '~/lib/utils'
import { AdminSearch } from './AdminPosts'
import { AdminTitle } from './AdminLayout'
import DirectorySources from './DirectorySources'
import DoctorAccounts from './DoctorAccounts'

const normalize = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const ORIGIN = { user: 'Người dùng đề xuất', legacy: 'Từ bài viết cũ', admin: 'Quản trị viên thêm', seed: 'Danh mục gốc', import: 'Nhập từ Hello Bacsi', crawl: 'Đồng bộ từ nguồn công khai' }
const originLabel = (item) => (item.origin === 'crawl' && item.sources?.length ? `Đồng bộ từ ${item.sources.map((s) => s.label).join(', ')}` : ORIGIN[item.origin] || 'Không rõ nguồn gốc')
const originText = (item) => [originLabel(item), item.proposedBy?.name, item.createdAt && timeAgo(item.createdAt)].filter(Boolean).join(' · ')
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// Ba ô lọc trạng thái dùng chung cho bác sĩ và bệnh viện
function StatusTabs({ value, onChange, items }) {
  const count = (v) => (v === 'all' ? items.length : items.filter((x) => x.verification === v).length)
  return (
    <Tabs value={value} onValueChange={onChange} className="max-w-full">
      <TabsList className="overflow-x-auto">
        <TabsTrigger value="pending">
          Chờ xác minh <span className="tabular">({count('pending')})</span>
        </TabsTrigger>
        <TabsTrigger value="verified">
          Đã xác minh <span className="tabular">({count('verified')})</span>
        </TabsTrigger>
        <TabsTrigger value="all">
          Tất cả <span className="tabular">({count('all')})</span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

function SourceLink({ url }) {
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sm">
      Nguồn: {hostOf(url)}
      <ExternalLink aria-hidden className="size-3.5" />
      <span className="sr-only">(mở tab mới)</span>
    </a>
  )
}

/* Thêm / sửa / xác minh bác sĩ. mode: create | edit | verify */
function DoctorEditor({ state, facilities, onClose, onSaved }) {
  const doctor = state?.doctor
  const mode = state?.mode
  const [form, setForm] = useState({ name: '', facilityId: '', specialty: '', sourceUrl: '' })
  const [busy, setBusy] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!state) return
    const facility = facilities.find((f) => f._id === doctor?.facilityId)
    setForm({
      name: doctor?.doctor || '',
      facilityId: facility?._id || '',
      specialty: doctor?.specialty || '',
      sourceUrl: doctor?.sourceUrl || ''
    })
    setTouched(false)
  }, [state, doctor, facilities])

  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }))
  // Chỉ phục vụ Hà Nội
  const inCity = facilities.filter((f) => f.city === CITY)
  const needSource = mode !== 'edit' || doctor?.verification === 'verified'
  const errors = {
    name: form.name.trim().split(/\s+/).filter(Boolean).length < 2 ? 'Ghi đủ họ và tên.' : '',
    facilityId: !form.facilityId ? 'Chọn nơi làm việc.' : '',
    sourceUrl: needSource && !/^https?:\/\/\S+\.\S+/.test(form.sourceUrl.trim()) ? 'Dán đường dẫn nguồn công khai (bắt đầu bằng https://).' : ''
  }
  const invalid = Object.values(errors).some(Boolean)
  const googleQuery = `https://www.google.com/search?q=${encodeURIComponent(`"${form.name.trim()}" ${inCity.find((f) => f._id === form.facilityId)?.name || doctor?.workplace || ''}`)}`

  const save = async (extra = {}) => {
    setTouched(true)
    if (invalid && !extra.verification) return
    setBusy(true)
    try {
      const body = { name: form.name.trim(), facilityId: form.facilityId, specialty: form.specialty, sourceUrl: form.sourceUrl.trim(), ...extra }
      const res = mode === 'create' ? await adminApi.createDoctor(body) : await adminApi.updateDoctor(doctor._id, mode === 'verify' ? { ...body, verification: 'verified' } : body)
      toast.success(res.message)
      onSaved()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'create' ? 'Thêm bác sĩ vào danh bạ' : mode === 'verify' ? `Xác minh BS. ${doctor?.doctor}` : `Sửa BS. ${doctor?.doctor}`

  return (
    <Dialog open={Boolean(state)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="md" sheetOnMobile className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1.5">
          {mode === 'verify'
            ? 'Tìm một nguồn công khai có tên bác sĩ ở đúng nơi làm việc (trang đội ngũ bác sĩ của bệnh viện, cổng Sở Y tế, báo chính thống), sửa lại thông tin nếu cần, rồi dán đường dẫn nguồn.'
            : mode === 'create'
              ? 'Bác sĩ do quản trị viên thêm phải kèm nguồn công khai nên được xác minh ngay.'
              : 'Đổi tên hoặc nơi làm việc sẽ cập nhật mọi bài viết về bác sĩ này.'}
        </DialogDescription>
        {doctor && mode !== 'create' && (
          <p className="mt-2 text-sm text-muted">
            {originText(doctor)} · {doctor.postCount} bài
          </p>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="dir-name">Họ và tên bác sĩ</Label>
            <Input id="dir-name" className="mt-1.5" maxLength={80} value={form.name} aria-invalid={touched && Boolean(errors.name)} onChange={(e) => set('name')(e.target.value)} />
            {touched && errors.name && <FieldHint error>{errors.name}</FieldHint>}
          </div>
          <div>
            <Label>Nơi làm việc ở Hà Nội</Label>
            <Select floating={false} label="Nơi làm việc" value={form.facilityId} onValueChange={set('facilityId')} className="mt-1.5">
              <SelectItem value="">Chọn bệnh viện</SelectItem>
              {inCity.map((f) => (
                <SelectItem key={f._id} value={f._id}>
                  {f.name}
                  {f.verification !== 'verified' && ' (chờ xác minh)'}
                </SelectItem>
              ))}
            </Select>
            {touched && errors.facilityId && <FieldHint error>{errors.facilityId}</FieldHint>}
          </div>
          <div>
            <Label>Chuyên khoa</Label>
            <Select floating={false} label="Chuyên khoa" value={form.specialty} onValueChange={set('specialty')} className="mt-1.5">
              <SelectItem value="">Chưa rõ</SelectItem>
              {SPECIALTIES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="dir-source">Đường dẫn nguồn đối chiếu{needSource ? '' : ' (không bắt buộc khi chưa xác minh)'}</Label>
            <Input
              id="dir-source"
              type="url"
              inputMode="url"
              className="mt-1.5"
              value={form.sourceUrl}
              aria-invalid={touched && Boolean(errors.sourceUrl)}
              onChange={(e) => set('sourceUrl')(e.target.value)}
              placeholder="https://benhvien…/doi-ngu-bac-si"
            />
            <FieldHint error={touched && Boolean(errors.sourceUrl)}>
              {(touched && errors.sourceUrl) || 'Người đọc thấy tên miền của nguồn này trong hồ sơ bác sĩ.'}{' '}
              {form.name.trim() && (
                <a href={googleQuery} target="_blank" rel="noopener noreferrer">
                  Tìm nguồn trên Google
                </a>
              )}
            </FieldHint>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy} className="mr-auto">
            Huỷ
          </Button>
          {mode === 'edit' && doctor?.verification === 'verified' && (
            <Button variant="outline" onClick={() => save({ verification: 'pending' })} disabled={busy}>
              Chuyển về chờ xác minh
            </Button>
          )}
          <Button onClick={() => save()} disabled={busy}>
            {mode === 'verify' && <BadgeCheck />}
            {busy ? 'Đang lưu…' : mode === 'verify' ? 'Xác minh' : mode === 'create' ? 'Thêm bác sĩ' : 'Lưu thay đổi'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* Thêm / sửa bệnh viện. mode: create | edit */
function FacilityEditor({ state, onClose, onSaved }) {
  const facility = state?.facility
  const [form, setForm] = useState({ name: '', aliases: '', sourceUrl: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setForm({ name: facility?.name || '', aliases: (facility?.aliases || []).join(', '), sourceUrl: facility?.sourceUrl || '' })
  }, [state, facility])

  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }))
  const save = async () => {
    setBusy(true)
    try {
      const body = { name: form.name.trim(), city: CITY, aliases: form.aliases, sourceUrl: form.sourceUrl.trim() }
      const res = state.mode === 'create' ? await adminApi.createFacility(body) : await adminApi.updateFacility(facility._id, body)
      toast.success(res.message)
      onSaved()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(state)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="md" sheetOnMobile className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle>{state?.mode === 'create' ? 'Thêm bệnh viện, phòng khám' : `Sửa ${facility?.name}`}</DialogTitle>
        <DialogDescription className="mt-1.5">
          {state?.mode === 'create' ? 'Chỉ nhận cơ sở ở Hà Nội. Nơi quản trị viên thêm được tính là đã xác minh và hiện ngay trong form đăng bài, bộ lọc.' : 'Đổi tên sẽ cập nhật bác sĩ làm ở đây và bài viết về họ.'}
        </DialogDescription>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="fac-name">Tên đầy đủ</Label>
            <Input id="fac-name" className="mt-1.5" maxLength={120} value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="VD: Bệnh viện Tim Hà Nội" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="fac-aliases">Tên gọi tắt</Label>
            <Input id="fac-aliases" className="mt-1.5" value={form.aliases} onChange={(e) => set('aliases')(e.target.value)} placeholder="VD: Tim Hà Nội, BV Tim" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="fac-source">Đường dẫn nguồn (không bắt buộc)</Label>
            <Input id="fac-source" type="url" inputMode="url" className="mt-1.5" value={form.sourceUrl} onChange={(e) => set('sourceUrl')(e.target.value)} placeholder="https://…" />
            <FieldHint>Tên gọi tắt cách nhau bằng dấu phẩy; dùng để khớp khi người dùng gõ tay tên nơi khám.</FieldHint>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy} className="mr-auto">
            Huỷ
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? 'Đang lưu…' : state?.mode === 'create' ? 'Thêm bệnh viện' : 'Lưu thay đổi'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* Gộp bản ghi trùng: chọn bản ghi đích, mọi bài / bác sĩ chuyển sang đó, bản nguồn bị xoá */
function MergeDialog({ state, doctors, facilities, onClose, onDone }) {
  const kind = state?.kind
  const item = state?.item
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setQuery('')
    setTarget('')
  }, [state])

  const label = (x) => (kind === 'doctor' ? `BS. ${x.doctor}` : x.name)
  const options = useMemo(() => {
    if (!item) return []
    const pool = (kind === 'doctor' ? doctors : facilities).filter((x) => x._id !== item._id)
    const own = new Set(normalize(kind === 'doctor' ? item.doctor : item.name).split(' '))
    const q = normalize(query)
    // Giống tên + cùng tỉnh lên đầu: thường đó chính là bản trùng
    const score = (x) => normalize(kind === 'doctor' ? x.doctor : x.name).split(' ').filter((t) => own.has(t)).length + (x.city === item.city ? 1 : 0)
    return pool
      .filter((x) => !q || normalize([label(x), x.workplace, x.city].join(' ')).includes(q))
      .sort((a, b) => score(b) - score(a))
      .slice(0, 30)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, kind, doctors, facilities, query])

  const chosen = options.find((x) => x._id === target)
  const merge = async () => {
    setBusy(true)
    try {
      const res = kind === 'doctor' ? await adminApi.mergeDoctor(item._id, target) : await adminApi.mergeFacility(item._id, target)
      toast.success(res.message)
      onDone()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(state)} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent size="md" sheetOnMobile className="block max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle>Gộp {item && label(item)} vào…</DialogTitle>
        <DialogDescription className="mt-1.5">
          {kind === 'doctor'
            ? 'Mọi bài viết về bác sĩ này chuyển sang bác sĩ bạn chọn, điểm được tính lại, rồi bản này bị xoá khỏi danh bạ. Không hoàn tác được.'
            : 'Mọi bác sĩ làm ở đây chuyển sang nơi bạn chọn, rồi bản này bị xoá khỏi danh bạ. Không hoàn tác được.'}
        </DialogDescription>
        <label className="mt-4 flex h-11 items-center gap-2 border-[1.5px] border-ink bg-white px-3 focus-within:border-2">
          <Search aria-hidden className="size-5 shrink-0 text-ink" />
          <span className="sr-only">Tìm bản ghi đích</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên" className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
        </label>
        <div role="radiogroup" aria-label="Gộp vào" className="mt-2 max-h-72 overflow-y-auto border-2 border-ink bg-white">
          {options.length === 0 && <p className="px-3 py-3 text-muted">Không có bản ghi nào khớp.</p>}
          {options.map((x) => (
            <button
              key={x._id}
              type="button"
              role="radio"
              aria-checked={x._id === target}
              onClick={() => setTarget(x._id)}
              className={cn('block w-full border-b border-rule px-3 py-2.5 text-left last:border-b-0 hover:bg-ink-wash', x._id === target && 'bg-ink-wash outline outline-2 -outline-offset-2 outline-ink')}
            >
              <span className="flex flex-wrap items-center gap-x-2">
                <strong className="font-semibold text-ink">{label(x)}</strong>
                <VerifiedMark verified={x.verification === 'verified'} />
              </span>
              <span className="block text-sm text-muted">
                {kind === 'doctor' ? `${[x.workplace, x.city].filter(Boolean).join(' · ') || 'Chưa rõ nơi làm việc'} · ${x.postCount} bài` : `${x.city} · ${x.doctorCount} bác sĩ`}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy} className="mr-auto">
            Huỷ
          </Button>
          <Button variant="destructive" onClick={merge} disabled={busy || !chosen}>
            <GitMerge /> {busy ? 'Đang gộp…' : chosen ? `Gộp vào ${label(chosen)}` : 'Chọn bản ghi đích'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Hàng thao tác: nút ghost nhỏ, xoá màu đỏ
function RowActions({ children }) {
  return <div className="-ml-3 flex flex-wrap gap-1 lg:ml-0 lg:justify-end">{children}</div>
}

function AdminDirectory() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const muc = params.get('muc')
  // ?muc=tai-khoan: mở thẳng mục Tài khoản bác sĩ
  const section = muc === 'benh-vien' ? 'facilities' : muc === 'nguon' ? 'sources' : muc === 'tai-khoan' ? 'accounts' : 'doctors'
  const sideSection = section === 'sources' || section === 'accounts'
  // Danh bạ có hàng trăm bác sĩ: hiện từng phần
  const PAGE = 60
  const [shown, setShown] = useState(PAGE)
  // Thông báo "bác sĩ mới được đề xuất" mở thẳng mục Chờ xác minh (?loc=cho-xac-minh)
  const [doctorStatus, setDoctorStatus] = useState(() => (params.get('loc') === 'tat-ca' ? 'all' : 'pending'))
  const [facilityStatus, setFacilityStatus] = useState('pending')
  const [query, setQuery] = useState('')

  const [doctorEdit, setDoctorEdit] = useState(null)
  const [facilityEdit, setFacilityEdit] = useState(null)
  const [merging, setMerging] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    adminApi
      .directory()
      .then((res) => alive && (setData(res), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [reload])

  // Sau mỗi thay đổi: tải lại danh bạ, làm mới danh sách bệnh viện của form / bộ lọc và bảng tin
  const changed = () => {
    setDoctorEdit(null)
    setFacilityEdit(null)
    setMerging(null)
    setRemoving(null)
    setReload((n) => n + 1)
    refreshFacilities()
    emitPostsChanged()
  }

  const setSection = (value) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value === 'facilities') next.set('muc', 'benh-vien')
      else if (value === 'sources') next.set('muc', 'nguon')
      else if (value === 'accounts') next.set('muc', 'tai-khoan')
      else next.delete('muc')
      next.delete('loc')
      return next
    })

  const doctors = data?.doctors || []
  const facilities = data?.facilities || []
  const pendingDoctors = doctors.filter((d) => d.verification !== 'verified').length
  const pendingFacilities = facilities.filter((f) => f.verification !== 'verified').length

  const q = normalize(query)
  const visibleDoctors = doctors.filter(
    (d) =>
      (doctorStatus === 'all' || d.verification === doctorStatus) &&
      (!q || normalize([d.doctor, d.workplace, d.city, d.specialty, d.proposedBy?.name].join(' ')).includes(q))
  )
  const visibleFacilities = facilities.filter(
    (f) => (facilityStatus === 'all' || f.verification === facilityStatus) && (!q || normalize([f.name, f.city, ...(f.aliases || [])].join(' ')).includes(q))
  )

  // Xác minh nhanh bệnh viện người dùng đề xuất (không bắt buộc nguồn)
  const verifyFacility = async (f) => {
    try {
      const res = await adminApi.updateFacility(f._id, { verification: 'verified' })
      toast.success(res.message)
      changed()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const confirmRemove = async () => {
    setBusy(true)
    try {
      const res = removing.kind === 'doctor' ? await adminApi.removeDoctor(removing.item._id) : await adminApi.removeFacility(removing.item._id)
      toast.success(res.message)
      changed()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const summary = data
    ? `${doctors.length} bác sĩ${pendingDoctors ? `\u00a0· ${pendingDoctors} chờ xác minh` : ''}\u00a0· ${facilities.length} bệnh viện, phòng khám${pendingFacilities ? `\u00a0· ${pendingFacilities} chờ xác minh` : ''}`
    : 'Đang tải danh bạ…'

  return (
    <>
      <AdminTitle
        title="Danh bạ bác sĩ"
        action={
          data &&
          !sideSection && (
            <Button onClick={() => (section === 'doctors' ? setDoctorEdit({ mode: 'create' }) : setFacilityEdit({ mode: 'create' }))}>
              <Plus /> {section === 'doctors' ? 'Thêm bác sĩ' : 'Thêm bệnh viện'}
            </Button>
          )
        }
      >
        {summary}. Bác sĩ chỉ vào bảng xếp hạng sau khi được đối chiếu với một nguồn công khai.
      </AdminTitle>

      <Tabs value={section} onValueChange={setSection} className="mb-5 max-w-full">
        <TabsList className="overflow-x-auto">
          <TabsTrigger value="doctors">Bác sĩ</TabsTrigger>
          <TabsTrigger value="facilities">Bệnh viện, phòng khám</TabsTrigger>
          <TabsTrigger value="accounts">Tài khoản bác sĩ</TabsTrigger>
          <TabsTrigger value="sources">Nguồn dữ liệu</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className={cn('mb-4 flex flex-wrap items-center gap-x-6 gap-y-3', sideSection && 'hidden')}>
        <AdminSearch
          value={query}
          onChange={(v) => {
            setQuery(v)
            setShown(PAGE)
          }}
          placeholder={section === 'doctors' ? 'Tìm theo tên, bệnh viện, người đề xuất…' : 'Tìm theo tên, tên gọi tắt…'} />
        {section === 'doctors' ? <StatusTabs
            value={doctorStatus}
            onChange={(v) => {
              setDoctorStatus(v)
              setShown(PAGE)
            }}
            items={doctors}
          /> : <StatusTabs value={facilityStatus} onChange={setFacilityStatus} items={facilities} />}
      </div>

      {section === 'sources' ? (
        <DirectorySources onSynced={changed} />
      ) : section === 'accounts' ? (
        <DoctorAccounts version={reload} />
      ) : error ? (
        <EmptyState title="Chưa tải được danh bạ" action={<Button variant="outline" onClick={() => setReload((n) => n + 1)}>Thử lại</Button>}>
          {error}
        </EmptyState>
      ) : !data ? (
        <div className="grid gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : section === 'doctors' ? (
        visibleDoctors.length === 0 ? (
          <EmptyState title={doctorStatus === 'pending' && !q ? 'Không còn bác sĩ nào chờ xác minh' : 'Không tìm thấy bác sĩ'}>
            {doctorStatus === 'pending' && !q ? 'Khi người dùng đề xuất bác sĩ mới lúc đăng bài, bác sĩ đó hiện ở đây.' : 'Thử từ khoá hoặc bộ lọc khác.'}
          </EmptyState>
        ) : (
          <div className="border-2 border-ink bg-white">
            <div className="hand hidden grid-cols-[minmax(0,1fr)_120px_380px] gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid">
              <span>Bác sĩ</span>
              <span>Bài, điểm</span>
              <span className="text-right">Thao tác</span>
            </div>
            <ul>
              {visibleDoctors.slice(0, shown).map((d) => (
                <li key={d._id} className="grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_120px_380px] lg:items-center">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <strong className="font-semibold text-ink">BS. {d.doctor}</strong>
                      {d.title && <span className="text-sm text-muted">{d.title}</span>}
                      <VerifiedMark verified={d.verification === 'verified'} />
                    </p>
                    <p className="text-[0.9375rem] text-body">
                      {[d.workplace, d.city].filter(Boolean).join(' · ') || <span className="text-mark">Chưa rõ nơi làm việc</span>}
                      {d.specialty && <span className="text-muted">{`\u00a0· Khoa ${d.specialty}`}</span>}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                      <span>{originText(d)}</span>
                      {d.verification === 'verified' && (d.sources?.length ? d.sources.map((s) => <SourceLink key={s.url} url={s.url} />) : <SourceLink url={d.sourceUrl} />)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-1">
                    <span className="text-sm text-body tabular">{d.postCount} bài</span>
                    <RatingMark value={d.rating} showStars={false} />
                  </div>
                  <RowActions>
                    {d.verification !== 'verified' && (
                      <Button variant="ghost" size="sm" onClick={() => setDoctorEdit({ mode: 'verify', doctor: d })}>
                        <BadgeCheck /> Xác minh
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setDoctorEdit({ mode: 'edit', doctor: d })}>
                      <Pencil /> Sửa
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setMerging({ kind: 'doctor', item: d })}>
                      <GitMerge /> Gộp
                    </Button>
                    {d.postCount === 0 && (
                      <Button variant="ghost" size="sm" className="text-mark hover:bg-mark-wash" onClick={() => setRemoving({ kind: 'doctor', item: d })}>
                        <Trash2 /> Xoá
                      </Button>
                    )}
                  </RowActions>
                </li>
              ))}
            </ul>
            {visibleDoctors.length > shown && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink px-4 py-3">
                <span className="text-sm text-muted tabular">
                  Đang hiện {shown} / {visibleDoctors.length} bác sĩ
                </span>
                <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE)}>
                  Hiện thêm {Math.min(PAGE, visibleDoctors.length - shown)} bác sĩ
                </Button>
              </div>
            )}
          </div>
        )
      ) : visibleFacilities.length === 0 ? (
        <EmptyState title={facilityStatus === 'pending' && !q ? 'Không còn nơi khám nào chờ xác minh' : 'Không tìm thấy bệnh viện'}>
          {facilityStatus === 'pending' && !q ? 'Khi người dùng ghi một nơi khám chưa có trong danh sách, nơi đó hiện ở đây.' : 'Thử từ khoá hoặc bộ lọc khác.'}
        </EmptyState>
      ) : (
        <div className="border-2 border-ink bg-white">
          <div className="hand hidden grid-cols-[minmax(0,1fr)_120px_380px] gap-4 border-b-2 border-ink px-4 py-2 text-base text-ink-faded lg:grid">
            <span>Bệnh viện, phòng khám</span>
            <span>Bác sĩ</span>
            <span className="text-right">Thao tác</span>
          </div>
          <ul>
            {visibleFacilities.map((f) => (
              <li key={f._id} className="grid gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_120px_380px] lg:items-center">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <strong className="font-semibold text-ink">{f.name}</strong>
                    <VerifiedMark verified={f.verification === 'verified'} />
                  </p>
                  <p className="text-[0.9375rem] text-body">
                    {f.address || f.city}
                    {f.aliases?.length > 0 && <span className="text-muted">{`\u00a0· còn gọi: ${f.aliases.join(', ')}`}</span>}
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                    <span>{originText(f)}</span>
                    <SourceLink url={f.sourceUrl} />
                  </p>
                </div>
                <span className="text-sm text-body tabular">{f.doctorCount} bác sĩ</span>
                <RowActions>
                  {f.verification !== 'verified' && (
                    <Button variant="ghost" size="sm" onClick={() => verifyFacility(f)}>
                      <BadgeCheck /> Xác minh
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setFacilityEdit({ mode: 'edit', facility: f })}>
                    <Pencil /> Sửa
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setMerging({ kind: 'facility', item: f })}>
                    <GitMerge /> Gộp
                  </Button>
                  {f.doctorCount === 0 && (
                    <Button variant="ghost" size="sm" className="text-mark hover:bg-mark-wash" onClick={() => setRemoving({ kind: 'facility', item: f })}>
                      <Trash2 /> Xoá
                    </Button>
                  )}
                </RowActions>
              </li>
            ))}
          </ul>
        </div>
      )}

      <DoctorEditor state={doctorEdit} facilities={facilities} onClose={() => setDoctorEdit(null)} onSaved={changed} />
      <FacilityEditor state={facilityEdit} onClose={() => setFacilityEdit(null)} onSaved={changed} />
      <MergeDialog state={merging} doctors={doctors} facilities={facilities} onClose={() => setMerging(null)} onDone={changed} />
      <ConfirmDialog
        open={Boolean(removing)}
        title={removing?.kind === 'doctor' ? `Xoá BS. ${removing?.item.doctor}?` : `Xoá ${removing?.item.name}?`}
        confirmLabel="Xoá khỏi danh bạ"
        busy={busy}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      >
        {removing?.kind === 'doctor' ? 'Chưa có bài viết nào về bác sĩ này. Bản ghi sẽ bị xoá khỏi danh bạ.' : 'Không còn bác sĩ nào làm ở đây. Nơi này sẽ bị xoá khỏi danh bạ, form đăng bài và bộ lọc.'}
      </ConfirmDialog>
    </>
  )
}

export default AdminDirectory
