import { useEffect, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ExternalLink, UserCheck } from 'lucide-react'
import { doctorApi } from '~/api'
import { BrandStripe, RatingMark, SpecialtyTag, TrackHead, TrackRow, VerifiedMark, trackNo } from '~/components/doc'
import { Dialog, DialogContent } from '~/components/ui/dialog'
import { Avatar, Skeleton } from '~/components/ui/misc'
import { doctorPhotoClass } from '~/lib/utils'
import { dayMonthYear } from '~/utils/format'

const countOf = (d) => (d?.ratings || []).filter((r) => typeof r === 'number' && r > 0).length
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/* Hồ sơ bác sĩ trong danh bạ: trạng thái xác minh + nguồn đối chiếu, điểm trung bình, các trải nghiệm.
   doctor: ít nhất { _id }; phần còn lại (tên, nơi làm việc) hiện ngay trong lúc tải hồ sơ đầy đủ. */
function DoctorDialog({ doctor, onClose, onOpenPost }) {
  const [profile, setProfile] = useState(null)
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    if (!doctor?._id) return
    let alive = true
    setStatus('loading')
    setProfile(null)
    doctorApi
      .profile(doctor._id)
      .then((res) => alive && (setProfile(res.doctor), setPosts(res.posts || []), setStatus('ready')))
      .catch((error) => alive && setStatus(error.message || 'Lỗi không rõ.'))
    return () => {
      alive = false
    }
  }, [doctor])

  const d = { ...doctor, ...profile }
  const verified = d.verification === 'verified'

  return (
    <Dialog open={Boolean(doctor)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md" sheetOnMobile className="overflow-y-auto p-6 sm:p-8" aria-describedby={undefined}>
        {doctor && (
          <>
            <div className="flex items-start gap-4 pr-12">
              {d.photoUrl && <Avatar src={d.photoUrl} name={d.doctor} className={`size-[88px] shrink-0 border-2 border-ink ${doctorPhotoClass(d)}`} />}
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="hand text-[2.125rem] leading-[1.05] text-ink">BS. {d.doctor}</DialogPrimitive.Title>
                {d.title && <p className="mt-1 text-[0.9375rem] text-muted">{d.title}</p>}
                <p className="mt-1">{[d.workplace, d.city].filter(Boolean).join(' · ') || 'Chưa rõ nơi làm việc'}</p>
              </div>
              <BrandStripe vertical size={28} />
            </div>

            {/* Trạng thái trong danh bạ: luôn nói rõ ai đã kiểm tra gì */}
            {(profile || d.verification) && (
              <div className="mt-3 border-[1.5px] border-rule-strong bg-white px-3 py-2.5 text-[0.9375rem]">
                <VerifiedMark verified={verified} />
                <p className="mt-1 text-body">
                  {verified ? (
                    <>
                      Tên và nơi làm việc đã được đối chiếu với nguồn công khai
                      {/* Một bác sĩ có thể có hồ sơ ở nhiều nguồn (trang bệnh viện, Hello Bacsi) */}
                      {(d.sources?.length ? d.sources : d.sourceUrl ? [{ label: hostOf(d.sourceUrl), url: d.sourceUrl }] : []).map((s, i) => (
                        <span key={s.url}>
                          {i === 0 ? ': ' : ', '}
                          <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all">
                            {s.label || hostOf(s.url)}
                            <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                            <span className="sr-only">(mở tab mới)</span>
                          </a>
                        </span>
                      ))}
                      .
                    </>
                  ) : (
                    'Bác sĩ do người dùng đề xuất hoặc lấy từ bài cũ. Quản trị viên chưa đối chiếu với nguồn công khai, nên chưa có trong bảng xếp hạng.'
                  )}
                </p>
                {d.hasAccount && (
                  <p className="mt-2 flex items-start gap-1.5 border-t border-rule pt-2 text-body">
                    <UserCheck aria-hidden className="mt-[3px] size-4 shrink-0 text-ink" />
                    <span>Bác sĩ đã có tài khoản trên Doc Forum và được báo khi có bài đánh giá mới về mình.{d.ownPhoto && ' Ảnh hồ sơ do bác sĩ tự cập nhật.'}</span>
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-t-2 border-b-rule border-t-ink py-3">
              <RatingMark value={d.rating} size="lg" />
              <span className="text-sm text-muted tabular">
                trung bình từ {countOf(d)} lượt chấm{countOf(d) < 3 && ' · ít dữ liệu'}
              </span>
            </div>

            {d.tags?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {d.tags.map((t) => (
                  <SpecialtyTag key={t}>{t}</SpecialtyTag>
                ))}
              </div>
            )}

            <TrackHead value={status === 'ready' ? posts.length : null} className="mt-6">
              Trải nghiệm được kể
            </TrackHead>
            {status === 'loading' && [0, 1, 2].map((i) => <Skeleton key={i} className="mt-2 h-12" />)}
            {status !== 'loading' && status !== 'ready' && <p className="py-3 text-muted">Chưa tải được hồ sơ bác sĩ. {status}</p>}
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
            <p className="mt-4 text-sm text-muted">Điểm và lời kể là trải nghiệm cá nhân của người bệnh, không thay lời khuyên y khoa.</p>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default DoctorDialog
