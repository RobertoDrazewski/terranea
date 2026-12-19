import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, ChefHat, ChevronLeft, ChevronRight, CircleParking, Disc3, ExternalLink, Info, Leaf, MessageCircle, Send, ShieldCheck, Sunset, Toilet, Utensils, Wine } from 'lucide-react'
import { api } from '../api'
import { foto } from '../fotos'
import { hora, tramos } from '../sol'
import { WHATSAPP } from './WhatsApp'
import IconoInstagram from './Icono'

const INSTAGRAM = 'https://www.instagram.com/terraneacasarural/'
const CHEF = 'https://privatechefmendoza.com.ar/'
const CHEF_IG = 'https://www.instagram.com/privatechefmendoza/'
const ITEMS_SUNSET = [[CircleParking, 'estacionamiento'], [Toilet, 'banos'], [Wine, 'degustacion'], [Disc3, 'dj']]

function Sunsets() {
  const { t, i18n } = useTranslation()
  const [fechas, setFechas] = useState([])
  useEffect(() => { api('/sunsets').then(setFechas).catch(() => {}) }, [])
  const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <article id="sunsets" className="exp-slide">
      <figure className="exp-foto">
        <img src={foto('sunset')} alt={t('sunsets.alt')} width="1152" height="864" loading="lazy" />
        {!fechas.length && <figcaption className="lanza-cartel">{t('sunsets.proximamente')}</figcaption>}
      </figure>
      <div className="exp-cuerpo">
        <div className="duo-titulo"><Sunset size={30} strokeWidth={1.3} aria-hidden="true" /><h2>{t('sunsets.titulo')}</h2></div>
        <p>{t('sunsets.texto')}</p>
        <ul className="duo-lista">
          {ITEMS_SUNSET.map(([Icono, k]) => <li key={k}><Icono size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t(`sunsets.${k}`)}</p></li>)}
        </ul>
        {fechas.length > 0 && (
          <ul id="sunsets-fechas" className="exp-fechas">
            {fechas.map((s) => (
              <li key={s.fecha}>
                <div>
                  <strong>{dia(s.fecha)}</strong>
                  <span>{t('sunsets.ocaso', { hora: hora(tramos(s.fecha).pone, i18n.language) })}</span>
                  {s.menu && <p><Utensils size={18} aria-hidden="true" />{s.menu}</p>}
                  {s.maridaje && <p><Wine size={18} aria-hidden="true" />{s.maridaje}</p>}
                </div>
                <a className="boton claro" target="_blank" rel="noreferrer" href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`${t('sunsets.consultar')}: ${dia(s.fecha)}`)}`}><MessageCircle size={18} />{t('sunsets.consultar')}</a>
              </li>
            ))}
          </ul>
        )}
        {!fechas.length && <p className="duo-nota">{t('sunsets.organizando')}</p>}
        <a className="boton claro" href={INSTAGRAM} target="_blank" rel="noreferrer"><IconoInstagram size={20} />{t('sunsets.instagram')}</a>
      </div>
    </article>
  )
}

function Eventos() {
  const { t } = useTranslation()
  const [estado, setEstado] = useState('')
  const [abierto, setAbierto] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    const f = e.target
    const d = Object.fromEntries(new FormData(f))
    const texto = `EVENTO EN LA FINCA. Fecha estimada: ${d.fecha || 'sin definir'}. Personas: ${d.personas}.\n${d.texto || ''}`
    try {
      await api('/contacto', { metodo: 'POST', cuerpo: { nombre: d.nombre, email: d.email, telefono: d.telefono, texto } })
      f.reset()
      setEstado('enviado')
    } catch { setEstado('fallo') }
  }
  return (
    <article id="eventos" className="exp-slide">
      <figure className="exp-foto">
        <img src={foto('eventos')} alt={t('eventos.alt')} width="1152" height="864" loading="lazy" />
      </figure>
      <div className="exp-cuerpo">
        <div className="duo-titulo"><Wine size={30} strokeWidth={1.3} aria-hidden="true" /><h2>{t('eventos.titulo')}</h2></div>
        {!abierto && <p>{t('eventos.texto')}</p>}
        {!abierto ? (
          <>
            <ul className="duo-lista">
              <li><Info size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t('eventos.mas20')}</p></li>
              <li><ShieldCheck size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t('eventos.casa')}</p></li>
              <li><Leaf size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t('eventos.tranquilidad')}</p></li>
            </ul>
            <button type="button" className="boton claro" onClick={() => setAbierto(true)}><Send size={20} />{t('eventos.enviar')}</button>
          </>
        ) : (
          <form id="consultar-evento" className="exp-form" onSubmit={enviar}>
            <label>{t('formulario.nombre')}<input name="nombre" required /></label>
            <label>{t('formulario.email')}<input name="email" type="email" required /></label>
            <label>{t('formulario.telefono')}<input name="telefono" type="tel" /></label>
            <label>{t('eventos.fecha')}<input name="fecha" type="date" /></label>
            <label>{t('eventos.personas')}<input name="personas" type="number" min="2" max="500" required /></label>
            <label className="ancho">{t('eventos.mensaje')}<textarea name="texto" rows="2" /></label>
            <div className="exp-form-acciones">
              <button className="boton claro" type="submit"><Send size={20} />{t('eventos.enviar')}</button>
              <button type="button" className="enlace" onClick={() => setAbierto(false)}>‹</button>
            </div>
            {estado && <p role="status" className={estado === 'fallo' ? 'error' : ''}>{t(`contacto.${estado}`)}</p>}
          </form>
        )}
      </div>
    </article>
  )
}

function Chef() {
  const { t } = useTranslation()
  return (
    <article id="chef-privado" className="exp-slide">
      <figure className="exp-foto">
        <img src={foto('w-chef-retrato')} alt={t('chef.titulo')} width="1598" height="1414" loading="lazy" />
        <span className="placa-chef"><img src="/logo-private-chef.svg" alt="Private Chef Mendoza" width="120" height="120" loading="lazy" /></span>
      </figure>
      <div className="exp-cuerpo">
        <div className="duo-titulo"><ChefHat size={30} strokeWidth={1.3} aria-hidden="true" /><h2>{t('chef.titulo')}</h2></div>
        <p>{t('chef.texto')}</p>
        <p>{t('chef.disponibilidad')}</p>
        <p>{t('chef.capacidad', { n: 7 })}</p>
        <div className="acciones">
          <a className="boton claro" href={CHEF} target="_blank" rel="noreferrer"><ExternalLink size={18} />{t('chef.web')}</a>
          <a className="boton claro" href={CHEF_IG} target="_blank" rel="noreferrer"><Camera size={18} />{t('chef.ig')}</a>
        </div>
      </div>
    </article>
  )
}

const PESTAÑAS = [[Sunset, 'sunsets', 'nav.sunsets'], [Wine, 'eventos', 'nav.eventos'], [ChefHat, 'chef', 'chef.titulo']]

// Sunsets, eventos y chef privado en un solo bloque que se desliza hacia los costados
export default function Experiencias() {
  const { t } = useTranslation()
  const pista = useRef(null)
  const [i, setI] = useState(0)
  const n = PESTAÑAS.length

  const ir = useCallback((k) => {
    const el = pista.current
    const hijo = el?.children[(k + n) % n]
    if (!hijo) return
    el.scrollTo({ left: hijo.offsetLeft - (el.clientWidth - hijo.clientWidth) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [n])

  // La altura sigue al bloque activo: no queda espacio vacío debajo de los más cortos
  useEffect(() => {
    const el = pista.current
    if (!el) return undefined
    const ajustar = () => { const h = el.children[i]?.offsetHeight; if (h) el.style.height = `${h + 2}px` }
    ajustar()
    const ro = new ResizeObserver(ajustar)
    Array.from(el.children).forEach((c) => ro.observe(c))
    return () => ro.disconnect()
  }, [i])

  const alScrollear = () => {
    const el = pista.current
    if (!el) return
    const centro = el.scrollLeft + el.clientWidth / 2
    let mejor = 0, dist = Infinity
    Array.from(el.children).forEach((h, k) => { const d = Math.abs(h.offsetLeft + h.clientWidth / 2 - centro); if (d < dist) { dist = d; mejor = k } })
    setI(mejor)
  }

  return (
    <section className="exp" aria-label={t('nav.experiencias')}>
      <div className="exp-pestañas" role="tablist">
        {PESTAÑAS.map(([Icono, id, clave], k) => (
          <button key={id} role="tab" aria-selected={k === i} className={k === i ? 'activa' : ''} onClick={() => ir(k)}><Icono size={22} strokeWidth={1.5} /><span>{t(clave)}</span></button>
        ))}
      </div>
      <div className="exp-marco">
        <div className="exp-pista" ref={pista} onScroll={alScrollear} data-activa={i}>
          <Sunsets />
          <Eventos />
          <Chef />
        </div>
        <button className="promos-flecha izq" onClick={() => ir(i - 1)} aria-label="‹"><ChevronLeft size={26} /></button>
        <button className="promos-flecha der" onClick={() => ir(i + 1)} aria-label="›"><ChevronRight size={26} /></button>
      </div>
    </section>
  )
}
