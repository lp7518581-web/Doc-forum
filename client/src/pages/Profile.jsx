import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import AppShell from '~/components/AppShell'
import PostList from '~/components/PostList'
import { BrandStripe, ConfirmDialog, DoctorAccountTag, EmptyState, JCard } from '~/components/doc'
import { Button } from '~/components/ui/button'
import { Avatar, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/misc'
import { friendApi, postApi, userApi } from '~/api'
import { useAuth } from '~/context/AuthContext'
import { onPostsChanged } from '~/utils/postEvents'
import { dayMonthYear, sameId } from '~/utils/format'

function FriendAction({ profile, onAct, busy }) {
  if (profile.isFriend)
    return (
      <Button variant="outline" onClick={() => onAct('unfriend')} disabled={busy}>
        Bạn bè · Huỷ kết bạn
      </Button>
    )
  if (profile.isRequestReceived)
    return (
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onAct('accept')} disabled={busy}>
          Chấp nhận kết bạn
        </Button>
        <Button variant="outline" onClick={() => onAct('reject')} disabled={busy}>
          Từ chối
        </Button>
      </div>
    )
  if (profile.isRequestSent)
    return (
      <Button variant="outline" onClick={() => onAct('cancel')} disabled={busy}>
        Đã gửi lời mời · Huỷ
      </Button>
    )
  return (
    <Button onClick={() => onAct('request')} disabled={busy}>
      <UserPlus /> Kết bạn
    </Button>
  )
}

const NEXT_STATE = {
  request: { isRequestSent: true },
  cancel: { isRequestSent: false },
  unfriend: { isFriend: false },
  accept: { isFriend: true, isRequestReceived: false },
  reject: { isRequestReceived: false }
}

function Profile() {
  const { userId } = useParams()
  const { user: me, status: authStatus, askLogin } = useAuth()
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState('loading')
  const [postCount, setPostCount] = useState(null)
  const [tab, setTab] = useState('posts')
  const [friends, setFriends] = useState([])
  const [friendsStatus, setFriendsStatus] = useState('idle')
  const [busy, setBusy] = useState(false)
  const [confirmUnfriend, setConfirmUnfriend] = useState(false)

  const isMe = sameId(me?._id, userId)

  // Chờ phiên đăng nhập sẵn sàng để server trả đúng trạng thái bạn bè
  useEffect(() => {
    if (authStatus !== 'ready') return
    let alive = true
    setStatus('loading')
    userApi
      .get(userId)
      .then((res) => alive && (setProfile(res.user), setStatus('ready')))
      .catch((error) => alive && setStatus(error.message))
    return () => {
      alive = false
    }
  }, [userId, authStatus, me?._id])

  const loadCount = useCallback(() => {
    postApi
      .byUser(userId)
      .then((res) => setPostCount((res.posts || []).length))
      .catch(() => setPostCount(null))
  }, [userId])

  useEffect(() => {
    loadCount()
    return onPostsChanged(loadCount)
  }, [loadCount])

  useEffect(() => {
    setTab('posts')
    setFriendsStatus('idle')
  }, [userId])

  useEffect(() => {
    if (tab !== 'friends' || !me || friendsStatus !== 'idle') return
    setFriendsStatus('loading')
    friendApi
      .ofUser(userId)
      .then((res) => (setFriends(res.friends || []), setFriendsStatus('ready')))
      .catch((error) => setFriendsStatus(error.message))
  }, [tab, me, userId, friendsStatus])

  const act = async (type) => {
    if (!me) return askLogin('Đăng nhập để kết bạn và nhắn tin với người khác.')
    if (type === 'unfriend' && !confirmUnfriend) return setConfirmUnfriend(true)
    setBusy(true)
    try {
      const res = await friendApi.act(type, userId)
      setProfile((prev) => ({ ...prev, ...NEXT_STATE[type] }))
      if (type === 'accept' || type === 'unfriend') setFriendsStatus('idle')
      toast.success(res.message)
      setConfirmUnfriend(false)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[880px]">
        {status === 'loading' && (
          <div className="flex items-center gap-5 border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink p-6">
            <Skeleton className="size-24 rounded-[2px]" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-10 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        )}

        {status !== 'loading' && status !== 'ready' && (
          <EmptyState
            title="Không tìm thấy người dùng"
            action={
              <Button asChild variant="outline">
                <Link to="/forum">Về bảng tin</Link>
              </Button>
            }
          >
            {status}
          </EmptyState>
        )}

        {status === 'ready' && profile && (
          <>
            <JCard as="section" aria-label="Thông tin cá nhân" className="flex overflow-hidden">
              {/* Gáy nhỏ: sọc đỏ + tên viết dọc */}
              <div aria-hidden className="my-1.5 ml-1.5 hidden w-16 shrink-0 flex-col items-center border-r-2 border-ink py-4 sm:flex">
                <BrandStripe className="w-9" />
                <span className="hand mt-4 max-h-[180px] overflow-hidden whitespace-nowrap text-[1.375rem] text-ink-faded [writing-mode:vertical-rl]">{profile.name}</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-5 p-5 sm:gap-6 sm:p-7">
                <Avatar src={profile.avatar} name={profile.name} className="size-20 -rotate-[1.5deg] border-2 text-[2rem] sm:size-[104px]" />
                <div className="min-w-[220px] flex-1">
                  <h1 className="hand text-[2.25rem] leading-none text-ink sm:text-[2.875rem]">{profile.name || 'Người dùng'}</h1>
                  {/* Tài khoản bác sĩ đã xác nhận: nối tới hồ sơ trong danh bạ */}
                  {profile.doctor && (
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-body">
                      <DoctorAccountTag />
                      <span>
                        BS. {profile.doctor.doctor}
                        {profile.doctor.workplace && ` · ${profile.doctor.workplace}`}
                      </span>
                      {isMe && <Link to="/bac-si">Trang bác sĩ của tôi</Link>}
                    </p>
                  )}
                  <p className="mt-1 text-body tabular">
                    {postCount != null && `${postCount} bài viết · `}Tham gia {dayMonthYear(profile.createdAt)}
                    {isMe && profile.email && ` · ${profile.email}`}
                  </p>
                  <div className="mt-4">
                    {isMe ? (
                      <p className="text-sm text-muted">Đây là trang của bạn. Người khác thấy các bài bạn đã kể.</p>
                    ) : me ? (
                      <FriendAction profile={profile} onAct={act} busy={busy} />
                    ) : (
                      <Button variant="outline" onClick={() => act('request')}>
                        Đăng nhập để kết bạn
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </JCard>

            <Tabs value={tab} onValueChange={setTab} className="mt-8">
              <TabsList>
                <TabsTrigger value="posts">Bài viết{postCount != null && ` (${postCount})`}</TabsTrigger>
                <TabsTrigger value="friends">Bạn bè</TabsTrigger>
              </TabsList>
              <TabsContent value="posts" className="mt-6">
                <PostList userId={userId} />
              </TabsContent>
              <TabsContent value="friends" className="mt-6">
                {!me && (
                  <EmptyState title="Đăng nhập để xem bạn bè" action={<Button onClick={() => askLogin('Đăng nhập để xem bạn bè và nhắn tin.')}>Đăng nhập</Button>} />
                )}
                {me && friendsStatus === 'loading' && [0, 1, 2].map((i) => <Skeleton key={i} className="mb-2 h-14" />)}
                {me && !['idle', 'loading', 'ready'].includes(friendsStatus) && <p className="text-muted">Chưa tải được danh sách bạn bè. {friendsStatus}</p>}
                {me && friendsStatus === 'ready' && friends.length === 0 && (
                  <EmptyState title="Chưa có bạn bè">{isMe ? 'Mở trang của người khác và bấm “Kết bạn”.' : 'Người này chưa kết bạn với ai.'}</EmptyState>
                )}
                {me && friendsStatus === 'ready' && friends.length > 0 && (
                  <ul className="divide-y divide-rule border-2 border-ink bg-white outline outline-1 outline-offset-[-6px] outline-ink">
                    {friends.map((f) => (
                      <li key={f._id}>
                        <Link to={`/profile/${f._id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 font-semibold text-ink no-underline hover:bg-ink-wash">
                          <Avatar src={f.avatar} name={f.name} />
                          {f.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <ConfirmDialog open={confirmUnfriend} title="Huỷ kết bạn?" confirmLabel="Huỷ kết bạn" busy={busy} onConfirm={() => act('unfriend')} onClose={() => setConfirmUnfriend(false)}>
        Bạn và {profile?.name} sẽ không còn là bạn bè và không nhắn tin cho nhau được nữa.
      </ConfirmDialog>
    </AppShell>
  )
}

export default Profile
