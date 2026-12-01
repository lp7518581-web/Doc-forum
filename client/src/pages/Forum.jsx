import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PenLine, X } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import FilterBar from '~/components/FilterBar'
import PostList from '~/components/PostList'
import PostFormDialog from '~/components/PostFormDialog'
import AdSlot from '~/components/AdSlot'
import { RankingPanel, TopDoctorsStrip, useRanking } from '~/components/Ranking'
import { Button } from '~/components/ui/button'

const FILTER_KEYS = ['specialty', 'city', 'workplace', 'sort']

// Nút hành động chính: kể trải nghiệm (khách thì giải thích đăng nhập trước)
// eslint-disable-next-line react-refresh/only-export-components
export function NewPostButton({ className }) {
  const { user, askLogin } = useAuth()
  const [composing, setComposing] = useState(false)
  return (
    <>
      <Button
        size="lg"
        className={className}
        onClick={() => (user ? setComposing(true) : askLogin('Đăng nhập để kể trải nghiệm khám của bạn. Bài viết giúp người sau chọn đúng bác sĩ.'))}
      >
        <PenLine /> Kể trải nghiệm
      </Button>
      <PostFormDialog open={composing} onClose={() => setComposing(false)} />
    </>
  )
}

function Forum() {
  const [params, setParams] = useSearchParams()
  const ranking = useRanking()
  const [count, setCount] = useState(null)
  const query = params.get('q') || ''

  // Bộ lọc nằm trên URL: giữ được khi tải lại, quay lại, hoặc gửi đường dẫn
  const filters = useMemo(
    () => ({ specialty: params.get('specialty') || '', city: params.get('city') || '', workplace: params.get('workplace') || '', sort: params.get('sort') || 'newest' }),
    [params]
  )

  const setFilters = (next) => {
    const p = new URLSearchParams(params)
    FILTER_KEYS.forEach((k) => {
      const v = next[k]
      if (v && !(k === 'sort' && v === 'newest')) p.set(k, v)
      else p.delete(k)
    })
    setParams(p, { replace: true })
  }

  const resetAll = () => {
    const p = new URLSearchParams(params)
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

  const onCount = useCallback((n) => setCount(n), [])
  const scope = [filters.specialty && `khoa ${filters.specialty}`, filters.workplace || filters.city].filter(Boolean).join(' · ')

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="min-w-0 flex-[1_1_380px]">
              <h1 className="hand text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Bảng tin</h1>
              <div aria-hidden className="mb-2.5 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
              <p className="text-muted" aria-live="polite">
                {count === 'error' ? 'Chưa tải được bảng tin' : count == null ? 'Đang tải trải nghiệm…' : `${count} trải nghiệm${scope ? `\u00a0· ${scope}` : ''}`}
              </p>
            </div>
            <NewPostButton className="max-sm:w-full" />
          </div>

          <FilterBar filters={filters} onChange={setFilters} onReset={resetAll} />

          {query && (
            <p className="mt-4 flex flex-wrap items-center gap-2">
              Kết quả tìm cho <strong>“{query}”</strong>
              <Button variant="ghost" size="sm" onClick={clearQuery}>
                <X /> Bỏ từ khoá
              </Button>
            </p>
          )}

          <div className="mt-6 lg:hidden">
            <TopDoctorsStrip ranking={ranking} />
          </div>

          <div className="mt-7">
            <PostList filters={filters} query={query} onFilterPlace={filterPlace} onResetFilters={resetAll} emptyAction={<NewPostButton />} onCount={onCount} />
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
