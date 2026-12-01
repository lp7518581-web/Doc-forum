import { useEffect, useState } from 'react'
import Ads1 from '~/assets/1.jpg'
import Ads2 from '~/assets/2.jpg'
import Ads3 from '~/assets/3.jpg'
import { cn } from '~/lib/utils'

const slides = [Ads1, Ads2, Ads3]

// Ô quảng cáo, tách xa bảng xếp hạng: ảnh tự chuyển 10 giây/lần, dừng khi rê chuột hoặc giảm chuyển động
function AdSlot({ className }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (paused || reduce) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 10000)
    return () => clearInterval(timer)
  }, [paused])

  return (
    <aside aria-label="Quảng cáo" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className={cn('border-2 border-ink bg-white p-1.5', className)}>
      <div className="relative aspect-video overflow-hidden bg-ink-wash">
        {slides.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            aria-hidden={i !== index}
            className={cn('absolute inset-0 size-full object-cover transition-opacity duration-500', i === index ? 'opacity-100' : 'opacity-0')}
          />
        ))}
      </div>
      <div className="flex items-center gap-1 px-1 pt-1">
        <span className="hand flex-1 text-[0.9375rem] text-ink-faded">Quảng cáo</span>
        {slides.map((src, i) => (
          <button key={src} type="button" aria-label={`Ảnh ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} className="grid size-11 place-items-center">
            <span className={cn('size-2.5 border-[1.5px] border-ink', i === index && 'bg-ink')} />
          </button>
        ))}
      </div>
    </aside>
  )
}

export default AdSlot
