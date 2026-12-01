import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Inbox } from 'lucide-react'
import { toast } from 'sonner'
import { contactApi } from '~/api'
import useInbox from '~/hooks/useInbox'
import { ContactThread, StatusTag } from '~/components/ContactThread'
import { EmptyState, JCard } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Avatar, Skeleton, Tabs, TabsList, TabsTrigger } from '~/components/ui/misc'
import { CONTACT_TOPIC_LABEL } from '~/utils/constants'
import { timeAgo } from '~/utils/format'
import { cn } from '~/lib/utils'
import { AdminTitle } from './AdminLayout'

const FILTERS = [
  { value: 'new', label: 'Mới' },
  { value: 'in_progress', label: 'Đang xử lý' },
  { value: 'resolved', label: 'Đã xong' },
  { value: 'all', label: 'Tất cả' }
]

function TicketRow({ ticket, active, onOpen }) {
  return (
    <li className="border-b border-rule">
      <button
        type="button"
        onClick={() => onOpen(ticket._id)}
        aria-current={active ? 'true' : undefined}
        className={cn('flex w-full items-start gap-3 px-3 py-3 text-left transition-colors hover:bg-ink-wash', active && 'bg-ink-wash')}
      >
        <Avatar src={ticket.user?.avatar} name={ticket.user?.name} className="size-8" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn('truncate', ticket.unreadForAdmin ? 'font-bold text-ink' : 'font-semibold text-body')}>{ticket.user?.name || 'Người dùng'}</span>
            <span className="ml-auto shrink-0 text-sm text-muted tabular">{timeAgo(ticket.updatedAt)}</span>
          </span>
          <span className={cn('block truncate', ticket.unreadForAdmin ? 'font-semibold text-body' : 'text-body')}>{ticket.subject}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <StatusTag status={ticket.status} />
            <span className="truncate text-sm text-muted">{CONTACT_TOPIC_LABEL[ticket.topic] || 'Khác'}</span>
          </span>
        </span>
        {ticket.unreadForAdmin && <span className="mt-2 size-2 shrink-0 bg-mark" aria-label="Chưa đọc" />}
      </button>
    </li>
  )
}

function AdminRequests() {
  const { contactsVersion, refreshContacts } = useInbox()
  const [params, setParams] = useSearchParams()
  const filter = params.get('status') || 'new'
  const openId = params.get('ticket')
  const [data, setData] = useState(null) // { tickets, counts }
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const isAdmin = true // AdminLayout đã chặn người không có quyền

  useEffect(() => {
    if (!isAdmin) return
    let alive = true
    contactApi
      .list(filter === 'all' ? undefined : filter)
      .then((res) => alive && (setData(res), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [isAdmin, filter, contactsVersion, reload])

  useEffect(() => {
    if (!isAdmin || !openId) {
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
  }, [isAdmin, openId, contactsVersion, refreshContacts])

  const setParam = (key, value) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })

  const reply = async (content) => {
    try {
      const res = await contactApi.reply(open._id, content)
      setOpen(res.ticket)
      setReload((n) => n + 1)
      toast.success('Đã gửi trả lời. Người dùng nhận thông báo ngay.')
    } catch (e) {
      toast.error(e.message)
      throw e
    }
  }

  const changeStatus = async (next) => {
    setBusy(true)
    try {
      const res = await contactApi.setStatus(open._id, next)
      setOpen(res.ticket)
      setReload((n) => n + 1)
      refreshContacts()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const counts = data?.counts || {}
  const tickets = data?.tickets

  return (
    <>
      <AdminTitle title="Quản lý yêu cầu">Liên hệ và báo cáo từ người dùng. Trả lời ở đây, người dùng nhận thông báo ngay.</AdminTitle>

      <Tabs value={filter} onValueChange={(v) => setParams({ status: v })}>
        <TabsList className="overflow-x-auto">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value} className="shrink-0">
              {f.label}
              {f.value !== 'all' && counts[f.value] != null && <span className="tabular"> ({counts[f.value]})</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-12">
        {/* Danh sách: ẩn trên điện thoại khi đang mở một yêu cầu */}
        <section aria-label="Danh sách yêu cầu" className={cn('min-w-0 lg:col-span-5', openId && 'max-lg:hidden')}>
          {error ? (
            <EmptyState title="Chưa tải được hộp thư" action={<Button variant="outline" onClick={() => setReload((n) => n + 1)}>Thử lại</Button>}>
              {error}
            </EmptyState>
          ) : !tickets ? (
            <div className="grid gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : tickets.length === 0 ? (
            <EmptyState title={filter === 'new' ? 'Không có yêu cầu mới' : 'Không có yêu cầu nào'}>
              {filter === 'new' ? 'Khi người dùng gửi liên hệ, yêu cầu sẽ hiện ở đây và bạn nhận thông báo.' : 'Chọn trạng thái khác để xem.'}
            </EmptyState>
          ) : (
            <ul className="border-t-2 border-ink">
              {tickets.map((t) => (
                <TicketRow key={t._id} ticket={t} active={t._id === openId} onOpen={(id) => setParam('ticket', id)} />
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Nội dung yêu cầu" className={cn('min-w-0 lg:sticky lg:top-24 lg:col-span-7', !openId && 'max-lg:hidden')}>
          {openId ? (
            <JCard className="p-5 sm:p-6">
              <Button variant="ghost" size="sm" className="-ml-2 mb-2 lg:hidden" onClick={() => setParam('ticket', null)}>
                <ArrowLeft /> Danh sách
              </Button>
              {open && open._id === openId ? (
                <ContactThread ticket={open} viewer="admin" onReply={reply} onStatus={changeStatus} busy={busy} />
              ) : (
                <Skeleton className="h-72" />
              )}
            </JCard>
          ) : (
            <div className="grid min-h-64 place-items-center border-2 border-dashed border-rule-strong bg-white px-6 py-10 text-center">
              <div>
                <Inbox aria-hidden className="mx-auto size-8 text-ink-faded" />
                <p className="hand mt-2 text-[1.3125rem] text-ink">Chọn một yêu cầu</p>
                <p className="mt-1 text-muted">Nội dung, thông tin người gửi và ô trả lời sẽ hiện ở đây.</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export default AdminRequests
