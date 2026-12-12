import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, PenLine, Search } from 'lucide-react'
import { postApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import PostFormDialog from '~/components/PostFormDialog'
import { TopDoctorsList, useRanking } from '~/components/Ranking'
import { BrandStripe, JCard, RatingMark, TrackHead, TrackRow } from '~/components/doc'
import { cn } from '~/lib/utils'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/misc'
import { SPECIALTIES } from '~/utils/constants'
import { timeAgo } from '~/utils/format'

const EASE = [0.16, 1, 0.3, 1]

// Bìa minh hoạ khi chưa có bài thật: ghi rõ là ví dụ
const SAMPLE = { _id: 'sample', sample: true, doctor: 'Tên bác sĩ', workplace: 'Bệnh viện', city: 'Hà Nội', rating: 4.5, title: 'Ví dụ: tiêu đề trải nghiệm của bạn' }

// Một bìa băng nhỏ trên kệ ở hero: trượt vào lần lượt, lệch nhau như băng xếp trên kệ
function ShelfTape({ post, index, onOpen }) {
  const reduce = useReducedMotion()
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0.2, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.2 + index * 0.14, ease: EASE }}
      className="w-[min(320px,82vw)] shrink-0 snap-start lg:w-auto"
      style={{ marginLeft: `calc(${index} * var(--stack-step, 0px))` }}
    >
      <JCard interactive={!post.sample}>
        <button type="button" disabled={post.sample} onClick={() => onOpen(post)} className="block w-full text-left disabled:cursor-default">
          <span className="mx-1.5 flex items-center gap-3 border-b-[1.5px] border-ink px-3 pb-2 pt-3">
            <RatingMark value={post.rating} showStars={false} />
            <span className="hand ml-auto text-[0.9375rem] text-ink-faded">{post.sample ? 'Ví dụ minh hoạ' : timeAgo(post.createdAt)}</span>
            <BrandStripe vertical size={18} />
          </span>
          <span className="block px-4 pb-4 pt-3">
            <span className="hand line-clamp-2 block text-[1.3125rem] leading-[1.1] text-ink">{post.title}</span>
            <span className="mt-1.5 block truncate text-[0.9375rem]">
              <strong className="font-bold">BS. {post.doctor}</strong>
              {[post.workplace, post.city].filter(Boolean).map((p) => ` · ${p}`.replace(' ', String.fromCharCode(160)))}
            </span>
          </span>
        </button>
      </JCard>
    </motion.li>
  )
}

const STEPS = [
  { title: 'Đọc tự do', text: 'Mọi bài, bình luận và xếp hạng đều đọc được mà không cần tài khoản.' },
  { title: 'Kể bằng tài khoản Google', text: 'Đăng nhập để kể, thích và bình luận. Tên Google của bạn hiện trên bài bạn viết.' },
  { title: 'Hồ sơ bác sĩ tự tổng hợp', text: 'Điểm và xếp hạng bác sĩ được tính từ chính các bài kể, luôn kèm số lượt đánh giá.' }
]

function Landing() {
  const navigate = useNavigate()
  const { user, askLogin } = useAuth()
  const ranking = useRanking()
  const reduce = useReducedMotion()
  const [posts, setPosts] = useState(null)
  const [query, setQuery] = useState('')
  const [composing, setComposing] = useState(false)

  useEffect(() => {
    postApi
      .list()
      .then((data) => setPosts(Array.isArray(data) ? data : []))
      .catch(() => setPosts([]))
  }, [])

  const shelf = useMemo(() => {
    if (!posts) return null
    const real = posts.filter((p) => p.doctor).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3)
    return real.length ? real : [SAMPLE]
  }, [posts])

  const countBySpecialty = useMemo(() => {
    const map = {}
    ;(posts || []).filter((p) => p.kind !== 'discussion').forEach((p) => p.tags?.forEach((t) => (map[t] = (map[t] || 0) + 1)))
    return map
  }, [posts])

  const openPost = (post) => navigate(`/forum?post=${post._id}`)
  const startPost = () => (user ? setComposing(true) : askLogin('Đăng nhập để kể trải nghiệm khám của bạn. Bài viết giúp người sau chọn đúng bác sĩ.'))
  const fade = (delay) => (reduce ? {} : { initial: { opacity: 0.2, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: EASE } })

  return (
    <AppShell search={false}>
      {/* Hero: câu hỏi viết tay + ô tìm bên trái, kệ bìa băng thật bên phải */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-14 pt-4 lg:grid-cols-12 lg:gap-8 lg:pb-20 lg:pt-10">
        <div className="min-w-0 lg:col-span-7">
          <motion.h1 {...fade(0)} className="hand text-balance text-[2.75rem] leading-[0.98] text-ink sm:text-[3.75rem] xl:text-[4.5rem]">
            Bác sĩ nào, ở&nbsp;đâu, mấy&nbsp;sao?
          </motion.h1>
          <div aria-hidden className="mb-5 mt-3.5 h-1 w-36 bg-ink sm:w-60" />
          <motion.p {...fade(0.06)} className="max-w-[54ch] text-pretty text-[1.125rem] leading-relaxed">
            Người bệnh và người nhà ở Hà Nội kể lại từng lần đi khám với một bác sĩ cụ thể: ở bệnh viện nào, khoa nào, chấm mấy sao. Đọc trước khi bạn đi khám.
          </motion.p>
          <motion.form
            {...fade(0.12)}
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              navigate(query.trim() ? `/forum?q=${encodeURIComponent(query.trim())}` : '/forum')
            }}
            className="mt-7 flex max-w-xl flex-col gap-2 sm:flex-row"
          >
            <label className="flex h-14 flex-1 items-center gap-2 border-2 border-ink bg-white px-3 focus-within:shadow-[inset_0_0_0_1px_var(--color-ink)]">
              <span className="sr-only">Tìm bác sĩ, bệnh viện hoặc chuyên khoa</span>
              <Search aria-hidden className="size-5 shrink-0 text-ink" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên bác sĩ, bệnh viện, chuyên khoa…"
                className="h-full min-w-0 flex-1 bg-transparent text-[1.0625rem] outline-none placeholder:text-muted"
              />
            </label>
            <Button type="submit" size="lg" className="h-14 px-7">
              Tìm bác sĩ
            </Button>
          </motion.form>
          <motion.p {...fade(0.18)} className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-muted">
            <span>Đọc tự do, không cần tài khoản.</span>
            <button type="button" onClick={startPost} className="hand inline-flex min-h-11 items-center gap-1.5 text-[1.0625rem] text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
              Kể trải nghiệm của bạn <ArrowRight className="size-4" />
            </button>
          </motion.p>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <TrackHead as="h2" value={shelf && !shelf[0].sample ? `${shelf.length} băng mới` : null}>
            Mới lên kệ
          </TrackHead>
          {!shelf ? (
            <div className="mt-4 grid gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-32" />
              ))}
            </div>
          ) : (
            <ol className="-mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 [--stack-step:0px] lg:mx-0 lg:grid lg:overflow-visible lg:px-0 lg:[--stack-step:24px]">
              {shelf.map((post, i) => (
                <ShelfTape key={post._id} post={post} index={i} onOpen={openPost} />
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* Chuyên khoa: một hàng nhãn băng, số bài căn phải */}
      <section aria-labelledby="specialty-title" className="pb-14 lg:pb-20">
        <TrackHead
          as="h2"
          value={
            <Link to="/forum" className="inline-flex min-h-11 items-center gap-1.5 text-[1.0625rem]">
              Xem tất cả bài <ArrowRight aria-hidden className="size-4" />
            </Link>
          }
        >
          <span id="specialty-title">Tìm theo chuyên khoa</span>
        </TrackHead>
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {SPECIALTIES.map((s) => {
            const n = countBySpecialty[s] || 0
            return (
              <li key={s}>
                <Link
                  to={`/forum?specialty=${encodeURIComponent(s)}`}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-3 border-[1.5px] bg-white px-3 no-underline transition-colors hover:bg-ink-wash',
                    n ? 'border-ink text-ink' : 'border-rule-strong text-ink-faded'
                  )}
                >
                  <span className="hand text-[1.125rem] leading-none">Khoa {s}</span>
                  {n > 0 && <span className="text-[0.9375rem] text-muted tabular">{n}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Cách hoạt động + Bác sĩ điểm cao */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-8 pb-14 lg:grid-cols-12 lg:pb-20">
        <JCard className="min-w-0 p-5 sm:p-6 lg:col-span-5">
          <h2 className="hand text-balance text-[1.75rem] leading-tight text-ink">Cách Doc Forum hoạt động</h2>
          <ul className="mt-3 border-t-2 border-ink">
            {STEPS.map((s) => (
              <TrackRow key={s.title}>
                <span className="block font-semibold">{s.title}</span>
                <span className="block text-muted">{s.text}</span>
              </TrackRow>
            ))}
          </ul>
        </JCard>
        <JCard className="min-w-0 p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <h2 className="hand text-balance text-[1.75rem] leading-tight text-ink">Bác sĩ điểm cao</h2>
            <span className="text-sm text-muted">kèm số lượt đánh giá</span>
          </div>
          <div className="mt-3 border-t-2 border-ink">
            <TopDoctorsList ranking={ranking} />
          </div>
          <p className="mt-3 text-sm text-muted">Đây là trải nghiệm cá nhân của người bệnh, không thay lời khuyên y khoa.</p>
        </JCard>
      </section>

      {/* Kết trang bằng hành động thật */}
      <JCard className="mb-6 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <BrandStripe vertical size={56} className="mt-1" />
          <div>
            <h2 className="hand text-balance text-[2.25rem] leading-none text-ink sm:text-[2.75rem]">Bạn vừa đi khám?</h2>
            <p className="mt-2 max-w-[52ch]">Kể lại vài dòng: bác sĩ nào, ở đâu, chờ bao lâu, bạn chấm mấy sao. Người sau sẽ chọn đúng hơn nhờ bạn.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={startPost}>
            <PenLine /> Kể trải nghiệm
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/forum" className="no-underline">
              Xem bảng tin
            </Link>
          </Button>
        </div>
      </JCard>

      <PostFormDialog open={composing} onClose={() => setComposing(false)} />
    </AppShell>
  )
}

export default Landing
