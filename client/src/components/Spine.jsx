import { Link } from 'react-router-dom'
import { LogoMark } from '~/components/Brand'
import { BrandStripe } from '~/components/doc'

// Gáy băng: cột dọc cố định bên trái trên màn hình rộng, như gáy j-card trên kệ.
function Spine() {
  return (
    <aside
      aria-label="Doc Forum"
      className="fixed inset-y-0 left-0 z-40 hidden w-[var(--spine)] flex-col border-r-2 border-ink bg-paper shadow-[inset_-5px_0_0_var(--color-paper),inset_-6px_0_0_var(--color-ink)] md:flex"
    >
      <Link to="/" aria-label="Về trang chủ" className="grid h-[76px] place-items-center">
        <LogoMark className="size-[38px]" />
      </Link>
      <BrandStripe className="ml-2.5 mr-3.5" />
      <div aria-hidden className="flex flex-1 items-center justify-center overflow-hidden py-6">
        <span className="hand whitespace-nowrap text-[2.75rem] leading-none tracking-[0.12em] text-ink [writing-mode:vertical-rl]">Doc-Forum</span>
      </div>
      <div aria-hidden className="mb-3 ml-2 mr-3 border-[1.5px] border-ink text-center">
        <div className="hand pb-1 pt-1.5 text-[0.9375rem] leading-tight text-ink">
          Người
          <br />
          bệnh
          <br />
          kể
        </div>
      </div>
    </aside>
  )
}

export default Spine
