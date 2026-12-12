import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { rankingApi } from '~/api'
import DoctorDialog from '~/components/DoctorDialog'
import { CountUp, JCard, Magnitude, ScaleCells, TrackRow, trackNo } from '~/components/doc'
import { Avatar, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/misc'
import { onPostsChanged } from '~/utils/postEvents'

const FEW = 3 // dưới ngưỡng này: điểm chưa đủ tin cậy

// eslint-disable-next-line react-refresh/only-export-components
export const ratingCount = (d) => (d?.ratings || []).filter((r) => typeof r === 'number' && r > 0).length

// Dữ liệu xếp hạng dùng chung cho cột phải, dải mobile và landing
// eslint-disable-next-line react-refresh/only-export-components
export function useRanking() {
  const [data, setData] = useState({ posts: [], doctors: [], users: [] })
  const [status, setStatus] = useState('loading')
  useEffect(() => {
    const load = () =>
      rankingApi
        .get()
        .then((res) => {
          setData({ posts: res.posts || [], doctors: (res.doctors || []).filter((d) => d.rating > 0), users: res.users || [] })
          setStatus('ready')
        })
        .catch((error) => setStatus(error.message))
    load()
    return onPostsChanged(load)
  }, [])
  return { ...data, status }
}

// Một bác sĩ trên tracklist: tên, nơi khám, số lượt đánh giá | điểm + thang 5 ô cố định
export function DoctorRow({ doctor, index, onOpen }) {
  const count = ratingCount(doctor)
  return (
    <TrackRow
      no={trackNo(index)}
      onClick={() => onOpen(doctor)}
      value={
        <span className="flex flex-col items-end" aria-label={`${Number(doctor.rating).toFixed(1)} trên 5 sao`}>
          <span className="font-[family-name:var(--font-hand)] text-[1.375rem] leading-none text-ink">
            <CountUp value={doctor.rating} />
          </span>
          <ScaleCells value={doctor.rating} className="mt-1" />
        </span>
      }
    >
      <span className="block text-[0.9375rem] font-semibold leading-snug">BS. {doctor.doctor}</span>
      <span className="block text-sm text-muted">
        {[doctor.workplace, doctor.city].filter(Boolean).map((place, i) => (
          <span key={place}>
            {i > 0 && ' · '}
            <span className="whitespace-nowrap">{place}</span>
          </span>
        ))}
      </span>
      <span className="block text-sm text-body tabular">
        {count} đánh giá{count < FEW && <span className="text-muted">{' · ít dữ liệu'}</span>}
      </span>
    </TrackRow>
  )
}

function Metric({ value, max, unit }) {
  return (
    <span className="flex min-w-16 items-center justify-end gap-2">
      <span className="text-[0.9375rem] font-semibold">
        {value}
        <span className="sr-only"> {unit}</span>
      </span>
      <Magnitude value={value} max={max} />
    </span>
  )
}

// Cột phải bảng tin: Bảng xếp hạng ba mặt (bác sĩ mặc định)
export function RankingPanel({ ranking }) {
  const [, setParams] = useSearchParams()
  const [doctor, setDoctor] = useState(null)
  const { doctors, posts, users, status } = ranking

  const openPost = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('post', id)
      next.delete('side')
      return next
    })

  const likedPosts = posts.filter((p) => p.likes > 0)
  const writers = users.filter((u) => u.postCount > 0)
  const maxLikes = Math.max(0, ...likedPosts.map((p) => p.likes))
  const maxPosts = Math.max(0, ...writers.map((u) => u.postCount))

  const body = (list, render, empty) => {
    // Skeleton theo đúng dáng một dòng bác sĩ (3 dòng chữ + điểm) để khung không nhảy khi dữ liệu về
    if (status === 'loading')
      return (
        <ol aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-start gap-2.5 border-b border-rule px-1 py-2">
              <Skeleton className="h-5 w-7" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/3" />
              </span>
              <Skeleton className="h-9 w-16" />
            </li>
          ))}
        </ol>
      )
    if (status !== 'ready') return <p className="py-3 text-sm text-muted">Chưa tải được xếp hạng. {status}</p>
    if (!list.length) return <p className="py-3 text-muted">{empty}</p>
    return <ol>{list.map(render)}</ol>
  }

  return (
    <JCard as="section" aria-labelledby="ranking-title" className="p-4 sm:p-5">
      <h2 id="ranking-title" className="hand mb-2 text-[1.75rem] leading-tight text-ink">
        Bảng xếp hạng
      </h2>
      <Tabs defaultValue="doctors">
        <TabsList className="grid grid-cols-3">
          <TabsTrigger value="posts">Bài</TabsTrigger>
          <TabsTrigger value="doctors">Bác sĩ</TabsTrigger>
          <TabsTrigger value="users">Người kể</TabsTrigger>
        </TabsList>
        {/* Ba mặt chồng lên cùng một ô lưới: khung luôn cao bằng mặt dài nhất, đổi tab không co giãn.
            Mặt không chọn dùng visibility:hidden nên không đọc được, không focus được. */}
        <div className="mt-1 grid [&>*]:[grid-area:1/1] [&>[data-state=inactive]]:invisible">
          <TabsContent value="doctors" forceMount>
            {body(doctors.slice(0, 8), (d, i) => <DoctorRow key={d._id} doctor={d} index={i} onOpen={setDoctor} />, 'Chưa có bác sĩ đã xác minh nào được chấm sao.')}
          </TabsContent>
          <TabsContent value="posts" forceMount>
            {body(
              likedPosts.slice(0, 8),
              (p, i) => (
                <TrackRow key={p._id} no={trackNo(i)} onClick={() => openPost(p._id)} value={<Metric value={p.likes} max={maxLikes} unit="lượt thích" />}>
                  <span className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug">{p.title}</span>
                  <span className="text-sm text-muted">{p.author}</span>
                </TrackRow>
              ),
              'Chưa có bài nào được thích.'
            )}
          </TabsContent>
          <TabsContent value="users" forceMount>
            {body(
              writers.slice(0, 8),
              (u, i) => (
                <li key={u._id} className="border-b border-rule">
                  <Link to={`/profile/${u._id}`} className="flex items-center gap-2.5 px-1 py-2 text-body no-underline hover:bg-ink-wash">
                    <span className="w-7 font-[family-name:var(--font-hand)] text-[1.0625rem] text-ink-faded tabular">{trackNo(i)}</span>
                    <Avatar src={u.avatar} name={u.name} className="size-7" />
                    <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{u.name}</span>
                    <Metric value={u.postCount} max={maxPosts} unit="bài" />
                  </Link>
                </li>
              ),
              'Chưa có ai kể trải nghiệm.'
            )}
          </TabsContent>
        </div>
      </Tabs>
      <p className="mt-3 border-t border-rule pt-3 text-sm text-muted">
        Chỉ xếp bác sĩ đã được quản trị viên đối chiếu với nguồn công khai. Điểm là trung bình các lượt chấm trong bài của người bệnh, là trải nghiệm cá nhân, không thay lời khuyên y khoa.
      </p>
      <DoctorDialog doctor={doctor} onClose={() => setDoctor(null)} onOpenPost={openPost} />
    </JCard>
  )
}

// Mobile: dải bác sĩ điểm cao cuộn ngang, đặt trên bảng tin
export function TopDoctorsStrip({ ranking }) {
  const [, setParams] = useSearchParams()
  const [doctor, setDoctor] = useState(null)
  if (ranking.status !== 'ready' || !ranking.doctors.length) return null
  return (
    <section aria-labelledby="strip-title">
      <div className="flex items-baseline justify-between border-b-2 border-ink pb-1">
        <h2 id="strip-title" className="hand text-[1.3125rem] text-ink">
          Bác sĩ điểm cao
        </h2>
        <span className="text-sm text-muted">vuốt ngang</span>
      </div>
      <ol className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        {ranking.doctors.slice(0, 6).map((d) => (
          <li key={d._id} className="w-72 shrink-0 snap-start">
            <button type="button" onClick={() => setDoctor(d)} className="block w-full border-2 border-ink bg-white px-4 py-3 text-left outline outline-1 outline-offset-[-6px] outline-ink">
              <span className="block truncate text-[0.9375rem] font-semibold leading-snug">BS. {d.doctor}</span>
              <span className="block truncate text-sm text-muted">{d.workplace || d.city}</span>
              <span className="mt-2 flex items-center gap-2.5 border-t border-rule pt-2">
                <span className="font-[family-name:var(--font-hand)] text-[1.375rem] leading-none text-ink tabular">{Number(d.rating).toFixed(1)}</span>
                <ScaleCells value={d.rating} />
                <span className="ml-auto text-sm text-muted tabular">
                  {ratingCount(d)} đánh giá{ratingCount(d) < FEW && ' · ít dữ liệu'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <DoctorDialog
        doctor={doctor}
        onClose={() => setDoctor(null)}
        onOpenPost={(id) =>
          setParams((prev) => {
            const next = new URLSearchParams(prev)
            next.set('post', id)
            return next
          })
        }
      />
    </section>
  )
}

// Landing: năm bác sĩ đầu bảng dạng tracklist
export function TopDoctorsList({ ranking, limit = 5 }) {
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState(null)
  if (ranking.status === 'loading') return <Skeleton className="h-64" />
  if (ranking.status !== 'ready' || !ranking.doctors.length)
    return <p className="py-3 text-muted">Chưa có bác sĩ đã xác minh nào được chấm sao. Bảng xếp hạng chỉ gồm bác sĩ quản trị viên đã đối chiếu với nguồn công khai.</p>
  return (
    <>
      <ol>
        {ranking.doctors.slice(0, limit).map((d, i) => (
          <DoctorRow key={d._id} doctor={d} index={i} onOpen={setDoctor} />
        ))}
      </ol>
      <DoctorDialog doctor={doctor} onClose={() => setDoctor(null)} onOpenPost={(id) => navigate(`/forum?post=${id}`)} />
    </>
  )
}
