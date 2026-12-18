import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { foto } from '../fotos'
import IconoInstagram from './Icono'

const escenas = ['porton', 'casa', 'estar', 'chimenea', 'cocina', 'comedor', 'bodega', 'dormitorio',
  'bano', 'desayuno', 'noche', 'olivar', 'vinedo', 'uvas', 'laguna', 'espejo']
const CADA = 5000
const REANUDA = 9000

export default function Recorrido() {
  const { t } = useTranslation()
  const pista = useRef(null)
  const pausa = useRef(false)
  const visible = useRef(true)
  const reanudar = useRef(0)
  const [actual, setActual] = useState(0)

  const indice = () => Math.round(pista.current.scrollLeft / pista.current.clientWidth)

  const ir = useCallback((i) => {
    const p = pista.current
    const n = (i + escenas.length) % escenas.length
    // Al dar la vuelta no se recorren todas las fotos: salta directo
    p.scrollTo({ left: n * p.clientWidth, behavior: Math.abs(n - Math.round(p.scrollLeft / p.clientWidth)) > 1 ? 'auto' : 'smooth' })
  }, [])

  // Si la persona interviene, el pase automático espera unos segundos
  const tocar = () => {
    pausa.current = true
    clearTimeout(reanudar.current)
    reanudar.current = setTimeout(() => { pausa.current = false }, REANUDA)
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const p = pista.current
    const ojo = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting }, { threshold: 0.4 })
    ojo.observe(p)
    const reloj = setInterval(() => {
      if (!pausa.current && visible.current && !document.hidden) ir(Math.round(p.scrollLeft / p.clientWidth) + 1)
    }, CADA)
    return () => { clearInterval(reloj); clearTimeout(reanudar.current); ojo.disconnect() }
  }, [ir])

  const tecla = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); tocar(); ir(indice() + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); tocar(); ir(indice() - 1) }
  }
  const id = escenas[actual]

  return (
    <section id="recorrido" className="recorrido">
      <h2>{t('portada.entrar')}</h2>
      <div className="carrusel" role="region" aria-roledescription="carousel" aria-label={t('portada.entrar')}
        onMouseEnter={() => { pausa.current = true }} onMouseLeave={() => { pausa.current = false }}>
        <ul ref={pista} className="pista" tabIndex={0} onKeyDown={tecla} onTouchStart={tocar} onPointerDown={tocar}
          onScroll={() => setActual(indice())}>
          {escenas.map((e, i) => (
            <li key={e} aria-roledescription="slide" aria-label={t(`recorrido.${e}.nombre`)}>
              <img src={foto(e)} alt="" loading={i < 2 ? 'eager' : 'lazy'} draggable="false" />
            </li>
          ))}
        </ul>
        <button className="flecha ant" onClick={() => { tocar(); ir(indice() - 1) }} aria-label="‹"><ChevronLeft size={26} strokeWidth={1.4} /></button>
        <button className="flecha sig" onClick={() => { tocar(); ir(indice() + 1) }} aria-label="›"><ChevronRight size={26} strokeWidth={1.4} /></button>
      </div>
      <div className="puntos" aria-hidden="true">
        {escenas.map((e, i) => <button key={e} tabIndex={-1} className={i === actual ? 'on' : ''} onClick={() => { tocar(); ir(i) }} />)}
      </div>
      <div className="relato" key={id} aria-live="polite">
        <h3>{t(`recorrido.${id}.nombre`)}</h3>
        <p>{t(`recorrido.${id}.texto`)}</p>
      </div>
      <div className="acciones">
        <a className="boton" href="#reservar">{t('nav.reservar')}</a>
        <a className="boton borde" href="https://www.instagram.com/terraneacasarural/" target="_blank" rel="noreferrer"><IconoInstagram size={18} />@terraneacasarural</a>
      </div>
    </section>
  )
}
