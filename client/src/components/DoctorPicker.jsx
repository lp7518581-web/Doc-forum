import { useEffect, useId, useRef, useState } from 'react'
import { Hospital, Search, Stethoscope, UserCheck, UserPlus } from 'lucide-react'
import { doctorApi } from '~/api'
import { VerifiedMark } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Avatar } from '~/components/ui/misc'
import { FieldHint, Input, Label } from '~/components/ui/input'
import { Select, SelectItem } from '~/components/ui/select'
import useFacilities from '~/hooks/useFacilities'
import { newDoctorDraft } from '~/utils/doctorSelection'
import { cn, doctorPhotoClass } from '~/lib/utils'

const OTHER = '__other__'

// Chuyên khoa để hiển thị: tên khoa đúng như Hello Bacsi ghi, không có thì khoa của diễn đàn
const specialtyOf = (d) => (d.specialtyLabels?.length ? d.specialtyLabels.join(', ') : d.specialty || '')

// Một bác sĩ: ảnh, tên + dấu xác minh, nơi làm việc, chuyên khoa. large = thẻ bác sĩ đã chọn
export function DoctorLine({ doctor, large = false }) {
  const specialty = specialtyOf(doctor)
  return (
    <span className="flex items-start gap-3">
      {/* Chưa có ảnh thì hiện chữ cái đầu */}
      <Avatar src={doctor.photoUrl} name={doctor.doctor} className={cn(doctorPhotoClass(doctor), large ? 'size-[72px]' : 'size-14')} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <strong className="font-bold text-ink">BS. {doctor.doctor}</strong>
          {doctor.title && <span className="text-sm text-muted">{doctor.title}</span>}
          <VerifiedMark verified={doctor.verification === 'verified'} />
        </span>
        <span className="mt-1 flex items-start gap-1.5 text-[0.9375rem] text-body">
          <Hospital aria-hidden className="mt-[3px] size-4 shrink-0 text-ink" />
          <span>{doctor.workplace || 'Chưa rõ nơi làm việc'}</span>
        </span>
        <span className="mt-0.5 flex items-start gap-1.5 text-[0.9375rem] text-muted">
          <Stethoscope aria-hidden className="mt-[3px] size-4 shrink-0 text-ink" />
          <span>{specialty || 'Chưa rõ chuyên khoa'}</span>
        </span>
        {doctor.hasAccount && (
          <span className="mt-0.5 flex items-start gap-1.5 text-sm text-ink-faded">
            <UserCheck aria-hidden className="mt-[2px] size-4 shrink-0" />
            <span>Bác sĩ đã có tài khoản trên Doc Forum</span>
          </span>
        )}
      </span>
    </span>
  )
}

// Bài cũ chỉ lưu tên + nơi làm việc của bác sĩ: tải hồ sơ đầy đủ (ảnh, chuyên khoa) để hiển thị
function useDoctorDetails(doctor) {
  const [full, setFull] = useState(null)
  const id = doctor?._id
  const needs = Boolean(id) && doctor.photoUrl === undefined
  useEffect(() => {
    if (!needs) return
    let alive = true
    doctorApi
      .profile(id)
      .then((res) => alive && res?.doctor && setFull(res.doctor))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [id, needs])
  return doctor && full?._id === id ? { ...doctor, ...full } : doctor
}

// Tìm bác sĩ trong danh bạ Hà Nội: ô gõ (combobox), kết quả hiện ngay bên dưới.
// Không truyền onPropose thì không có nút "Thêm bác sĩ mới"
export function DoctorSearch({ onPick, onPropose, initialQuery = '', error, hint }) {
  const ids = { list: useId(), hint: useId() }
  const invalid = Boolean(error)
  const [q, setQ] = useState(initialQuery)
  const [results, setResults] = useState(null)
  const [status, setStatus] = useState('idle')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const searching = Boolean(q.trim())

  useEffect(() => {
    if (!searching) {
      setResults(null)
      setStatus('idle')
      return
    }
    let alive = true
    setStatus('loading')
    const timer = setTimeout(() => {
      doctorApi
        .search({ q: q.trim(), limit: 12 })
        .then((res) => alive && (setResults(res.doctors || []), setStatus('ready'), setActive(0)))
        .catch((error) => alive && (setStatus(error.message || 'Chưa tìm được.'), setResults([])))
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [q, searching])

  const list = results || []
  const onKeyDown = (e) => {
    if (!list.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % list.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i - 1 + list.length) % list.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      onPick(list[active])
    }
  }
  const optionId = (i) => `${ids.list}-${i}`

  return (
    <div>
      <label
        className={cn(
          'flex h-11 items-center gap-2 rounded-[2px] border-[1.5px] bg-white px-3 focus-within:border-2 focus-within:shadow-[inset_0_0_0_1px_var(--color-ink)]',
          invalid ? 'border-mark' : 'border-ink'
        )}
      >
        <Search aria-hidden className="size-5 shrink-0 text-ink" />
        <span className="sr-only">Tìm bác sĩ theo tên hoặc bệnh viện</span>
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={searching}
          aria-controls={ids.list}
          aria-autocomplete="list"
          aria-activedescendant={list.length ? optionId(active) : undefined}
          aria-describedby={ids.hint}
          aria-invalid={invalid || undefined}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Tên bác sĩ hoặc bệnh viện"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
        />
      </label>
      {/* Lỗi hiện ngay dưới ô tìm, thay cho dòng gợi ý */}
      <FieldHint id={ids.hint} error={invalid}>
        {error || hint || 'Gõ không dấu cũng được, VD: an bach mai. Dùng mũi tên lên xuống và Enter để chọn.'}
      </FieldHint>

      {searching && (
        <div className="mt-2 border-2 border-ink bg-white">
          <ul id={ids.list} role="listbox" aria-label="Bác sĩ tìm thấy" className="max-h-80 overflow-y-auto">
            {list.map((d, i) => (
              <li
                key={d._id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(d)}
                onMouseEnter={() => setActive(i)}
                className={cn('cursor-pointer border-b border-rule px-3 py-2.5 last:border-b-0', i === active && 'bg-ink-wash')}
              >
                <DoctorLine doctor={d} />
              </li>
            ))}
          </ul>
          {status === 'loading' && !list.length && <p className="px-3 py-3 text-muted">Đang tìm…</p>}
          {status === 'ready' && !list.length && <p className="px-3 py-3 text-muted">Chưa có bác sĩ nào khớp{q.trim() ? ` “${q.trim()}”` : ''} trong danh bạ Hà Nội.</p>}
          {status !== 'loading' && status !== 'ready' && status !== 'idle' && <p className="px-3 py-3 text-mark">Chưa tìm được: {status}</p>}
          {list.length > 0 && <p className="border-t border-rule px-3 py-1.5 text-sm text-muted">Ảnh, chuyên khoa và nơi làm việc theo danh bạ Hello Bacsi.</p>}
        </div>
      )}

      {onPropose && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[0.9375rem] text-muted">Không có trong danh bạ?</span>
          <Button type="button" variant="outline" size="sm" onClick={() => onPropose(q.trim())}>
            <UserPlus /> Thêm bác sĩ mới
          </Button>
        </div>
      )}
    </div>
  )
}

// Đề xuất bác sĩ chưa có trong danh bạ: họ tên, nơi làm việc (ở Hà Nội)
function NewDoctorForm({ value, onChange, onBack, showErrors }) {
  const ids = { name: useId(), place: useId() }
  const facilities = useFacilities()
  const set = (patch) => onChange({ ...value, ...patch })
  // Danh sách tĩnh dự phòng không có _id: dùng tên làm giá trị
  const placeValue = value.other ? OTHER : value.facilityId || value.facilityName

  return (
    <fieldset className="border-2 border-ink bg-ink-wash/50 p-4">
      <legend className="hand px-1 text-[1.125rem] text-ink">Đề xuất bác sĩ mới</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor={ids.name}>Họ và tên bác sĩ *</Label>
          <Input
            id={ids.name}
            className="mt-1.5"
            maxLength={80}
            value={value.name}
            aria-invalid={showErrors && !value.name.trim()}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="VD: Nguyễn Văn An (không cần ghi BS.)"
          />
        </div>
        <div className="sm:col-span-2">
          <Label id={ids.place}>Bệnh viện / nơi làm việc ở Hà Nội *</Label>
          <Select
            floating={false}
            label="Bệnh viện / nơi làm việc"
            value={placeValue}
            onValueChange={(v) => {
              if (v === OTHER) return set({ other: true, facilityId: '', facilityName: '' })
              const f = facilities.find((x) => (x._id || x.name) === v)
              set({
                other: false,
                facilityId: f?._id || '',
                facilityName: f?.name || ''
              })
            }}
            className="mt-1.5"
          >
            <SelectItem value="">Chọn bệnh viện</SelectItem>
            {facilities.map((f) => (
              <SelectItem key={f._id || f.name} value={f._id || f.name}>
                {f.name}
              </SelectItem>
            ))}
            <SelectItem value={OTHER}>Nơi khác ở Hà Nội, chưa có trong danh sách</SelectItem>
          </Select>
        </div>
        {value.other && (
          <div className="sm:col-span-2">
            <Label htmlFor={`${ids.place}-other`}>Tên nơi khám *</Label>
            <Input
              id={`${ids.place}-other`}
              className="mt-1.5"
              maxLength={120}
              value={value.facilityName}
              aria-invalid={showErrors && value.facilityName.trim().length < 5}
              onChange={(e) => set({ facilityName: e.target.value })}
              placeholder="VD: Phòng khám Đa khoa Hồng Ngọc"
            />
            <FieldHint>Ghi đầy đủ tên như trên biển hiệu. Quản trị viên sẽ thêm nơi này vào danh bạ.</FieldHint>
          </div>
        )}
      </div>
      <p className="mt-4 text-[0.9375rem] text-body">
        Bài của bạn vẫn đăng ngay. Bác sĩ mới hiện nhãn <VerifiedMark verified={false} className="mx-0.5" /> cho tới khi quản trị viên đối chiếu tên và nơi làm việc với một nguồn
        công khai (trang bệnh viện, cổng Sở Y tế).
      </p>
      <Button type="button" variant="ghost" size="sm" className="-ml-3 mt-2" onClick={onBack}>
        Quay lại tìm trong danh bạ
      </Button>
    </fieldset>
  )
}

/**
 * Chọn bác sĩ cho bài đánh giá. value / onChange theo dạng trong utils/doctorSelection.js.
 * error: câu lỗi hiển thị dưới ô (đã qua lượt bấm Đăng bài).
 */
function DoctorPicker({ value, onChange, error }) {
  const ids = { label: useId(), error: useId() }
  const chosen = useDoctorDetails(value?.mode === 'existing' ? value.doctor : null)
  const [searchSeed, setSearchSeed] = useState('')
  const errorNode = error && (
    <FieldHint id={ids.error} error>
      {error}
    </FieldHint>
  )

  let body
  if (value?.mode === 'existing' || value?.mode === 'legacy') {
    const legacy = value.mode === 'legacy'
    body = (
      <div className="flex flex-wrap items-start gap-3 border-2 border-ink bg-white px-4 py-3 outline outline-1 outline-offset-[-6px] outline-ink">
        {/* Màn hẹp: nút Đổi bác sĩ xuống dòng dưới thay vì ép chữ thành cột hẹp */}
        <div className="min-w-0 flex-[1_1_16rem]">
          {legacy ? (
            <>
              <strong className="font-bold text-ink">BS. {value.name}</strong>
              <p className="mt-0.5 text-[0.9375rem] text-muted">
                {[value.workplace, value.city].filter(Boolean).join(' · ') || 'Chưa rõ nơi khám'}. Bài cũ ghi tên tay, chưa gắn với danh bạ: bạn có thể chọn lại bác sĩ.
              </p>
            </>
          ) : (
            <DoctorLine doctor={chosen} large />
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSearchSeed(legacy ? value.name : '')
            onChange(null)
          }}
        >
          {legacy ? 'Chọn trong danh bạ' : 'Đổi bác sĩ'}
        </Button>
      </div>
    )
  } else if (value?.mode === 'new') {
    body = (
      <NewDoctorForm
        value={value}
        onChange={onChange}
        showErrors={Boolean(error)}
        onBack={() => {
          setSearchSeed(value.name)
          onChange(null)
        }}
      />
    )
  } else {
    body = (
      <DoctorSearch
        key={searchSeed}
        initialQuery={searchSeed}
        error={error}
        onPick={(doctor) => onChange({ mode: 'existing', doctor })}
        onPropose={(name) => onChange(newDoctorDraft(/\d/.test(name) ? '' : name))}
      />
    )
  }

  return (
    <div role="group" aria-labelledby={ids.label}>
      <p id={ids.label} className="hand mb-1.5 text-base text-ink-faded">
        Bác sĩ *
      </p>
      {body}
      {value && errorNode}
    </div>
  )
}

export default DoctorPicker
