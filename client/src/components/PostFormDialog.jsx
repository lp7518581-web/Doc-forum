import { useEffect, useId, useMemo, useState } from 'react'
import { Hospital, MessagesSquare, Star } from 'lucide-react'
import { toast } from 'sonner'
import { postApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import ImageUploader from '~/components/ImageUploader'
import PostBox from '~/components/PostBox'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { FieldHint, Input, Label, Textarea } from '~/components/ui/input'
import { Select, SelectItem } from '~/components/ui/select'
import DoctorPicker from '~/components/DoctorPicker'
import { SPECIALTIES, kindOf } from '~/utils/constants'
import { selectionError, selectionFromPost, selectionPayload, selectionPreview } from '~/utils/doctorSelection'
import { uploadImageToCloudinary } from '~/utils/uploadImage'
import { emitPostChange, emitPostsChanged } from '~/utils/postEvents'
import { cn } from '~/lib/utils'

const RATING_LABELS = { 1: 'Rất tệ', 2: 'Chưa tốt', 3: 'Tạm được', 4: 'Tốt', 5: 'Rất tốt' }
const ratingText = (v) => (v ? `${String(v).replace('.', ',')} sao · ${RATING_LABELS[Math.ceil(v)]}` : 'Chưa chấm (không bắt buộc)')

const fromPost = (post, kind) => ({
  kind: post ? kindOf(post) : kind === 'discussion' ? 'discussion' : 'review',
  title: post?.title || '',
  content: post?.content || '',
  doctor: selectionFromPost(post),
  specialty: post?.tags?.[0] || '',
  rating: Number(post?.rating) || 0,
  imageUrl: post?.imageUrl || ''
})

// Chấm sao 0–5, bước nửa sao: thanh trượt thật (bàn phím, trình đọc màn hình) nằm trên hàng sao vẽ
function StarInput({ value, onChange, labelledBy }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative h-11 w-[220px]">
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => {
            const fill = value >= n ? 100 : value >= n - 0.5 ? 50 : 0
            return (
              <span key={n} className="relative size-10">
                <Star className="absolute inset-0 size-10 text-line-strong" strokeWidth={1.25} />
                <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill}%` }}>
                  <Star className="size-10 fill-ink text-ink" strokeWidth={1.25} />
                </span>
              </span>
            )
          })}
        </div>
        <input
          type="range"
          min={0}
          max={5}
          step={0.5}
          value={value}
          aria-labelledby={labelledBy}
          aria-valuetext={ratingText(value)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      <span className="text-[0.9375rem] text-body">{ratingText(value)}</span>
      {value > 0 && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(0)}>
          Bỏ chấm
        </Button>
      )}
    </div>
  )
}

// Thảo luận đứng trước, cùng thứ tự với tab trên bảng tin
const KIND_OPTIONS = [
  { value: 'discussion', icon: MessagesSquare, title: 'Thảo luận, chia sẻ', text: 'Hỏi cộng đồng hoặc chia sẻ kinh nghiệm. Không chấm sao, mọi người bình luận.' },
  { value: 'review', icon: Hospital, title: 'Đánh giá bác sĩ', text: 'Kể một lần đi khám: bác sĩ nào, ở đâu, chấm mấy sao.' }
]

// Chọn loại bài khi đăng mới (sửa bài thì loại bài giữ nguyên).
// reviewLocked: tài khoản bác sĩ không viết bài đánh giá (tránh xung đột lợi ích)
function KindPicker({ value, onChange, reviewLocked = false }) {
  return (
    <fieldset>
      <legend className="hand mb-1.5 text-[1.0625rem] text-ink">Bạn muốn đăng gì?</legend>
      <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
        {KIND_OPTIONS.map(({ value: v, icon: Icon, title, text }) => {
          const active = value === v
          const locked = reviewLocked && v === 'review'
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={locked}
              onClick={() => onChange(v)}
              className={cn(
                'flex items-start gap-3 border-2 px-3.5 py-3 text-left transition-colors',
                active ? 'border-ink bg-ink-wash outline outline-1 outline-offset-[-6px] outline-ink' : 'border-rule-strong bg-white hover:border-ink',
                locked && 'cursor-not-allowed border-dashed bg-paper hover:border-rule-strong'
              )}
            >
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-ink" strokeWidth={1.75} />
              <span>
                <span className="hand block text-[1.125rem] leading-tight text-ink">{title}</span>
                <span className="mt-0.5 block text-sm text-body">{locked ? 'Tài khoản bác sĩ không viết bài đánh giá. Bạn vẫn mở thảo luận và bình luận được.' : text}</span>
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

// Đăng bài mới (post = undefined; kind = loại bài chọn sẵn) hoặc sửa bài của mình
// Một câu giải thích vì sao bài cần duyệt (nhãn do máy chủ gửi về)
const pendingWhy = (flags = []) => {
  const labels = flags.filter((f) => f.code !== 'mode_all').map((f) => f.label.toLowerCase())
  return labels.length ? `Cần xem trước vì: ${labels.join('; ')}. Bạn xem trạng thái ở trang cá nhân.` : 'Bạn xem trạng thái ở trang cá nhân và nhận thông báo khi có kết quả.'
}

function PostFormDialog({ open, onClose, post, kind: initialKind = 'review' }) {
  const { user } = useAuth()
  const ids = { rating: useId() }
  const editing = Boolean(post)
  // Tài khoản bác sĩ đăng mới luôn là bài thảo luận
  const reviewLocked = user?.role === 'doctor' && !post
  const startKind = reviewLocked ? 'discussion' : initialKind
  const [form, setForm] = useState(() => fromPost(post, startKind))
  const [imageFile, setImageFile] = useState(null)
  const [preview, setPreview] = useState(false)
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(fromPost(post, startKind))
      setImageFile(null)
      setPreview(false)
      setTouched(false)
    }
  }, [open, post, startKind])

  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }))
  const discussion = form.kind === 'discussion'
  const errors = {
    title: !form.title.trim() ? (discussion ? 'Hãy đặt tiêu đề cho thảo luận.' : 'Hãy đặt tiêu đề cho trải nghiệm.') : '',
    content: !form.content.trim() ? (discussion ? 'Hãy viết nội dung bạn muốn chia sẻ hoặc hỏi.' : 'Hãy kể lại trải nghiệm của bạn.') : '',
    doctor: discussion ? '' : selectionError(form.doctor)
  }
  const invalid = Boolean(errors.title || errors.content || errors.doctor)

  // Chọn bác sĩ có chuyên khoa mà bài chưa chọn khoa: điền sẵn khoa của bác sĩ
  const setDoctor = (doctor) =>
    setForm((prev) => ({ ...prev, doctor, specialty: prev.specialty || (doctor?.mode === 'existing' && doctor.doctor.specialty) || '' }))

  const localImageUrl = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile])
  useEffect(() => () => localImageUrl && URL.revokeObjectURL(localImageUrl), [localImageUrl])

  const submit = async () => {
    setTouched(true)
    if (invalid) return setPreview(false)
    setSaving(true)
    try {
      const imageUrl = imageFile ? await uploadImageToCloudinary(imageFile) : form.imageUrl
      const common = { kind: form.kind, title: form.title.trim(), content: form.content.trim(), tags: form.specialty ? [form.specialty] : [], imageUrl }
      // Bài thảo luận không gửi bác sĩ, nơi khám, điểm (máy chủ cũng bỏ qua nếu có)
      // Bác sĩ gửi bằng doctorId (có trong danh bạ) hoặc newDoctor (đề xuất mới); máy chủ tự điền nơi khám
      const payload = discussion ? common : { ...common, ...selectionPayload(form.doctor, form.specialty), rating: form.rating }
      if (editing) {
        const updated = await postApi.update(post._id, payload)
        emitPostChange(updated)
        // Bản sửa có thể đưa bài về hàng chờ (thêm số điện thoại, link…) hoặc gửi lại bài bị từ chối
        if (updated?.status === 'pending' && post.status !== 'pending') {
          emitPostsChanged() // bài rời bảng tin công khai: các danh sách tải lại
          toast.success(post.status === 'rejected' ? 'Đã lưu và gửi duyệt lại.' : 'Đã lưu. Bài cần quản trị viên xem lại trước khi hiện tiếp.', { description: pendingWhy(updated.moderation?.flags) })
        } else {
          toast.success('Đã lưu thay đổi.')
        }
      } else {
        const created = await postApi.create(payload)
        emitPostsChanged()
        if (created?.status === 'pending') {
          toast.success('Đã gửi bài, đang chờ quản trị viên duyệt.', { description: pendingWhy(created.flags), duration: 8000 })
        } else {
          toast.success(discussion ? 'Đã mở thảo luận của bạn.' : 'Đã đăng trải nghiệm của bạn.')
        }
      }
      onClose()
    } catch (error) {
      toast.error(`Chưa lưu được bài: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  const previewPost = {
    ...post,
    _id: post?._id || 'preview',
    kind: form.kind,
    title: form.title,
    content: form.content,
    ...(discussion ? {} : selectionPreview(form.doctor)),
    rating: form.rating,
    tags: form.specialty ? [form.specialty] : [],
    imageUrl: localImageUrl || form.imageUrl,
    author: post?.author || { name: user?.name, avatar: user?.avatar },
    likes: post?.likes || [],
    comments: post?.comments || []
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent size="md" sheetOnMobile className="h-[min(900px,calc(100dvh-2rem))] p-0" aria-describedby={undefined}>
        <div className="border-b border-rule px-5 py-4 pr-14 sm:px-7">
          <DialogTitle>{editing ? (discussion ? 'Sửa bài thảo luận' : 'Sửa bài đánh giá') : discussion ? 'Mở thảo luận' : 'Kể trải nghiệm khám'}</DialogTitle>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {preview ? (
            <div>
              <p className="mb-3 text-muted">Bài của bạn sẽ hiện trên bảng tin như thế này.</p>
              <PostBox post={previewPost} preview />
            </div>
          ) : (
            <div className="grid gap-5">
              {!editing && <KindPicker value={form.kind} onChange={set('kind')} reviewLocked={reviewLocked} />}

              {discussion ? (
                <div className="sm:max-w-[calc(50%-0.5rem)]">
                  <Label>Chủ đề (chuyên khoa)</Label>
                  <Select floating={false} label="Chủ đề" value={form.specialty} onValueChange={set('specialty')} className="mt-1.5">
                    <SelectItem value="">Chung, không theo khoa</SelectItem>
                    {SPECIALTIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </Select>
                </div>
              ) : (
                <>
                <DoctorPicker value={form.doctor} onChange={setDoctor} error={touched ? errors.doctor : ''} />

                <div className="sm:max-w-[calc(50%-0.5rem)]">
                  <Label>Chuyên khoa bạn đi khám</Label>
                  <Select floating={false} label="Chuyên khoa" value={form.specialty} onValueChange={set('specialty')} className="mt-1.5">
                    <SelectItem value="">Chưa chọn</SelectItem>
                    {SPECIALTIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label id={ids.rating}>Bạn chấm bác sĩ mấy sao?</Label>
                  <div className="mt-1.5">
                    <StarInput value={form.rating} onChange={set('rating')} labelledBy={ids.rating} />
                  </div>
                </div>
                </>
              )}

              <div>
                <Label htmlFor="pf-title">Tiêu đề *</Label>
                <Input
                  id="pf-title"
                  className="mt-1.5"
                  maxLength={140}
                  value={form.title}
                  aria-invalid={touched && Boolean(errors.title)}
                  onChange={(e) => set('title')(e.target.value)}
                  placeholder={discussion ? 'VD: Đi khám tim lần đầu cần chuẩn bị giấy tờ gì?' : 'VD: Khám tim ở Bạch Mai, bác sĩ giải thích rất kỹ'}
                />
                {touched && errors.title && <FieldHint error>{errors.title}</FieldHint>}
              </div>

              <div>
                <Label htmlFor="pf-content">{discussion ? 'Nội dung *' : 'Lời kể *'}</Label>
                <Textarea
                  id="pf-content"
                  className="mt-1.5 min-h-40"
                  value={form.content}
                  aria-invalid={touched && Boolean(errors.content)}
                  onChange={(e) => set('content')(e.target.value)}
                />
                <FieldHint error={touched && Boolean(errors.content)}>
                  {(touched && errors.content) ||
                    (discussion
                      ? 'Câu hỏi hoặc điều bạn muốn chia sẻ. Đừng nhờ chẩn đoán qua mạng: hãy hỏi kinh nghiệm đi khám của người khác.'
                      : 'Bạn đi khám vì vấn đề gì, bác sĩ khám và tư vấn ra sao, chờ bao lâu, chi phí thế nào.')}
                </FieldHint>
              </div>

              <ImageUploader imageFile={imageFile} setImageFile={setImageFile} existingUrl={form.imageUrl} onRemoveExisting={() => set('imageUrl')('')} />

              <p className="rounded-[2px] bg-ink-wash px-3 py-2.5 text-sm text-body">
                Bài sẽ hiện công khai kèm tên Google <strong>{user?.name}</strong>. Đừng ghi số điện thoại, địa chỉ hay giấy tờ cá nhân.
              </p>
            </div>
          )}
        </div>

        <div className={cn('flex flex-wrap items-center gap-2 border-t border-rule px-5 py-3 sm:px-7')}>
          <Button variant="ghost" onClick={onClose} disabled={saving} className="mr-auto">
            Huỷ
          </Button>
          <Button variant="outline" onClick={() => setPreview((p) => !p)} disabled={saving}>
            {preview ? 'Quay lại sửa' : 'Xem trước'}
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Đăng bài'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default PostFormDialog
