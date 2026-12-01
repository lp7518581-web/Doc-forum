import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ImagePlus, Loader2, SendHorizontal, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '~/context/AuthContext'
import { messageApi } from '~/api'
import useInbox from '~/hooks/useInbox'
import { uploadImageToCloudinary } from '~/utils/uploadImage'
import { clock, sameId } from '~/utils/format'
import { Avatar } from '~/components/ui/misc'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'

const normalize = (msg) => ({ ...msg, senderId: String(msg.senderId), receiverId: String(msg.receiverId) })

// Khung chat 1-1 thời gian thực, nổi ở góc phải dưới
function ChatBox({ friend, onClose }) {
  const { user } = useAuth()
  const { socket } = useInbox()
  const fileId = useId()
  const me = user?._id
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [sending, setSending] = useState(false)
  const endRef = useRef(null)

  const imageUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => imageUrl && URL.revokeObjectURL(imageUrl), [imageUrl])
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  useEffect(() => {
    let alive = true
    setLoading(true)
    messageApi
      .history(friend._id)
      .then((res) => alive && setMessages((res.messages || []).map(normalize)))
      .catch((error) => alive && toast.error(error.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [friend._id])

  // Tin mới của người này đến qua socket chung của phiên: hiện ngay và đánh dấu đã đọc
  useEffect(() => {
    if (!socket) return
    const onMessage = (msg) => {
      if (!sameId(msg.senderId, friend._id)) return
      setMessages((prev) => (prev.some((m) => sameId(m._id, msg._id)) ? prev : [...prev, normalize(msg)]))
      messageApi.markRead(friend._id).catch(() => {})
    }
    socket.on('receiveMessage', onMessage)
    return () => socket.off('receiveMessage', onMessage)
  }, [socket, friend._id])

  const send = async () => {
    if (sending || (!text.trim() && !image)) return
    setSending(true)
    try {
      const uploaded = image ? await uploadImageToCloudinary(image) : ''
      const res = await messageApi.send({ receiverId: friend._id, text: text.trim(), imageUrl: uploaded })
      const msg = normalize(res.data)
      setMessages((prev) => [...prev, msg])
      setText('')
      setImage(null)
    } catch (error) {
      toast.error(`Chưa gửi được tin nhắn: ${error.message}`)
    } finally {
      setSending(false)
    }
  }

  return (
    <motion.section
      role="dialog"
      aria-label={`Trò chuyện với ${friend.name}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="fixed bottom-2 right-2 z-50 flex h-[70dvh] w-[calc(100vw-16px)] flex-col overflow-hidden border-2 border-ink bg-paper outline outline-1 outline-offset-[-6px] outline-ink shadow-[var(--shadow-dialog)] sm:bottom-6 sm:right-6 sm:h-[520px] sm:w-[380px]"
    >
      <header className="mx-1.5 mt-1.5 flex items-center gap-3 border-b-2 border-ink py-2 pl-3 pr-1">
        <Avatar src={friend.avatar} name={friend.name} />
        <h2 className="hand min-w-0 flex-1 truncate text-[1.375rem] leading-tight text-ink">{friend.name}</h2>
        <Button size="icon" variant="ghost" aria-label="Đóng trò chuyện" onClick={onClose}>
          <X />
        </Button>
      </header>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
        {loading && <Loader2 aria-label="Đang tải tin nhắn" className="m-auto size-6 animate-spin text-muted" />}
        {!loading && messages.length === 0 && <p className="mt-8 text-center text-muted">Chưa có tin nhắn. Gửi lời chào đầu tiên tới {friend.name}.</p>}
        {messages.map((msg, idx) => {
          const mine = sameId(msg.senderId, me)
          return (
            <div key={msg._id || idx} className={cn('max-w-[80%]', mine ? 'self-end' : 'self-start')}>
              <div className={cn('break-words rounded-[2px] px-3 py-2', mine ? 'border-[1.5px] border-ink bg-ink text-white' : 'border-[1.5px] border-ink bg-white text-body')}>
                {msg.text && <p className="text-[0.9375rem]">{msg.text}</p>}
                {msg.imageUrl && (
                  <a href={msg.imageUrl} target="_blank" rel="noreferrer">
                    <img src={msg.imageUrl} alt="Ảnh đính kèm" className={cn('max-h-44 max-w-44 rounded-[2px]', msg.text && 'mt-1.5')} />
                  </a>
                )}
              </div>
              <p className={cn('mt-0.5 text-sm text-muted tabular', mine && 'text-right')}>{clock(msg.createdAt)}</p>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      {imageUrl && (
        <div className="flex items-center gap-2 border-t border-rule px-3 py-2">
          <img src={imageUrl} alt="Ảnh sắp gửi" className="size-14 rounded-[2px] object-cover" />
          <Button size="icon" variant="ghost" aria-label="Bỏ ảnh" onClick={() => setImage(null)}>
            <X />
          </Button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="flex items-center gap-1 border-t border-rule p-1.5"
      >
        <label htmlFor={fileId} className="grid size-11 cursor-pointer place-items-center rounded-[2px] text-body hover:bg-ink-wash" title="Đính kèm ảnh">
          <ImagePlus className="size-5" />
          <span className="sr-only">Đính kèm ảnh</span>
        </label>
        <input id={fileId} type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files[0] && setImage(e.target.files[0])} />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhập tin nhắn…"
          aria-label="Tin nhắn"
          className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none"
        />
        <Button type="submit" size="icon" aria-label="Gửi" disabled={sending || (!text.trim() && !image)}>
          {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
        </Button>
      </form>
    </motion.section>
  )
}

export default ChatBox
