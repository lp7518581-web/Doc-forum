import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MessagesSquare, PenLine, X } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import FilterBar from '~/components/FilterBar'
import PostList from '~/components/PostList'
import PostFormDialog from '~/components/PostFormDialog'
import AdSlot from '~/components/AdSlot'
import { RankingPanel, TopDoctorsStrip, useRanking } from '~/components/Ranking'
import { Button } from '~/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { POST_KINDS, kindFromParams, setKindParam } from '~/utils/constants'

// Chỉ có Hà Nội nên không còn lọc theo tỉnh / thành
const FILTER_KEYS = ['specialty', 'workplace', 'sort']

// Nút hành động chính: kể trải nghiệm / mở thảo luận theo tab đang xem (khách thì giải thích đăng nhập trước)
// eslint-disable-next-line react-refresh/only-export-components
export function NewPostButton({ className, kind = 'review' }) {
  const { user, askLogin } = useAuth()
  const [composing, setComposing] = useState(false)
  const discussion = kind === 'discussion'
  return (
    <>
      <Button
        size="lg"
        className={className}
        onClick={() =>
          user
            ? setComposing(true)
            : askLogin(discussion ? 'Đăng nhập để mở thảo luận và hỏi kinh nghiệm của cộng đồng.' : 'Đăng nhập để kể trải nghiệm khám của bạn. Bài viết giúp người sau chọn đúng bác sĩ.')
        }
      >
        {discussion ? <MessagesSquare /> : <PenLine />} {discussion ? 'Mở thảo luận' : 'Kể trải nghiệm'}
      </Button>
      <PostFormDialog open={composing} kind={kind} onClose={() => setComposing(false)} />
    </>
  )
}

function Forum() {
  const [params, setParams] = useSearchParams()
  const ranking = useRanking()
  const [count, setCount] = useState(null)
  const query = params.get('q') || ''
  // Hai tab của bảng tin: Thảo luận (mặc định, đứng trước) và Đánh giá bác sĩ (?loai=danh-gia)
  const kind = kindFromParams(params)
  const discussion = kind === 'discussion'

  // Bộ lọc nằm trên URL: giữ được khi tải lại, quay lại, hoặc gửi đường dẫn
  const filters = useMemo(
    () => ({ specialty: params.get('specialty') || '', city: '', workplace: params.get('workplace') || '', sort: params.get('sort') || 'newest' }),
    [params]
  )

  // Đổi bộ lọc không làm đổi tab: ghi rõ tab đang xem (tab Đánh giá có thể chỉ được suy ra từ bộ lọc bệnh viện)
  const setFilters = (next) => {
    const p = setKindParam(new URLSearchParams(params), kindFromParams(params))
    FILTER_KEYS.forEach((k) => {
      const v = next[k]
      if (v && !(k === 'sort' && v === 'newest')) p.set(k, v)
      else p.delete(k)
    })
    setParams(p, { replace: true })
  }

  const resetAll = () => {
    const p = setKindParam(new URLSearchParams(params), kindFromParams(params))
    ;['specialty', 'city', 'workplace', 'q'].forEach((k) => p.delete(k))
    setParams(p, { replace: true })
  }

  const clearQuery = () => {
    const p = new URLSearchParams(params)
    p.delete('q')
    setParams(p, { replace: true })
  }

  const filterPlace = (place) => {
    setFilters({ ...filters, ...place })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const setKind = (value) => {
    const p = setKindParam(new URLSearchParams(params), value)
    setCount(null)
    setParams(p, { replace: true })
  }

  // Bài thảo luận không có nơi khám và điểm: tab này chỉ lọc theo chủ đề (khoa) và sắp xếp
  const effectiveFilters = useMemo(
    () => (discussion ? { ...filters, city: '', workplace: '', sort: filters.sort === 'rated' ? 'newest' : filters.sort } : filters),
    [discussion, filters]
  )

  const onCount = useCallback((n) => setCount(n), [])
  const scope = [effectiveFilters.specialty && `khoa ${effectiveFilters.specialty}`, effectiveFilters.workplace].filter(Boolean).join(' · ')
  const unit = discussion ? 'bài thảo luận' : 'trải nghiệm'

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="min-w-0 flex-[1_1_380px]">
              <h1 className="hand text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Bảng tin</h1>
              <div aria-hidden className="mb-2.5 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
              <p className="text-muted" aria-live="polite">
                {count === 'error' ? 'Chưa tải được bảng tin' : count == null ? `Đang tải ${unit}…` : `${count} ${unit}${scope ? `\u00a0· ${scope}` : ''}`}
              </p>
            </div>
            <NewPostButton className="max-sm:w-full" kind={kind} />
          </div>

          <Tabs value={kind} onValueChange={setKind} className="mb-5">
            <TabsList aria-label="Loại bài">
              {POST_KINDS.map((k) => (
                <TabsTrigger key={k.value} value={k.value}>
                  {k.value === 'review' ? k.label : k.short}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {discussion && <p className="-mt-2 mb-5 max-w-[62ch] text-muted">Hỏi đáp và chia sẻ kinh nghiệm đi khám. Bài thảo luận không chấm sao, mọi người trả lời bằng bình luận.</p>}

          <FilterBar filters={effectiveFilters} kind={kind} onChange={setFilters} onReset={resetAll} />

          {query && (
            <p className="mt-4 flex flex-wrap items-center gap-2">
              Kết quả tìm cho <strong>“{query}”</strong>
              <Button variant="ghost" size="sm" onClick={clearQuery}>
                <X /> Bỏ từ khoá
              </Button>
            </p>
          )}

          {!discussion && (
            <div className="mt-6 lg:hidden">
              <TopDoctorsStrip ranking={ranking} />
            </div>
          )}

          <div className="mt-7">
            <PostList
              filters={effectiveFilters}
              query={query}
              kind={kind}
              onFilterPlace={filterPlace}
              onResetFilters={resetAll}
              emptyAction={<NewPostButton kind={kind} />}
              onCount={onCount}
            />
          </div>

          <AdSlot className="mt-10 lg:hidden" />
        </div>

        <aside className="hidden lg:sticky lg:top-24 lg:grid lg:gap-8">
          <RankingPanel ranking={ranking} />
          <AdSlot />
        </aside>
      </div>
    </AppShell>
  )
}

export default Forum
