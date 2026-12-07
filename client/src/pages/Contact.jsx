import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Loader2, SendHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { contactApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import useInbox from '~/hooks/useInbox'
import AppShell from '~/components/AppShell'
import { ContactThread, StatusTag } from '~/components/ContactThread'
import { BrandStripe, EmptyState, JCard, TrackHead } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { FieldHint, Input, Label, Textarea } from '~/components/ui/input'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import { Skeleton } from '~/components/ui/misc'
import { Select, SelectItem } from '~/components/ui/select'
import { CONTACT_TOPICS_SELECTABLE } from '~/utils/constants'
import { timeAgo } from '~/utils/format'

const EMPTY = { topic: 'feedback', subject: '', message: '' }

// Mẫu điền sẵn khi đi từ trợ lý lúc trợ lý chưa trả lời được (?tu=tro-ly&q=<câu hỏi>).
// Báo cáo bài viết không đi qua đây nữa: người dùng báo cáo ngay trên bài.
const prefill = (params) => {
  if (params.get('tu') !== 'tro-ly') return EMPTY
  const q = (params.get('q') || '').slice(0, 500)
  return { topic: 'other', subject: 'Câu hỏi trợ lý chưa trả lời được', message: q }
}

function ContactForm({ onSent }) {
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState(() => prefill(params))
  const [sending, setSending] = useState(false)
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  const submit = async (e) => {
    e.preventDefault()
    if (sending) return
    setSending(true)
    try {
      const { ticket } = await contactApi.create(form)
      toast.success('Đã gửi cho quản trị viên. Bạn sẽ nhận thông báo khi có trả lời.')
      setForm(EMPTY)
      onSent(ticket)
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('topic')
          next.delete('post')
          next.delete('tu')
          next.delete('q')
          return next
        },
        { replace: true }
      )
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSending(false)
    }
  }

  const subjectOk = form.subject.trim().length >= 3
  const messageOk = form.message.trim().length >= 10

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div>
        <Label htmlFor="contact-topic">Chủ đề</Label>
        <Select id="contact-topic" label="Chủ đề" floating={false} value={form.topic} onValueChange={(v) => set('topic')(v || 'other')} className="mt-1.5">
          {CONTACT_TOPICS_SELECTABLE.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </Select>
        <FieldHint>Muốn báo cáo một bài viết? Bấm “Báo cáo” ngay trên bài đó.</FieldHint>
      </div>
      <div>
        <Label htmlFor="contact-subject">Tiêu đề</Label>
        <Input id="contact-subject" value={form.subject} onChange={(e) => set('subject')(e.target.value)} maxLength={120} placeholder="Tóm tắt trong một câu" className="mt-1.5" />
      </div>
      <div>
        <Label htmlFor="contact-message">Nội dung</Label>
        <Textarea
          id="contact-message"
          value={form.message}
          onChange={(e) => set('message')(e.target.value)}
          maxLength={4000}
          placeholder="Bạn cần quản trị viên hỗ trợ gì?"
          className="mt-1.5 min-h-36"
        />
        <FieldHint>Tối thiểu 10 ký tự. Đừng gửi số điện thoại, số CCCD hay hồ sơ bệnh án.</FieldHint>
      </div>
      <Button type="submit" size="lg" disabled={sending || !subjectOk || !messageOk} className="justify-self-start">
        {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />} Gửi cho quản trị viên
      </Button>
    </form>
  )
}

function Contact() {
  const { user, status, askLogin } = useAuth()
  const { contactsVersion, refreshContacts } = useInbox()
  const [params, setParams] = useSearchParams()
  const [tickets, setTickets] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const [reload, setReload] = useState(0)
  const openId = params.get('ticket')

  useEffect(() => {
    if (!user) return
    let alive = true
    contactApi
      .mine()
      .then((res) => alive && (setTickets(res.tickets || []), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [user, contactsVersion, reload])

  // ?ticket=<id> mở cuộc trao đổi (cũng là đích của thông báo "quản trị viên đã trả lời")
  useEffect(() => {
    if (!user || !openId) {
      setOpen(null)
      return
    }
    let alive = true
    contactApi
      .get(openId)
      .then((res) => {
        if (!alive) return
        setOpen(res.ticket)
        refreshContacts()
      })
      .catch((e) => alive && toast.error(e.message))
    return () => {
      alive = false
    }
  }, [user, openId, contactsVersion, refreshContacts])

  const setTicket = (id) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (id) next.set('ticket', id)
      else next.delete('ticket')
      return next
    })

  const reply = async (content) => {
    try {
      const res = await contactApi.reply(open._id, content)
      setOpen(res.ticket)
    } catch (e) {
      toast.error(e.message)
      throw e
    }
  }

  return (
    <AppShell search={false}>
      <div className="mb-8">
        <h1 className="hand text-balance text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Liên hệ quản trị viên</h1>
        <div aria-hidden className="mb-3 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
        <p className="max-w-[62ch] text-pretty text-muted">
          Góp ý, báo lỗi hay hỏi về tài khoản. Quản trị viên trả lời ngay trên trang này và bạn sẽ nhận thông báo. Muốn báo cáo một bài viết, hãy bấm “Báo cáo” ngay trên bài đó.
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-12">
        <JCard className="min-w-0 p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b-2 border-ink pb-2">
            <h2 className="hand text-[1.5rem] leading-none text-ink">Gửi yêu cầu mới</h2>
            <BrandStripe vertical size={22} />
          </div>
          {user ? (
            <ContactForm
              onSent={(ticket) => {
                setTickets((prev) => [ticket, ...(prev || [])])
                setTicket(ticket._id)
              }}
            />
          ) : status === 'ready' ? (
            <div>
              <p className="text-pretty">Bạn cần đăng nhập bằng Google để gửi yêu cầu, như vậy quản trị viên mới trả lời và báo lại cho bạn được.</p>
              <Button className="mt-4" onClick={() => askLogin('Đăng nhập để liên hệ quản trị viên và nhận câu trả lời.')}>
                Đăng nhập để gửi
              </Button>
            </div>
          ) : (
            <Skeleton className="h-40" />
          )}
        </JCard>

        <section aria-labelledby="my-tickets" className="min-w-0 lg:col-span-7">
          <TrackHead as="h2" value={tickets?.length ? `${tickets.length} yêu cầu` : null}>
            <span id="my-tickets">Yêu cầu của bạn</span>
          </TrackHead>
          {!user ? (
            <p className="mt-4 text-muted">Đăng nhập để xem các yêu cầu bạn đã gửi.</p>
          ) : error ? (
            <EmptyState title="Chưa tải được yêu cầu" className="mt-4" action={<Button variant="outline" onClick={() => setReload((n) => n + 1)}>Thử lại</Button>}>
              {error}
            </EmptyState>
          ) : !tickets ? (
            <div className="mt-4 grid gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : tickets.length === 0 ? (
            <EmptyState title="Chưa gửi yêu cầu nào" className="mt-4">
              Yêu cầu bạn gửi và câu trả lời của quản trị viên sẽ hiện ở đây.
            </EmptyState>
          ) : (
            <ul>
              {tickets.map((t) => (
                <li key={t._id} className="border-b border-rule">
                  <button type="button" onClick={() => setTicket(t._id)} className="flex w-full items-start gap-3 px-1 py-3 text-left transition-colors hover:bg-ink-wash">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusTag status={t.status} />
                        {t.unreadForUser && <span className="text-sm font-semibold text-mark">Có trả lời mới</span>}
                      </span>
                      <span className="mt-1 block truncate font-semibold text-body">{t.subject}</span>
                      <span className="block truncate text-sm text-muted">{t.replies?.length ? `${t.replies.length} lượt trả lời` : 'Chưa có trả lời'}</span>
                    </span>
                    <span className="shrink-0 pt-1 text-sm text-muted tabular">{timeAgo(t.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={Boolean(openId && user)} onOpenChange={(next) => !next && setTicket(null)}>
        <DialogContent size="md" sheetOnMobile className="max-h-[calc(100dvh-64px)] overflow-y-auto p-5 sm:p-7" aria-describedby={undefined}>
          <DialogTitle className="sr-only">{open?.subject || 'Yêu cầu liên hệ'}</DialogTitle>
          {open && open._id === openId ? <ContactThread ticket={open} onReply={reply} /> : <Skeleton className="h-64" />}
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

export default Contact
