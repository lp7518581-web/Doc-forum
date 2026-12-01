import { useEffect, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { doctorApi } from '~/api'
import { BrandStripe, RatingMark, SpecialtyTag, TrackHead, TrackRow, trackNo } from '~/components/doc'
import { Dialog, DialogContent } from '~/components/ui/dialog'
import { Skeleton } from '~/components/ui/misc'
import { dayMonthYear } from '~/utils/format'

const countOf = (d) => (d?.ratings || []).filter((r) => typeof r === 'number' && r > 0).length

// Hồ sơ bác sĩ dựng từ bài của cộng đồng: điểm trung bình + danh sách trải nghiệm
function DoctorDialog({ doctor, onClose, onOpenPost }) {
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    if (!doctor?._id) return
    let alive = true
    setStatus('loading')
    doctorApi
      .posts(doctor._id)
      .then((res) => alive && (setPosts(res.posts || []), setStatus('ready')))
      .catch((error) => alive && setStatus(error.message))
    return () => {
      alive = false
    }
  }, [doctor])

  return (
    <Dialog open={Boolean(doctor)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md" sheetOnMobile className="overflow-y-auto p-6 sm:p-8" aria-describedby={undefined}>
        {doctor && (
          <>
            <div className="flex items-start gap-3 pr-12">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="hand text-[2.125rem] leading-[1.05] text-ink">BS. {doctor.doctor}</DialogPrimitive.Title>
                <p className="mt-1">{[doctor.workplace, doctor.city].filter(Boolean).join(' · ') || 'Chưa có nơi làm việc'}</p>
              </div>
              <BrandStripe vertical size={28} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-t-2 border-b-rule border-t-ink py-3">
              <RatingMark value={doctor.rating} size="lg" />
              <span className="text-sm text-muted tabular">trung bình từ {countOf(doctor)} lượt chấm{countOf(doctor) < 3 && ' · ít dữ liệu'}</span>
            </div>

            {doctor.tags?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {doctor.tags.map((t) => (
                  <SpecialtyTag key={t}>{t}</SpecialtyTag>
                ))}
              </div>
            )}

            <TrackHead value={status === 'ready' ? posts.length : null} className="mt-6">
              Trải nghiệm được kể
            </TrackHead>
            {status === 'loading' && [0, 1, 2].map((i) => <Skeleton key={i} className="mt-2 h-12" />)}
            {status !== 'loading' && status !== 'ready' && <p className="py-3 text-muted">Chưa tải được danh sách bài. {status}</p>}
            {status === 'ready' && posts.length === 0 && <p className="py-3 text-muted">Chưa có bài viết nào về bác sĩ này.</p>}
            {status === 'ready' && posts.length > 0 && (
              <ol>
                {posts.map((post, i) => (
                  <TrackRow
                    key={post._id}
                    no={trackNo(i)}
                    onClick={() => {
                      onClose()
                      onOpenPost(String(post._id))
                    }}
                    value={<span className="text-sm text-muted">{dayMonthYear(post.createdAt)}</span>}
                  >
                    <span className="block text-[0.9375rem] font-semibold leading-snug">{post.title}</span>
                    <span className="text-sm text-muted">{post.author?.name}</span>
                  </TrackRow>
                ))}
              </ol>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default DoctorDialog
