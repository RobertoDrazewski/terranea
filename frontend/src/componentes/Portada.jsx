import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sun } from 'lucide-react'
import { foto } from '../fotos'
import { hora, luz, tramos } from '../sol'
import { ESCENAS, astro, escenaA } from '../escenas'

const PASO = 5
const ahoraEnMinutos = () => {
  const d = new Date()
  return Math.min(Math.round((d.getHours() * 60 + d.getMinutes()) / PASO) * PASO, 24 * 60 - PASO)
}

// La portada recorre el día de la finca: arranca en la hora real de quien visita y se puede mover
export default function Portada() {
  const { t, i18n } = useTranslation()
  const dia = tramos()
  const [min, setMin] = useState(ahoraEnMinutos)
  const [manual, setManual] = useState(false)
  const [video, setVideo] = useState(false)
  const seccion = useRef(null)
  // El video solo se pide si la persona no pidió menos movimiento ni ahorro de datos
  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ahorro = navigator.connection?.saveData
    setVideo(!quieto && !ahorro)
  }, [])
  // Al bajar, la portada se oscurece y el texto se retira despacio
  useEffect(() => {
    const el = seccion.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const ver = () => {
      raf = 0
      const k = Math.min(Math.max(window.scrollY / (el.offsetHeight * 0.75), 0), 1)
      el.style.setProperty('--bajada', k.toFixed(3))
    }
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ver) }
    ver()
    window.addEventListener('scroll', pedir, { passive: true })
    return () => { window.removeEventListener('scroll', pedir); cancelAnimationFrame(raf) }
  }, [])
  const h = min / 60
  const { pesos, foco } = escenaA(h, dia)
  const { tipo, u } = astro(h, dia)
  const sx = (1 - u) ** 2 * 10 + 2 * (1 - u) * u * 100 + u ** 2 * 190
  const sy = (1 - u) ** 2 * 62 + 2 * (1 - u) * u * -30 + u ** 2 * 62
  const calor = tipo === 'sol' ? luz(u).calor : 0
  const reloj = `${String(Math.floor(h)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

  return (
    <section ref={seccion} className={`portada${video && !manual ? ' con-video' : ''}`} style={{ '--calor': calor.toFixed(3), '--foco': `${foco.toFixed(1)}%` }}>
      <div className="escenas" aria-hidden="true">
        {ESCENAS.map((e) => (
          <img key={e} src={foto(`escena-${e}`)} alt="" decoding="async" fetchPriority={pesos[e] > 0.5 ? 'high' : 'low'} style={{ opacity: pesos[e] || 0 }} />
        ))}
      </div>
      {video && (
        <video className="hero-video" autoPlay muted loop playsInline preload="auto" poster="/hero/poster.webp" aria-hidden="true" tabIndex={-1}>
          <source src="/hero/hero-movil.mp4" type="video/mp4" media="(max-width: 700px)" />
          <source src="/hero/hero.mp4" type="video/mp4" />
        </video>
      )}
      <div className="hero-velo" aria-hidden="true" />
      <div className="portada-texto">
        <h1>{t('portada.titulo')}</h1>
        <p className="solo-lectores">{t('portada.texto')}</p>
      </div>
      <div className="sol">
        <svg viewBox="0 0 200 70" aria-hidden="true">
          <path d="M10 62 Q100 -30 190 62" className="arco-sol" />
          <line x1="0" y1="62" x2="200" y2="62" className="horizonte" />
          <circle cx={sx} cy={Math.min(sy, 62)} r="7" className={`astro ${tipo}`} />
        </svg>
        <label>
          <span>{t('sol.mover')}</span>
          <input type="range" min="0" max={24 * 60 - PASO} step={PASO} value={min} onChange={(e) => { setManual(true); setMin(Number(e.target.value)) }} aria-label={t('sol.hora')} aria-valuetext={reloj} />
        </label>
        <p className="reloj"><strong>{reloj}</strong></p>
        <p><Sun size={18} aria-hidden="true" />{t('sol.ocaso', { hora: hora(dia.pone, i18n.language) })}</p>
      </div>
    </section>
  )
}
