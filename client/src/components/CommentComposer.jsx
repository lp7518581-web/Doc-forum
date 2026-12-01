import { useEffect, useId, useMemo, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/button'
import { Textarea } from '~/components/ui/input'
import { uploadImageToCloudinary } from '~/utils/uploadImage'

// Ô viết bình luận / trả lời, có đính kèm ảnh. onSubmit({ content, imageUrl }) trả Promise.
function CommentComposer({ placeholder, submitLabel, onSubmit, onCancel, autoFocus = false, compact = false }) {
  const fileId = useId()
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [sending, setSending] = useState(false)
  const previewUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl])

  const empty = !text.trim() && !image

  const submit = async (e) => {
    e.preventDefault()
    if (empty || sending) return
    setSending(true)
    try {
      const imageUrl = image ? await uploadImageToCloudinary(image) : ''
      await onSubmit({ content: text.trim(), imageUrl })
      setText('')
      setImage(null)
    } catch (error) {
      toast.error(`Chưa gửi được: ${error.message}`)
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <Textarea
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={compact ? 'min-h-20' : 'min-h-28'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
        }}
      />
      {previewUrl && (
        <div className="flex items-center gap-2">
          <img src={previewUrl} alt="Ảnh sắp gửi" className="size-18 rounded-[2px] border border-rule object-cover" />
          <Button type="button" size="icon" variant="ghost" aria-label="Bỏ ảnh" onClick={() => setImage(null)}>
            <X />
          </Button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <label htmlFor={fileId} className="grid size-11 cursor-pointer place-items-center rounded-[2px] text-body hover:bg-ink-wash" title="Đính kèm ảnh">
          <ImagePlus className="size-5" />
          <span className="sr-only">Đính kèm ảnh</span>
        </label>
        <input id={fileId} type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files[0] && setImage(e.target.files[0])} />
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={sending}>
              Huỷ
            </Button>
          )}
          <Button type="submit" size="sm" disabled={empty || sending}>
            {sending ? 'Đang gửi…' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}

export default CommentComposer
