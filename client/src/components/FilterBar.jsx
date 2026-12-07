import { X } from 'lucide-react'
import { Select, SelectGroup, SelectItem } from '~/components/ui/select'
import { Button } from '~/components/ui/button'
import { CITIES, SORTS, SPECIALTIES, WORKPLACES_BY_CITY } from '~/utils/constants'

// Dải lọc "hành chính" đầu kệ: lọc tức thì theo khoa, tỉnh, bệnh viện; sắp xếp.
// Nhãn luôn nổi trên viền và ô chưa lọc vẫn ghi giá trị để trạng thái đọc được ngay.
// kind = 'discussion': bài thảo luận không có nơi khám và điểm, chỉ lọc theo chủ đề và sắp xếp
function FilterBar({ filters, kind = 'review', onChange, onReset }) {
  const discussion = kind === 'discussion'
  const set = (field) => (value) => onChange({ ...filters, [field]: value, ...(field === 'city' && { workplace: '' }) })
  const active = filters.specialty || filters.city || filters.workplace
  const cityGroups = filters.city ? [filters.city] : CITIES
  const known = Object.values(WORKPLACES_BY_CITY).flat()

  return (
    <section aria-label="Lọc bài viết" className="border-2 border-ink bg-panel p-4 sm:p-5">
      <div className={discussion ? 'grid grid-cols-2 gap-x-3 gap-y-5 pt-1.5' : 'grid grid-cols-2 gap-x-3 gap-y-5 pt-1.5 md:grid-cols-4'}>
        <Select label={discussion ? 'Chủ đề' : 'Chuyên khoa'} value={filters.specialty} onValueChange={set('specialty')}>
          <SelectItem value="">{discussion ? 'Mọi chủ đề' : 'Tất cả khoa'}</SelectItem>
          {SPECIALTIES.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </Select>
        {!discussion && (
          <>
            <Select label="Tỉnh / thành" value={filters.city} onValueChange={set('city')}>
              <SelectItem value="">Cả nước</SelectItem>
              {CITIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </Select>
            <Select label="Bệnh viện" value={filters.workplace} onValueChange={set('workplace')}>
              <SelectItem value="">Mọi nơi khám</SelectItem>
              {/* Giữ giá trị đang lọc kể cả khi không có trong danh mục (lọc từ một bài viết) */}
              {filters.workplace && !known.includes(filters.workplace) && <SelectItem value={filters.workplace}>{filters.workplace}</SelectItem>}
              {cityGroups.map((city) => (
                <SelectGroup key={city} label={city}>
                  {(WORKPLACES_BY_CITY[city] || []).map((w) => (
                    <SelectItem key={w} value={w}>
                      {w}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </Select>
          </>
        )}
        <Select label="Sắp xếp" value={filters.sort === 'newest' ? '' : filters.sort} onValueChange={(v) => onChange({ ...filters, sort: v || 'newest' })}>
          {SORTS.filter((s) => !(discussion && s.value === 'rated')).map((s) => (
            <SelectItem key={s.value} value={s.value === 'newest' ? '' : s.value}>
              {s.label}
            </SelectItem>
          ))}
        </Select>
      </div>
      {active && (
        <div className="-mb-2 mt-2 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onReset}>
            <X /> Xoá bộ lọc
          </Button>
        </div>
      )}
    </section>
  )
}

export default FilterBar
