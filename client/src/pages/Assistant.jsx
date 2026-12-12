import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Bot, RotateCcw, Send, TriangleAlert } from 'lucide-react'
import { assistantApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import { LogoMark } from '~/components/Brand'
import { BrandStripe, JCard, TrackRow, trackNo } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Avatar, Skeleton } from '~/components/ui/misc'
import { Textarea } from '~/components/ui/input'
import { cn } from '~/lib/utils'

const STORE = 'docforum:assistant' // giữ cuộc trò chuyện khi chuyển trang trong cùng phiên
const MAX = 500
const FALLBACK_STARTERS = ['Làm sao để kể trải nghiệm khám?', 'Điểm của bác sĩ được tính thế nào?', 'Bài thảo luận khác bài đánh giá ra sao?', 'Làm sao lưu bài để đọc lại?']
const TOPICS = [
  { title: 'Bác sĩ và bệnh viện', text: 'Bác sĩ khoa nào ở bệnh viện nào, điểm cộng đồng chấm', ai: true },
  { title: 'Bài của bạn', text: 'Vì sao bài chờ duyệt, bị từ chối hay tạm ẩn', ai: true },
  { title: 'Đăng bài và thảo luận', text: 'Kể trải nghiệm, mở thảo luận, sửa và xoá bài' },
  { title: 'Điểm và xếp hạng', text: 'Điểm bác sĩ tính ra sao, "ít dữ liệu" là gì' },
  { title: 'Lưu bài, tìm và lọc', text: 'Bài đã lưu, tìm bác sĩ theo khoa, bệnh viện' },
  { title: 'Tài khoản', text: 'Đăng nhập Google, ảnh đại diện, tài khoản bị khoá' },
  { title: 'Báo cáo và liên hệ', text: 'Báo cáo bài sai, gửi yêu cầu cho quản trị viên' }
]

// Nút câu hỏi gợi ý: chữ được xuống dòng trên màn hình hẹp thay vì đẩy khung chat rộng ra
const chip = 'h-auto min-h-9 whitespace-normal py-1.5 text-left'

const load = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE)) || []
  } catch {
    return []
  }
}

// Văn bản của một lượt, gửi kèm câu hỏi mới để trợ lý AI hiểu câu hỏi nối tiếp
const historyOf = (turns) =>
  turns
    .slice(-6)
    .map((t) => (t.role === 'user' ? { role: 'user', text: t.text } : { role: 'assistant', text: (t.answer || []).join(' ') }))
    .filter((t) => t.text)

// Một lượt của trợ lý: các đoạn trả lời, căn cứ (nếu do AI trả lời), nút điều hướng, chuyển quản trị viên, câu hỏi gợi ý tiếp
function AssistantTurn({ turn, question, onAsk, last }) {
  const warning = turn.tone === 'warning'
  const ai = turn.source === 'ai'
  return (
    <li className="flex gap-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center border-[1.5px] border-ink bg-white">
        <LogoMark className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="hand text-base leading-none text-ink-faded">Trợ lý</p>
        <div className={cn('mt-1.5 max-w-[62ch] space-y-2 text-[1.0625rem] leading-relaxed', warning && 'border-2 border-mark bg-white px-3.5 py-3')}>
          {turn.answer.map((para, i) => (
            <p key={i} className={cn(warning && i === 0 && 'flex gap-2 font-semibold')}>
              {warning && i === 0 && <TriangleAlert aria-hidden className="mt-1 size-5 shrink-0 text-mark" />}
              <span>{para}</span>
            </p>
          ))}
        </div>
        {ai && (
          <p className="mt-2 flex max-w-[62ch] items-start gap-1.5 text-sm text-muted">
            <Bot aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faded" />
            <span>
              Trả lời bởi AI, có thể chưa chính xác
              {turn.sources?.length > 0 && <> · dựa trên {turn.sources.map((s) => s.label).join('; ')}</>}
            </span>
          </p>
        )}
        {(turn.links?.length > 0 || turn.handoff) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {turn.links?.map((l) => (
              <Button key={l.to} asChild variant="outline" size="sm">
                <Link to={l.to} className="no-underline">
                  {l.label}
                </Link>
              </Button>
            ))}
            {turn.handoff && (
              <Button asChild size="sm" className={chip}>
                <Link to={`/lien-he?tu=tro-ly&q=${encodeURIComponent(question || '')}`} className="no-underline">
                  <Send /> Gửi câu hỏi cho quản trị viên
                </Link>
              </Button>
            )}
          </div>
        )}
        {last && turn.suggestions?.length > 0 && (
          <div className="mt-4">
            <p className="text-sm text-muted">Có thể bạn muốn hỏi tiếp</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {turn.suggestions.map((s) => (
                <Button key={s} variant="ghost" size="sm" className={cn(chip, 'border border-rule-strong')} onClick={() => onAsk(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </li>
  )
}

// Trang Trợ lý: hỏi đáp về Doc Forum. Máy chủ trả lời bằng AI (RAG: hướng dẫn, quy tắc, danh bạ bác sĩ, bài của bạn)
// khi đã cấu hình model, còn không thì từ bộ câu hỏi thường gặp; định dạng trả về như nhau.
function Assistant() {
  const { user } = useAuth()
  const [turns, setTurns] = useState(load) // [{ role: 'user', text } | { role: 'assistant', answer, links, suggestions, handoff, tone }]
  const [starters, setStarters] = useState(FALLBACK_STARTERS)
  const [aiOn, setAiOn] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    assistantApi
      .starters()
      .then((res) => {
        if (res.starters?.length) setStarters(res.starters)
        setAiOn(Boolean(res.ai))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-40)))
    const el = listRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [turns, busy])

  const ask = async (text) => {
    const question = text.trim().slice(0, MAX)
    if (!question || busy) return
    const history = historyOf(turns)
    setTurns((t) => [...t, { role: 'user', text: question }])
    setDraft('')
    setBusy(true)
    try {
      const res = await assistantApi.ask(question, history)
      setTurns((t) => [...t, { role: 'assistant', ...res }])
    } catch (error) {
      setTurns((t) => [...t, { role: 'assistant', answer: [`Trợ lý chưa trả lời được: ${error.message}`, 'Bạn thử hỏi lại sau ít phút nhé.'], suggestions: [] }])
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  const reset = () => {
    setTurns([])
    inputRef.current?.focus()
  }

  const lastAssistant = turns.map((t) => t.role).lastIndexOf('assistant')

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <div className="min-w-0">
          <h1 className="hand text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Trợ lý</h1>
          <div aria-hidden className="mb-2.5 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
          <p className="max-w-[60ch] text-muted">
            {aiOn
              ? 'Hỏi về cách dùng Doc Forum, bác sĩ và bệnh viện ở Hà Nội trong danh bạ, hay vì sao bài của bạn chưa hiện. Trợ lý không tư vấn y khoa.'
              : 'Hỏi về cách dùng Doc Forum: đăng bài, điểm bác sĩ, lưu bài, tài khoản, liên hệ quản trị viên. Trợ lý không tư vấn y khoa.'}
          </p>

          <JCard as="section" aria-label="Trò chuyện với trợ lý" className="mt-6 flex flex-col">
            {/* Nhãn trên như bìa băng */}
            <div className="mx-1.5 flex items-center gap-3 border-b-[1.5px] border-ink px-3.5 pb-2.5 pt-3.5 sm:px-4">
              <span className="hand text-[1.25rem] leading-none text-ink">Hỏi đáp</span>
              {turns.length > 0 && (
                <Button variant="ghost" size="sm" className="ml-auto" onClick={reset} disabled={busy}>
                  <RotateCcw /> <span className="max-sm:sr-only">Cuộc trò chuyện</span> mới
                </Button>
              )}
              <BrandStripe vertical size={22} className={turns.length ? '' : 'ml-auto'} />
            </div>

            <div ref={listRef} className="h-[min(52dvh,520px)] min-h-[320px] overflow-y-auto px-4 py-5 sm:px-6">
              {turns.length === 0 ? (
                <div className="flex gap-3">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center border-[1.5px] border-ink bg-white">
                    <LogoMark className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="hand text-base leading-none text-ink-faded">Trợ lý</p>
                    <p className="mt-1.5 max-w-[58ch] text-[1.0625rem] leading-relaxed">
                      Chào {user ? user.name : 'bạn'}! Mình trả lời các câu hỏi về cách dùng Doc Forum{aiOn ? ', bác sĩ trong danh bạ và bài của bạn' : ''}. Chọn một câu bên dưới
                      hoặc tự gõ câu hỏi.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {starters.map((s) => (
                        <Button key={s} variant="outline" size="sm" className={chip} onClick={() => ask(s)}>
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <ol aria-live="polite" className="grid grid-cols-[minmax(0,1fr)] gap-6">
                  {turns.map((turn, i) =>
                    turn.role === 'user' ? (
                      <li key={i} className="flex justify-end gap-3">
                        <div className="min-w-0 max-w-[85%] text-right">
                          <p className="hand text-base leading-none text-ink-faded">Bạn</p>
                          <p className="mt-1.5 inline-block whitespace-pre-line border-[1.5px] border-ink bg-ink-wash px-3.5 py-2 text-left text-[1.0625rem]">{turn.text}</p>
                        </div>
                        {user && <Avatar src={user.avatar} name={user.name} className="size-9 shrink-0" />}
                      </li>
                    ) : (
                      <AssistantTurn key={i} turn={turn} question={turns[i - 1]?.text} onAsk={ask} last={i === lastAssistant && !busy} />
                    )
                  )}
                  {busy && (
                    <li className="flex gap-3" aria-label="Trợ lý đang trả lời">
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center border-[1.5px] border-ink bg-white">
                        <LogoMark className="size-5" />
                      </span>
                      <div className="flex-1 space-y-2 pt-6">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                      </div>
                    </li>
                  )}
                </ol>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                ask(draft)
              }}
              className="mx-1.5 mb-1.5 flex items-end gap-2 border-t border-rule px-2.5 pb-2.5 pt-3 sm:px-3.5"
            >
              <label htmlFor="assistant-input" className="sr-only">
                Câu hỏi cho trợ lý
              </label>
              <Textarea
                id="assistant-input"
                ref={inputRef}
                rows={2}
                maxLength={MAX}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    ask(draft)
                  }
                }}
                placeholder="VD: Làm sao để báo cáo một bài viết sai?"
                className="min-h-[52px] flex-1 resize-none"
              />
              <Button type="submit" size="icon" aria-label="Gửi câu hỏi" disabled={busy || !draft.trim()} className="size-[52px]">
                <ArrowUp className="size-5" />
              </Button>
            </form>
          </JCard>
          <p className="mt-2 text-sm text-muted">Enter để gửi, Shift + Enter để xuống dòng. Đừng ghi số điện thoại, CCCD hay thông tin bệnh án vào câu hỏi.</p>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <JCard as="section" aria-labelledby="assistant-topics" className="p-4 sm:p-5">
            <h2 id="assistant-topics" className="hand mb-2 text-[1.5rem] leading-tight text-ink">
              Trợ lý trả lời được gì
            </h2>
            <ol>
              {TOPICS.filter((t) => aiOn || !t.ai).map((t, i) => (
                <TrackRow key={t.title} no={trackNo(i)}>
                  <span className="block text-[0.9375rem] font-semibold leading-snug">{t.title}</span>
                  <span className="block text-sm text-muted">{t.text}</span>
                </TrackRow>
              ))}
            </ol>
            <p className="mt-3 text-sm text-muted">
              {aiOn
                ? 'Trợ lý dùng AI, trả lời dựa trên hướng dẫn của trang, quy tắc cộng đồng, danh bạ bác sĩ và điểm do cộng đồng chấm; đăng nhập thì xem được cả trạng thái bài của bạn. AI có thể nhầm, câu nào chưa rõ bạn gửi cho quản trị viên.'
                : 'Trợ lý trả lời từ bộ câu hỏi thường gặp có sẵn. Câu nào chưa có, bạn gửi thẳng cho quản trị viên.'}
            </p>
          </JCard>
          <div className="border-2 border-dashed border-rule-strong bg-white px-4 py-3.5 text-sm text-body">
            <p className="hand text-[1.125rem] text-ink">Không tư vấn y khoa</p>
            <p className="mt-1">Trợ lý không chẩn đoán hay kê thuốc. Trường hợp khẩn cấp, hãy gọi 115 hoặc đến cơ sở y tế gần nhất.</p>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}

export default Assistant
