import { Link } from 'react-router-dom'
import { LogoMark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'

function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6 text-sm text-muted sm:px-6 lg:px-10">
        <span className="flex items-center gap-2">
          <LogoMark className="size-6" />
          <span className="hand text-[1.375rem] text-ink">Doc-Forum</span>
          <BrandStripe vertical size={18} className="ml-1" />
        </span>
        <span>Trải nghiệm cá nhân của người bệnh, không thay lời khuyên y khoa.</span>
        <nav aria-label="Chân trang" className="hand flex gap-5 text-base sm:ml-auto">
          <Link to="/" className="no-underline hover:underline">
            Trang chủ
          </Link>
          <Link to="/forum" className="no-underline hover:underline">
            Bảng tin
          </Link>
          <Link to="/tro-ly" className="no-underline hover:underline">
            Trợ lý
          </Link>
          <Link to="/lien-he" className="no-underline hover:underline">
            Liên hệ
          </Link>
        </nav>
      </div>
    </footer>
  )
}

export default SiteFooter
