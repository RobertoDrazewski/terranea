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

// Portada a pantalla completa: loop continuo de olivar y viñedo; la foto de la hora real queda de respaldo mientras carga
export default function Portada() {
  const { t } = useTranslation()
  const dia = tramos()
  const min = ahoraEnMinutos()
  const [video, setVideo] = useState(0)
  const clips = [useRef(null), useRef(null)]
  const activo = useRef(0)
  const seccion = useRef(null)
  // El video solo se pide si la persona no pidió menos movimiento ni ahorro de datos
  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ahorro = navigator.connection?.saveData
    if (quieto || ahorro) return
    setVideo(1)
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
  // Los dos videos originales, a su velocidad, uno detrás del otro con un fundido
  const pasar = (i) => (e) => {
    const v = e.currentTarget
    if (activo.current !== i || !v.duration) return
    if (v.currentTime < v.duration - 1.2 && !v.ended) return
    const otro = clips[1 - i].current
    if (!otro) return
    activo.current = 1 - i
    otro.currentTime = 0
    otro.play().catch(() => {})
    otro.classList.add('activo')
    v.classList.remove('activo')
  }
  const h = min / 60
  const { pesos, foco } = escenaA(h, dia)

  return (
    <section ref={seccion} className={`portada${video > 0 ? ' con-video' : ''}`} style={{ '--foco': `${foco.toFixed(1)}%` }}>
      <div className="escenas" aria-hidden="true">
        {ESCENAS.map((e) => (
          <img key={e} src={foto(`escena-${e}`)} alt="" decoding="async" fetchPriority={pesos[e] > 0.5 ? 'high' : 'low'} style={{ opacity: pesos[e] || 0 }} />
        ))}
      </div>
      {video > 0 && ['olivar', 'uvas'].map((n, i) => (
        <video key={n} ref={clips[i]} className={`hero-video${i === 0 ? ' activo' : ''}`} src={`/hero/hero-${n}.mp4`} poster={`/hero/hero-${n}.webp`} data-clip={n} autoPlay={i === 0} muted playsInline preload="auto" aria-hidden="true" tabIndex={-1} onTimeUpdate={pasar(i)} onEnded={pasar(i, true)} />
      ))}
      <div className="hero-velo" aria-hidden="true" />
      <div className="portada-texto">
        <h1>{t('portada.titulo')}</h1>
        <p className="solo-lectores">{t('portada.texto')}</p>
      </div>
      <p className="portada-frase">{t('portada.frase')}</p>
    </section>
  )
}
