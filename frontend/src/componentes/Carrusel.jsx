import { Children, useEffect, useRef } from 'react'

// Carrusel horizontal sin dependencias: avanza solo y sin cortes, se arrastra con el dedo o el mouse,
// da la vuelta al llegar al final y se detiene si la persona lo toca.
export default function Carrusel({ children, velocidad = 0.55, etiqueta, clase = '' }) {
  const pista = useRef(null)
  const items = Children.toArray(children)

  useEffect(() => {
    const p = pista.current
    if (!p) return
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, pausa = false, visible = false, ultimo = 0, acum = 0, reanuda = 0
    const mitad = () => p.scrollWidth / 2
    p.scrollLeft = 1
    const ojo = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { rootMargin: '80px' })
    ojo.observe(p)

    // Las fotos del carrusel se piden antes de que llegue a la pantalla (o apenas se lo toca):
    // con carga diferida, al arrastrar rápido o al dar la vuelta quedaban en blanco.
    const cargar = () => p.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; i.decoding = 'async' })
    const ojoCarga = new IntersectionObserver(([e]) => { if (e.isIntersecting) { cargar(); ojoCarga.disconnect() } }, { rootMargin: '2000px 0px' })
    ojoCarga.observe(p)

    const paso = (t) => {
      const dt = Math.min(t - ultimo, 50)
      ultimo = t
      if (!quieto && visible && !pausa && !document.hidden) {
        acum += (velocidad * dt) / 16.67
        const n = Math.floor(acum)
        if (n) { p.scrollLeft += n; acum -= n }
      }
      const m = mitad()
      if (m > 0) {
        if (p.scrollLeft >= m) p.scrollLeft -= m
        else if (p.scrollLeft <= 0) p.scrollLeft += m
      }
      raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)

    const parar = () => { pausa = true; clearTimeout(reanuda) }
    const seguir = (ms = 2200) => { clearTimeout(reanuda); reanuda = setTimeout(() => { pausa = false }, ms) }
    const entra = (e) => { if (e.pointerType === 'mouse') pausa = true }
    const sale = (e) => { if (e.pointerType === 'mouse' && !arrastra) pausa = false }

    // Arrastre con mouse (en pantallas táctiles lo resuelve el navegador)
    let arrastra = false, x0 = 0, s0 = 0
    const baja = (e) => {
      parar(); cargar()
      if (e.pointerType !== 'mouse') return
      arrastra = true; x0 = e.clientX; s0 = p.scrollLeft
      p.classList.add('arrastrando')
      p.setPointerCapture(e.pointerId)
    }
    const mueve = (e) => { if (arrastra) p.scrollLeft = s0 - (e.clientX - x0) }
    const suelta = (e) => {
      if (e.pointerType === 'mouse') { arrastra = false; p.classList.remove('arrastrando') }
      seguir(e.pointerType === 'mouse' ? 600 : 2200)
    }
    const tocaInicio = () => { parar(); cargar() }
    const tocaFin = () => seguir()
    const rueda = () => { parar(); seguir() }

    p.addEventListener('pointerenter', entra)
    p.addEventListener('pointerleave', sale)
    p.addEventListener('pointerdown', baja)
    p.addEventListener('pointermove', mueve)
    p.addEventListener('pointerup', suelta)
    p.addEventListener('pointercancel', suelta)
    p.addEventListener('touchstart', tocaInicio, { passive: true })
    p.addEventListener('touchend', tocaFin, { passive: true })
    p.addEventListener('wheel', rueda, { passive: true })
    return () => {
      cancelAnimationFrame(raf); clearTimeout(reanuda); ojo.disconnect(); ojoCarga.disconnect()
      p.removeEventListener('pointerenter', entra); p.removeEventListener('pointerleave', sale)
      p.removeEventListener('pointerdown', baja); p.removeEventListener('pointermove', mueve)
      p.removeEventListener('pointerup', suelta); p.removeEventListener('pointercancel', suelta)
      p.removeEventListener('touchstart', tocaInicio); p.removeEventListener('touchend', tocaFin)
      p.removeEventListener('wheel', rueda)
    }
  }, [velocidad])

  return (
    <div className={`carril ${clase}`} role="region" aria-roledescription="carousel" aria-label={etiqueta}>
      <ul className="carril-pista" ref={pista} tabIndex={0}>
        {items.map((it, i) => <li key={`a${i}`}>{it}</li>)}
        {items.map((it, i) => <li key={`b${i}`} aria-hidden="true" inert>{it}</li>)}
      </ul>
    </div>
  )
}
