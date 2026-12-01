import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { toast } from 'sonner'
import { postApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import PostBox from '~/components/PostBox'
import PostFormDialog from '~/components/PostFormDialog'
import { ConfirmDialog, EmptyState, JCard } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/misc'
import { emitPostChange, emitPostsChanged, onPostChange, onPostsChanged } from '~/utils/postEvents'
import { sameId } from '~/utils/format'

const normalizeText = (s = '') => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

export const applyFilters = (posts, filters = {}, query = '') => {
  let result = posts
  if (filters.specialty) result = result.filter((p) => p.tags?.includes(filters.specialty))
  if (filters.city) result = result.filter((p) => p.city === filters.city)
  if (filters.workplace) result = result.filter((p) => p.workplace === filters.workplace)
  const q = normalizeText(query.trim())
  if (q) result = result.filter((p) => [p.title, p.content, p.doctor, p.workplace, p.city, p.author?.name].some((f) => normalizeText(f).includes(q)))
  const time = (p) => new Date(p.createdAt).getTime() || 0
  const sorted = [...result]
  if (filters.sort === 'oldest') sorted.sort((a, b) => time(a) - time(b))
  else if (filters.sort === 'liked') sorted.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0) || time(b) - time(a))
  else if (filters.sort === 'rated') sorted.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || time(b) - time(a))
  else sorted.sort((a, b) => time(b) - time(a))
  return sorted
}

function BoxSkeleton() {
  return (
    <JCard className="space-y-3 p-5">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-5/6" />
    </JCard>
  )
}

// Kệ hộp: danh sách bài. userId => chỉ bài của người đó (trang cá nhân).
function PostList({ filters, query = '', userId, onFilterPlace, onResetFilters, emptyAction, onCount }) {
  const { user, askLogin } = useAuth()
  const [params, setParams] = useSearchParams()
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('loading')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = userId ? (await postApi.byUser(userId)).posts : await postApi.list()
      setPosts(Array.isArray(data) ? data : [])
      setStatus('ready')
    } catch (error) {
      setStatus(error.message)
    }
  }, [userId])

  useEffect(() => {
    setStatus('loading')
    load()
  }, [load])
  useEffect(() => onPostsChanged(load), [load])
  useEffect(
    () =>
      onPostChange((changed) => {
        if (changed?._id) setPosts((prev) => prev.map((p) => (sameId(p._id, changed._id) ? { ...p, ...changed } : p)))
      }),
    []
  )

  const visible = useMemo(() => applyFilters(posts, filters, query), [posts, filters, query])
  useEffect(() => {
    if (status === 'ready') onCount?.(visible.length)
    else if (status !== 'loading') onCount?.('error')
  }, [status, visible.length, onCount])

  const openPost = (post, side) => {
    const next = new URLSearchParams(params)
    next.set('post', post._id)
    if (side === 'B') next.set('side', 'B')
    else next.delete('side')
    setParams(next)
  }

  const like = async (post) => {
    if (!user) return askLogin('Đăng nhập để thích bài viết. Lượt thích giúp bài hữu ích được nhiều người thấy hơn.')
    const likedBefore = post.likes?.some((id) => sameId(id, user._id))
    const optimistic = likedBefore ? post.likes.filter((id) => !sameId(id, user._id)) : [...(post.likes || []), user._id]
    emitPostChange({ _id: post._id, likes: optimistic })
    try {
      await postApi.like(post._id)
    } catch (error) {
      emitPostChange({ _id: post._id, likes: post.likes })
      toast.error(error.message)
    }
  }

  const confirmDelete = async () => {
    setBusy(true)
    try {
      await postApi.remove(deleting._id)
      toast.success('Đã xoá bài viết.')
      setDeleting(null)
      emitPostsChanged()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  const filtered = Boolean(query.trim() || filters?.specialty || filters?.city || filters?.workplace)

  return (
    <div className="grid gap-5">
      {status === 'loading' && [0, 1, 2].map((i) => <BoxSkeleton key={i} />)}

      {status !== 'loading' && status !== 'ready' && (
        <EmptyState
          title="Chưa tải được bảng tin"
          action={
            <Button variant="outline" onClick={load}>
              Thử lại
            </Button>
          }
        >
          {status}
        </EmptyState>
      )}

      {status === 'ready' &&
        visible.length === 0 &&
        (filtered ? (
          <EmptyState
            title="Không có bài nào khớp"
            action={
              onResetFilters && (
                <Button variant="outline" onClick={onResetFilters}>
                  Bỏ lọc và từ khoá
                </Button>
              )
            }
          >
            Thử bỏ bớt điều kiện lọc, hoặc tìm bằng tên bác sĩ, bệnh viện khác.
          </EmptyState>
        ) : (
          <EmptyState title={userId ? 'Chưa có bài viết' : 'Bảng tin còn trống'} action={emptyAction}>
            {userId ? 'Người này chưa kể trải nghiệm khám nào.' : 'Hãy là người đầu tiên kể lại một lần đi khám: bác sĩ nào, ở đâu, bạn chấm mấy sao.'}
          </EmptyState>
        ))}

      <AnimatePresence mode="popLayout" initial={false}>
        {status === 'ready' &&
          visible.map((post) => (
            <PostBox
              key={post._id}
              post={post}
              currentUserId={user?._id}
              onOpen={openPost}
              onLike={like}
              onFilterPlace={onFilterPlace}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ))}
      </AnimatePresence>

      <PostFormDialog open={Boolean(editing)} post={editing || undefined} onClose={() => setEditing(null)} />
      <ConfirmDialog open={Boolean(deleting)} title="Xoá bài viết?" confirmLabel="Xoá bài" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)}>
        Bài “{deleting?.title}” cùng toàn bộ bình luận sẽ bị xoá và không khôi phục được.
      </ConfirmDialog>
    </div>
  )
}

export default PostList
