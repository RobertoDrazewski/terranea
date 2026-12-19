import { useEffect, useRef, useState } from 'react'

// Racimo en cámara lenta: solo se reproduce cuando está a la vista y respeta "menos movimiento"
export default function VideoVino() {
  const ref = useRef(null)
  const [quieto, setQuieto] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v) return undefined
    v.playbackRate = 0.6
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData
    if (sinMovimiento) { setQuieto(true); return undefined }
    const ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause() }, { threshold: 0.25 })
    ojo.observe(v)
    return () => ojo.disconnect()
  }, [])
  if (quieto) return <img className="vino-video" src="/hero/vino.webp" alt="" loading="lazy" />
  return <video ref={ref} className="vino-video" src="/hero/vino.mp4" poster="/hero/vino.webp" muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
}
