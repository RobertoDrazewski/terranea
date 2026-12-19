import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { foto } from '../fotos'
import { tramos } from '../sol'
import { ESCENAS, escenaA } from '../escenas'

const PASO = 5
const ahoraEnMinutos = () => {
  const d = new Date()
  return Math.min(Math.round((d.getHours() * 60 + d.getMinutes()) / PASO) * PASO, 24 * 60 - PASO)
}

// Portada a pantalla completa: video de la finca; la foto de la hora real queda de respaldo mientras carga
export default function Portada() {
  const { t } = useTranslation()
  const dia = tramos()
  const min = ahoraEnMinutos()
  const [video, setVideo] = useState(0)
  const seccion = useRef(null)
  // El video solo se pide si la persona no pidió menos movimiento ni ahorro de datos
  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ahorro = navigator.connection?.saveData
    if (quieto || ahorro) return
    // Cada visita muestra una toma distinta: se elige al azar y no repite la anterior
    let previo = 0
    try { previo = Number(sessionStorage.getItem('terranea-hero')) || 0 } catch { /* sin almacenamiento */ }
    const opciones = [1, 2, 3, 4].filter((n) => n !== previo)
    const n = opciones[Math.floor(Math.random() * opciones.length)]
    try { sessionStorage.setItem('terranea-hero', String(n)) } catch { /* sin almacenamiento */ }
    setVideo(n)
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

  return (
    <section ref={seccion} className={`portada${video > 0 ? ' con-video' : ''}`} style={{ '--foco': `${foco.toFixed(1)}%` }}>
      <div className="escenas" aria-hidden="true">
        {ESCENAS.map((e) => (
          <img key={e} src={foto(`escena-${e}`)} alt="" decoding="async" fetchPriority={pesos[e] > 0.5 ? 'high' : 'low'} style={{ opacity: pesos[e] || 0 }} />
        ))}
      </div>
      {video > 0 && (
        <video key={video} className="hero-video" autoPlay muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1}>
          <source src={`/hero/c${video}m.mp4`} type="video/mp4" media="(max-width: 700px)" />
          <source src={`/hero/c${video}.mp4`} type="video/mp4" />
        </video>
      )}
      <div className="hero-velo" aria-hidden="true" />
      <div className="portada-texto">
        <h1>{t('portada.titulo')}</h1>
        <p className="solo-lectores">{t('portada.texto')}</p>
      </div>
    </section>
  )
}
