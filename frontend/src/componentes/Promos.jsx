import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, ChefHat, Star, Sunset, X } from 'lucide-react'
import { api } from '../api'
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
const campos = (e) => Object.fromEntries(new FormData(e.target))

// Reserva de lugares en un evento publicado: se confirma al instante y se paga en el evento
function ReservaEvento({ e, cerrar, alReservar }) {
  const { t, i18n } = useTranslation()
  const [estado, setEstado] = useState('')
  const [error, setError] = useState('')
  const dia = new Date(`${e.fecha}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
  const enviar = async (ev) => {
    ev.preventDefault()
    setError('')
    setEstado('enviando')
    try {
      await api(`/eventos/${e.id}/reservar`, { metodo: 'POST', cuerpo: { ...campos(ev), personas: Number(new FormData(ev.target).get('personas')), idioma: i18n.language } })
      setEstado('ok')
      alReservar()
    } catch (x) {
      setEstado('')
      setError(x.datos?.error === 'completo' ? t('evento.errCompleto') : x.datos?.error === 'repetida' ? t('evento.errRepetida') : x.datos?.error === 'datos' ? t('evento.errDatos') : t('evento.errGeneral'))
    }
  }
  return (
    <div className="evento-velo" role="dialog" aria-modal="true" aria-label={t('evento.reservar')} onClick={(x) => x.target === x.currentTarget && cerrar()}>
      <div className="evento-modal">
        <button className="evento-cerrar" onClick={cerrar} aria-label={t('evento.cerrar')}><X size={24} /></button>
        <h3>{e.titulo || t(`evento.${e.tipo}`)}</h3>
        <p className="evento-cuando">{dia} {t('evento.desde')} {e.hora}</p>
        {estado === 'ok' ? (
          <>
            <p role="status">{t('evento.ok', { fecha: dia })}</p>
            <button className="boton" onClick={cerrar}>{t('evento.cerrar')}</button>
          </>
        ) : (
          <form onSubmit={enviar}>
            <label>{t('evento.nombre')}<input name="nombre" required maxLength="80" autoComplete="name" /></label>
            <label>{t('evento.email')}<input name="email" type="email" required autoComplete="email" /></label>
            <label>{t('evento.telefono')}<input name="telefono" type="tel" required maxLength="40" autoComplete="tel" /></label>
            <label>{t('evento.personas')}<input name="personas" type="number" min="1" max={Math.min(20, e.libres)} defaultValue="2" required inputMode="numeric" /></label>
            <p className="evento-nota">{t('evento.pagoEnEvento')}</p>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="boton" disabled={estado === 'enviando'}>{t('evento.enviar')}</button>
          </form>
        )}
      </div>
    </div>
  )
}

export default function Promos({ promos: banners, eventos = [], recargar }) {
  const { t, i18n } = useTranslation()
  const [abierto, setAbierto] = useState(null)
  const promos = [...(banners || []), ...eventos.map((e) => ({ evento: e }))]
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
          if (p.evento) {
            const e = p.evento
            const Icono = e.tipo === 'chef' ? ChefHat : Sunset
            const dia = new Date(`${e.fecha}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
            return (
              <article key={`e${e.id}`} className="promo-slide promo-evento" aria-hidden={k !== i}>
                <div className="promo-cuerpo">
                  <div className="promo-texto">
                    <Icono size={28} />
                    <h2>{e.titulo || t(`evento.${e.tipo}`)}</h2>
                    <p>{dia} {t('evento.desde')} {e.hora}{e.lugar ? ` · ${e.lugar}` : ''}</p>
                    {e.notas && <p>{e.notas}</p>}
                    <p className="promo-fechas">{e.libres > 0 ? t('evento.libres', { n: e.libres }) : t('evento.completo')}{e.precio_usd > 0 ? ` · ${t('evento.porPersona', { n: e.precio_usd })}` : ''}</p>
                    <button className="boton promo-boton" disabled={e.libres < 1} onClick={() => setAbierto(e)} tabIndex={k === i ? 0 : -1}>{t('evento.reservar')}</button>
                  </div>
                </div>
              </article>
            )
          }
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
      {abierto && <ReservaEvento e={abierto} cerrar={() => setAbierto(null)} alReservar={() => recargar?.()} />}
    </section>
  )
}
