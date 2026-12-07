import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bookmark } from 'lucide-react'
import { useAuth } from '~/context/AuthContext'
import AppShell from '~/components/AppShell'
import PostList from '~/components/PostList'
import { EmptyState } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/misc'
import { POST_KINDS } from '~/utils/constants'

// Bài đã lưu của người đang đăng nhập, chia hai mặt: bài đánh giá bác sĩ và bài thảo luận.
// Mặt đang xem nằm trên URL (?loai=thao-luan) để quay lại đúng chỗ.
function Saved() {
  const { user, status, askLogin } = useAuth()
  const [params, setParams] = useSearchParams()
  const kind = params.get('loai') === 'thao-luan' ? 'discussion' : 'review'
  const [counts, setCounts] = useState({})

  const setKind = (value) => {
    const p = new URLSearchParams(params)
    if (value === 'discussion') p.set('loai', 'thao-luan')
    else p.delete('loai')
    setParams(p, { replace: true })
  }

  // Bỏ lưu một bài thì danh sách ngắn lại và số đếm trên tab giảm theo
  const onCount = useMemo(() => Object.fromEntries(POST_KINDS.map((k) => [k.value, (n) => setCounts((c) => ({ ...c, [k.value]: n }))])), [])

  return (
    <AppShell>
      <div className="max-w-3xl">
        <h1 className="hand text-[2.375rem] leading-[0.98] text-ink sm:text-[3.25rem]">Bài đã lưu</h1>
        <div aria-hidden className="mb-2.5 mt-2.5 h-1 w-28 bg-ink sm:w-40" />
        <p className="text-muted">Chỉ mình bạn thấy danh sách này. Bấm biểu tượng đánh dấu trên bài để lưu hoặc bỏ lưu.</p>

        {status === 'ready' && !user && (
          <EmptyState
            title="Đăng nhập để xem bài đã lưu"
            className="mt-8"
            action={<Button onClick={() => askLogin('Đăng nhập để lưu bài viết và đọc lại sau trong mục Bài đã lưu.')}>Đăng nhập với Google</Button>}
          >
            Bài bạn lưu được giữ theo tài khoản, mở ở máy nào cũng thấy.
          </EmptyState>
        )}

        {user && (
          <Tabs value={kind} onValueChange={setKind} className="mt-7">
            <TabsList aria-label="Loại bài đã lưu">
              {POST_KINDS.map((k) => (
                <TabsTrigger key={k.value} value={k.value}>
                  {k.short}
                  {typeof counts[k.value] === 'number' && <span className="tabular">({counts[k.value]})</span>}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* Cả hai mặt luôn được tải để số đếm trên tab đúng ngay từ đầu */}
            {POST_KINDS.map((k) => (
              <TabsContent key={k.value} value={k.value} forceMount className="mt-6 data-[state=inactive]:hidden">
                <PostList
                  saved
                  kind={k.value}
                  onCount={onCount[k.value]}
                  emptyAction={
                    <Button asChild variant="outline">
                      <Link to={k.value === 'discussion' ? '/forum?loai=thao-luan' : '/forum'} className="no-underline">
                        <Bookmark /> {k.value === 'discussion' ? 'Xem thảo luận' : 'Xem bài đánh giá'}
                      </Link>
                    </Button>
                  }
                />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>
    </AppShell>
  )
}

export default Saved
