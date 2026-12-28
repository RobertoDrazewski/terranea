import { useEffect, useRef } from 'react'
import { foto } from '../fotos'

// Capítulo de la experiencia: título grande que se desliza al costado mientras se baja,
// con una foto que lo cruza y se descubre desde un lado
export default function Capitulo({ id, fino, fuerte, linea, imagen, lado = 1, children }) {
  const raiz = useRef(null)
  useEffect(() => {
    const el = raiz.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let raf = 0
    const ver = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight
      const p = Math.max(-1.2, Math.min(1.2, (r.top + r.height / 2 - vh / 2) / vh))
      el.style.setProperty('--dx', `${(p * 16 * lado).toFixed(2)}vw`)
    }
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ver) }
    ver()
    window.addEventListener('scroll', pedir, { passive: true })
    window.addEventListener('resize', pedir)
    let ojo
    if ('IntersectionObserver' in window) {
      el.classList.add('espera')
      ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('entro'); ojo.disconnect() } }, { threshold: 0.2 })
      ojo.observe(el)
    }
    return () => { window.removeEventListener('scroll', pedir); window.removeEventListener('resize', pedir); cancelAnimationFrame(raf); ojo?.disconnect(); el.classList.remove('espera', 'entro') }
  }, [lado])
  return (
    <section id={id} ref={raiz} className={`capitulo${lado > 0 ? ' der' : ' izq'}`}>
      <h2 className="capitulo-titulo"><span>{fino}</span> <b>{fuerte}</b></h2>
      {imagen && <figure className="capitulo-foto"><img src={foto(imagen)} alt="" loading="lazy" decoding="async" /></figure>}
      {linea && <p className="capitulo-linea">{linea}</p>}
      {children}
    </section>
  )
}
