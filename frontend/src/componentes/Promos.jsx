import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { textoPromo } from '../promos'

const hoyMza = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
const sumar = (f, n) => new Date(Date.parse(f) + n * 86_400_000).toISOString().slice(0, 10)

// Período al que lleva el botón: desde el inicio del banner (o hoy) hasta su último día
function periodo(p) {
  const entrada = p.desde > hoyMza() ? p.desde : hoyMza()
  let salida = p.hasta > entrada ? p.hasta : sumar(entrada, 1)
  if (Date.parse(salida) - Date.parse(entrada) > 60 * 86_400_000) salida = sumar(entrada, 60)
  return { entrada, salida }
}

// Carrusel de banners publicados: cada uno se ve completo y su botón lleva a reservar en esas fechas
export default function Promos({ promos }) {
  const { t, i18n } = useTranslation()
  const pista = useRef(null)
  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(false)
  const n = promos?.length || 0

  const ir = useCallback((k) => {
    const el = pista.current
    if (!el || !n) return
    const destino = (k + n) % n
    el.scrollTo({ left: destino * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    setI(destino)
  }, [n])

  useEffect(() => {
    if (n < 2 || pausa) return undefined
    const id = setInterval(() => ir(i + 1), 7000)
    return () => clearInterval(id)
  }, [n, i, pausa, ir])

  if (!n) return null

  const alScrollear = () => {
    const el = pista.current
    if (el) setI(Math.round(el.scrollLeft / el.clientWidth))
  }
  const reservar = (p) => {
    window.dispatchEvent(new CustomEvent('terranea:fechas', { detail: periodo(p) }))
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const rango = (p) => {
    const f = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })
    return `${f(periodo(p).entrada)} - ${f(p.hasta)}`
  }

  return (
    <section className="promos" aria-roledescription="carousel" aria-label={t('nav.reservar')} onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onTouchStart={() => setPausa(true)}>
      <div className="promos-pista" ref={pista} onScroll={alScrollear}>
        {promos.map((p, k) => {
          const x = textoPromo(p, i18n.language)
          return (
            <article key={k} className="promo-slide" aria-hidden={k !== i} style={p.imagen ? { backgroundImage: `url(${p.imagen})`, '--img': `url(${p.imagen})` } : undefined}>
              <div className="promo-cuerpo">
                <div className="promo-texto">
                  {!p.imagen && <Star size={28} />}
                  <h2>{x.titulo}</h2>
                  {x.texto && <p>{x.texto}</p>}
                  <p className="promo-fechas">{rango(p)}</p>
                  <button className="boton promo-boton" onClick={() => reservar(p)} tabIndex={k === i ? 0 : -1}>{t('nav.reservar')}</button>
                </div>
                {p.descuento_pct > 0 && <span className="promo-sello"><b>-{p.descuento_pct}%</b>{x.etiqueta}</span>}
              </div>
            </article>
          )
        })}
      </div>
      {n > 1 && (
        <>
          <button className="promos-flecha izq" onClick={() => ir(i - 1)} aria-label="‹"><ChevronLeft size={26} /></button>
          <button className="promos-flecha der" onClick={() => ir(i + 1)} aria-label="›"><ChevronRight size={26} /></button>
          <div className="promos-puntos">{promos.map((_, k) => <button key={k} className={k === i ? 'activo' : ''} onClick={() => ir(k)} aria-label={`${k + 1}/${n}`} />)}</div>
        </>
      )}
    </section>
  )
}
