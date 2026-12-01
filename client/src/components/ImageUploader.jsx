import { useEffect, useId, useMemo, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { FieldHint, Label } from '~/components/ui/input'
import { cn } from '~/lib/utils'

const MAX_MB = 8

// Chọn ảnh minh hoạ: kéo-thả hoặc bấm. existingUrl: ảnh đã có (khi sửa bài).
function ImageUploader({ imageFile, setImageFile, existingUrl, onRemoveExisting }) {
  const inputId = useId()
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const previewUrl = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile])
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl])

  const accept = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Chỉ nhận tệp ảnh (JPG, PNG, WEBP…).')
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Ảnh lớn hơn ${MAX_MB} MB, hãy chọn ảnh nhỏ hơn.`)
    setError('')
    setImageFile(file)
  }

  const shown = previewUrl || existingUrl

  return (
    <div>
      <Label htmlFor={inputId}>Ảnh minh hoạ (không bắt buộc)</Label>
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          accept(e.target.files[0])
          e.target.value = ''
        }}
      />
      {shown ? (
        <div className="mt-1.5 flex flex-wrap items-start gap-4">
          <img src={shown} alt="Ảnh minh hoạ đã chọn" className="h-36 w-48 rounded-[2px] border border-rule object-cover" />
          <div className="grid gap-2">
            <Button asChild variant="outline" size="sm">
              <label htmlFor={inputId}>Đổi ảnh</label>
            </Button>
            <Button variant="ghost" size="sm" className="text-mark" onClick={() => (imageFile ? setImageFile(null) : onRemoveExisting?.())}>
              Bỏ ảnh
            </Button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            accept(e.dataTransfer.files[0])
          }}
          className={cn(
            'mt-1.5 flex cursor-pointer items-center gap-3 rounded-[2px] border border-dashed px-4 py-4 text-[0.9375rem] transition-colors',
            dragging ? 'border-ink bg-ink-wash text-ink' : 'border-rule-strong bg-white text-muted hover:border-ink hover:text-ink'
          )}
        >
          <ImagePlus className="size-5 shrink-0 text-ink" />
          Kéo ảnh vào đây hoặc bấm để chọn từ máy (tối đa {MAX_MB} MB).
        </label>
      )}
      {error && <FieldHint error>{error}</FieldHint>}
    </div>
  )
}

export default ImageUploader
