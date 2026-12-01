import Spine from '~/components/Spine'
import SiteHeader from '~/components/SiteHeader'
import SiteFooter from '~/components/SiteFooter'
import PostDetail from '~/components/PostDetail'

// Khung các trang: gáy băng (desktop), thanh trên, nội dung, chân trang; hộp chi tiết bài mở bằng ?post=
function AppShell({ children, search = true, bleed = false }) {
  return (
    <div className="flex min-h-dvh flex-col md:pl-[var(--spine)]">
      <Spine />
      <SiteHeader search={search} />
      {bleed ? (
        <main className="flex-1">{children}</main>
      ) : (
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-16 pt-5 sm:px-6 sm:pt-8 lg:px-10">{children}</main>
      )}
      <SiteFooter />
      <PostDetail />
    </div>
  )
}

export default AppShell
