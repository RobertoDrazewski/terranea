import { useTranslation } from 'react-i18next'
import { Menu as IconoMenu, X, Lock, Globe, Sprout, Droplets, Droplet, Leaf, House, Apple, Bath, BedDouble, Mail, Phone, Waves, BookOpen, Car, ChefHat, Coffee, CookingPot, Flame, Grape, Landmark, MapPin, Mountain, Sofa, Star, Trees, Utensils, Wifi, Wine, Hand, Package, Armchair, Users, Heart } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import VideoVino from './componentes/VideoVino.jsx'
import { api } from './api'
import Chat from './componentes/Chat'
import Contacto from './componentes/Contacto'
import { idiomas, rutaDe } from './i18n'
import Promos from './componentes/Promos'
import Experiencias from './componentes/Experiencias'
import { ChefPrivado } from './componentes/Eventos'
import Capitulo from './componentes/Capitulo'
import { foto, logo } from './fotos'
import Reserva, { WHATSAPP } from './componentes/Reserva'
import Portada from './componentes/Portada'
import Carrusel from './componentes/Carrusel'
import Sonido from './componentes/Sonido'
import { iniciarParalaje } from './paralaje'
import Clima from './componentes/Clima'
import IconoInstagram from './componentes/Icono'
import BotonCompartir from './componentes/BotonCompartir'

const servicios = [['habitaciones', BedDouble, 'w-dormitorio'], ['estar', Sofa, 'w-estar'], ['bano', Bath, 'w-bano'], ['cocina', CookingPot, 'w-cocina'], ['comedor', Utensils, 'w-comedor'],
  ['jardines', Trees, 'w-jardin'], ['desayuno', Coffee, 'w-desayuno2'], ['wifi', Wifi, 'w-wifi'], ['parrilla', Flame, 'w-parrilla'], ['estacionamiento', Car, 'w-estacionamiento']]
const NOMBRES = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français', it: 'Italiano', de: 'Deutsch', nl: 'Nederlands', pl: 'Polski', zh: '中文', ja: '日本語', ko: '한국어', ru: 'Русский' }
const ecologia = [['riego', Droplets, 'v-pradera-laguna'], ['agua', Droplet, 'v-laguna-orilla'], ['huerta', Sprout, 'v-hojas-verde']]
const proceso = [['uva', Grape], ['vendimia', Hand], ['cajones', Package], ['embotellado', Wine]]
const experiencias = [['bodegas', Wine, 'e-bodega'], ['gastronomia', Utensils, 'e-gastro'], ['vinedo', Grape, 'e-vine'], ['aventura', Mountain, 'e-aventura'], ['cultura', BookOpen, 'e-cultura'], ['city', Landmark, 'e-city']]
const galeriaMendoza = ['m-aconcagua', 'm-fuente', 'm-giol']

const partes = [['laguna', 'v-laguna-nubes', Waves], ['vinedos', 'v-vinedo-alamos', Grape]]
const galeriaCasa = ['w-estar', 'w-comedor', 'w-cocina', 'w-dormitorio', 'w-sala', 'w-chimenea', 'w-ajedrez', 'w-bano', 'w-desayuno', 'w-vinos']
const galeriaFinca = ['v-laguna-orilla', 'w-olivos-bici', 'v-vinedo-cielo', 'w-muelle', 'v-olivar-verano', 'w-jardin', 'v-laguna-lavanda', 'w-olivos-paseo', 'v-olivar-claro', 'w-noche', 'v-pradera-laguna', 'v-vinedo-alto', 'v-laguna-nubes']
const racimos = ['uvas-racimos', 'parra-uvas', 'hoja-roja', 'parra-luz']

const irA = (id) => (e) => {
  e.preventDefault()
  document.getElementById(id).scrollIntoView({ behavior: 'smooth' })
}

let cerrarMenu = () => {}
const Enlace = ({ a, children, ...resto }) => <a href={`#${a}`} onClick={(e) => { cerrarMenu(); irA(a)(e) }} {...resto}>{children}</a>

// Los bloques entran desde lados opuestos al bajar: texto por un lado, imágenes por el otro, y se alterna en cada sección
function useEntradas() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const raiz = document.documentElement
    const secciones = [...document.querySelectorAll('main > section')]
    const textos = '.bloque, .vino-texto, .intro > *'
    const medios = '.carril, .nosotros-fotos, .exp-pista, .promos-pista, iframe, .reserva-cuerpo'
    const marcados = []
    secciones.forEach((sec, i) => {
      if (sec.classList.contains('portada')) return
      const d = i % 2 ? 1 : -1
      sec.querySelectorAll(textos).forEach((el) => { el.dataset.entra = d > 0 ? 'der' : 'izq'; marcados.push(el) })
      sec.querySelectorAll(medios).forEach((el) => { if (!el.closest('[data-entra]')) { el.dataset.entra = d > 0 ? 'izq' : 'der'; marcados.push(el) } })
    })
    raiz.classList.add('con-entradas')
    const ojo = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('entro'); ojo.unobserve(e.target) }
    }), { rootMargin: '0px 0px -12% 0px', threshold: 0.08 })
    marcados.forEach((el) => ojo.observe(el))
    return () => { ojo.disconnect(); raiz.classList.remove('con-entradas'); marcados.forEach((el) => { delete el.dataset.entra; el.classList.remove('entro') }) }
  }, [])
}


// Las palabras gigantes de cada sección se corren hacia un lado mientras se baja
function useDeriva() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const els = [...document.querySelectorAll('.palabra')]
    let raf = 0
    const ver = () => {
      raf = 0
      const vh = window.innerHeight
      els.forEach((el, i) => {
        const r = el.getBoundingClientRect()
        if (r.bottom < -vh * .5 || r.top > vh * 1.5) return
        const p = Math.max(-1.2, Math.min(1.2, (r.top + r.height / 2 - vh / 2) / vh))
        el.style.setProperty('--dx', `${(p * 12 * (i % 2 ? 1 : -1)).toFixed(2)}vw`)
      })
    }
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ver) }
    ver()
    window.addEventListener('scroll', pedir, { passive: true })
    window.addEventListener('resize', pedir)
    return () => { window.removeEventListener('scroll', pedir); window.removeEventListener('resize', pedir); cancelAnimationFrame(raf) }
  }, [])
}

export default function App() {
  const { t, i18n } = useTranslation()
  const [menu, setMenu] = useState(false)
  useEntradas()
  useDeriva()
  const [arriba, setArriba] = useState(true)
  const cerrarRef = useRef(null)
  useEffect(() => {
    const ver = () => setArriba(window.scrollY < 60)
    ver()
    window.addEventListener('scroll', ver, { passive: true })
    return () => window.removeEventListener('scroll', ver)
  }, [])
  useEffect(() => {
    if (!menu) return
    document.body.style.overflow = 'hidden'
    cerrarRef.current?.focus()
    const tecla = (e) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', tecla)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', tecla) }
  }, [menu])
  cerrarMenu = () => { document.body.style.overflow = ''; setMenu(false) }
  const [sitio, setSitio] = useState(null)
  useEffect(() => { document.title = `${t('extra.titulo')} | ${t('portada.titulo')}` }, [t])
  useEffect(() => iniciarParalaje(), [])
  useEffect(() => { api('/sitio').then(setSitio).catch(() => {}) }, [])
  const idioma = () => (
    <label className="idiomas">
      <Globe size={18} aria-hidden="true" />
      <select aria-label="Language" value={i18n.language} onChange={(e) => cambiarIdioma(e.target.value)}>
        {idiomas.map((l) => <option key={l} value={l}>{NOMBRES[l]}</option>)}
      </select>
    </label>
  )
  const cambiarIdioma = (l) => {
    if (window.location.protocol === 'file:') return i18n.changeLanguage(l)
    window.location.assign(rutaDe(l) + window.location.hash)
  }
  return (
    <>
      <header className={`cabecera${arriba ? ' arriba' : ''}`}>
        <button type="button" className="menu-abrir" onClick={() => setMenu(true)} aria-expanded={menu} aria-controls="menu">
          <IconoMenu size={22} strokeWidth={1.4} aria-hidden="true" /><span>{t('nav.menu')}</span>
        </button>
        <a className="marca" href={rutaDe(i18n.language)} aria-label="Terranea Casa Rural"><img src={logo} alt="" /></a>
        <div className="cab-der">
          {idioma()}
          <Enlace a="reservar" className="boton">{t('nav.reservar')}</Enlace>
        </div>
      </header>

      <div id="menu" className={`menu-pantalla${menu ? ' abierto' : ''}`} role="dialog" aria-modal="true" aria-label={t('nav.menu')} aria-hidden={!menu} inert={!menu}>
        <div className="menu-cabeza">
          <button type="button" className="menu-abrir" onClick={() => setMenu(false)} ref={cerrarRef}>
            <X size={22} strokeWidth={1.4} aria-hidden="true" /><span>{t('nav.cerrar')}</span>
          </button>
          <img className="menu-logo" src={logo} alt="" />
          <span />
        </div>
        <nav className="menu-enlaces">
          {['casa', 'finca', 'nosotros', 'sunsets', 'eventos', 'ubicacion', 'contacto'].map((s) => <Enlace key={s} a={s}>{t(`nav.${s}`)}</Enlace>)}
          <Enlace a="reservar" className="menu-reservar">{t('nav.reservar')}</Enlace>
        </nav>
        <div className="menu-pie">{idioma()}</div>
      </div>

      <main>
        <Portada Enlace={Enlace} />

        <section className="para" aria-labelledby="para-titulo">
          <h2 id="para-titulo">{t('para.titulo')}</h2>
          <ul>
            {[['mayores', Armchair], ['familias', Users], ['parejas', Heart], ['amigos', Wine]].map(([k, Icono]) => (
              <li key={k}><Icono size={28} strokeWidth={1.3} aria-hidden="true" /><span>{t(`para.${k}`)}</span></li>
            ))}
          </ul>
        </section>

        <section id="casa" className="franja">
          <p className="palabra" aria-hidden="true">{t('nav.casa')}</p>
          <Carrusel etiqueta={t('nav.casa')} clase="ancho">
            {galeriaCasa.map((n) => <img key={n} src={foto(n)} alt="" loading="lazy" draggable="false" />)}
          </Carrusel>
        </section>

        <Promos promos={sitio?.promos} eventos={sitio?.eventos} recargar={() => api('/sitio').then(setSitio).catch(() => {})} />

        <Capitulo id="gustos" fino={t('cap.gustos.a')} fuerte={t('cap.gustos.b')} linea={t('cap.gustos.linea')} imagen="w-desayuno" lado={-1} />

        <ChefPrivado />

        <section id="servicios" className="deslizable tierra">
          <div className="hierba" aria-hidden="true"><i data-deriva="0.05" /><i data-deriva="-0.09" className="b" /></div>
          <div className="bloque"><h2>{t('servicios.titulo')}</h2></div>
          <Carrusel etiqueta={t('servicios.titulo')} clase="tarjetas chicas" velocidad={0.35}>
            {servicios.map(([k, Icono, img]) => (
              <article className={`tarjeta${img ? '' : ' sin-foto'}`} key={k}>
                {img && <img src={foto(img)} alt="" loading="lazy" draggable="false" />}
                <div className="tarjeta-texto"><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`servicios.${k}.nombre`)}</h3><p>{t(`servicios.${k}.texto`)}</p></div></div>
              </article>
            ))}
          </Carrusel>
        </section>

        <Capitulo id="finca" fino={t('cap.finca.a')} fuerte={t('cap.finca.b')} linea={t('cap.finca.linea')} imagen="v-laguna-nubes" lado={1} />

        <section id="finca-partes" className="finca oliva">
          <div className="nubes" aria-hidden="true"><i data-deriva="0.12" /><i data-deriva="-0.07" className="b" /></div>
          <p className="palabra" aria-hidden="true">{t('nav.finca')}</p>
          <div className="bloque"><h2>{t('finca.titulo')}</h2><p>{t('finca.texto')}</p></div>
          <Carrusel etiqueta={t('finca.titulo')} clase="tarjetas" velocidad={0.4}>
            {partes.map(([k, img, Icono]) => (
              <article className="tarjeta" key={k}>
                <img src={foto(img)} alt="" loading="lazy" draggable="false" />
                <div className="tarjeta-texto"><Icono size={30} strokeWidth={1.3} /><div><h3>{t(`finca.${k}.nombre`)}</h3><p>{t(`finca.${k}.texto`)}</p></div></div>
              </article>
            ))}
          </Carrusel>
        </section>

        <section className="franja">
          <Carrusel etiqueta={t('finca.titulo')} clase="ancho" velocidad={0.7}>
            {galeriaFinca.map((n) => <img key={n} src={foto(n)} alt="" loading="lazy" draggable="false" />)}
          </Carrusel>
        </section>

        <section id="eco" className="deslizable patina">
          <div className="bloque"><h2>{t('eco.titulo')}</h2><p>{t('eco.texto')}</p></div>
          <Carrusel etiqueta={t('eco.titulo')} clase="tarjetas chicas" velocidad={0.35}>
            {ecologia.map(([k, Icono, img]) => (
              <article className="tarjeta" key={k}>
                <img src={foto(img)} alt="" loading="lazy" draggable="false" />
                <div className="tarjeta-texto"><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`eco.${k}.nombre`)}</h3><p>{t(`eco.${k}.texto`)}</p></div></div>
              </article>
            ))}
          </Carrusel>
        </section>

        <Capitulo id="vino-cap" fino={t('cap.vino.a')} fuerte={t('cap.vino.b')} linea={t('cap.vino.linea')} imagen="v-vinedo-cielo" lado={-1} />

        <section id="vino" className="vino oliva">
          <div className="nubes" aria-hidden="true"><i data-deriva="-0.1" /><i data-deriva="0.06" className="b" /></div>
          <div className="vino-cabeza">
            <div className="vino-texto">
              <h2>{t('vino.titulo')}</h2>
              <p>{t('vino.texto')}</p>
            </div>
            <VideoVino />
          </div>
          <Carrusel etiqueta={t('proceso.titulo')} clase="tarjetas" velocidad={0.4}>
            <article className="tarjeta"><img src={foto('h-vino')} alt={t('vino.titulo')} loading="lazy" draggable="false" /></article>
            {proceso.map(([k, Icono]) => (
              <article className="tarjeta" key={k}>
                <img src={foto(`h-proc-${k}`)} alt={t(`proceso.${k}.nombre`)} loading="lazy" draggable="false" />
                <div className="tarjeta-texto"><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`proceso.${k}.nombre`)}</h3><p>{t(`proceso.${k}.texto`)}</p></div></div>
              </article>
            ))}
            {racimos.map((n) => <article className="tarjeta" key={n}><img src={foto(`v-${n}`)} alt="" loading="lazy" draggable="false" /></article>)}
          </Carrusel>
        </section>

        <Capitulo id="aceite-cap" fino={t('cap.aceite.a')} fuerte={t('cap.aceite.b')} linea={t('cap.aceite.linea')} imagen="v-olivar-verano" lado={1} />

        <section id="aceite" className="vino oliva verde">
          <div className="nubes" aria-hidden="true"><i data-deriva="0.08" /></div>
          <div className="vino-texto">
            <h2>{t('eco.aceite.nombre')}</h2>
            <p>{t('eco.aceite.texto')}</p>
          </div>
          <Carrusel etiqueta={t('eco.aceite.nombre')} clase="tarjetas" velocidad={0.4}>
            <article className="tarjeta"><img src={foto('v-olivar-sendero')} alt="" loading="lazy" draggable="false" /></article>
            <article className="tarjeta alta"><img src={foto('aceite-2')} alt={t('eco.aceite.nombre')} loading="lazy" draggable="false" /></article>
            <article className="tarjeta"><img src={foto('v-olivar-verano')} alt="" loading="lazy" draggable="false" /></article>
            <article className="tarjeta alta"><img src={foto('aceite-3')} alt={t('eco.aceite.nombre')} loading="lazy" draggable="false" /></article>
            <article className="tarjeta"><img src={foto('v-olivar-claro')} alt="" loading="lazy" draggable="false" /></article>
          </Carrusel>
        </section>

        <section id="nosotros" className="nosotros">
          <div className="nosotros-fotos">
            <figure className="ancha"><img src={foto('h-anfitriones')} alt="" loading="lazy" /><figcaption><p>{t('nosotros.p1')}</p></figcaption></figure>
            {['q-vendimia', 'q-vinedo', 'q-perro', 'q-don', 'q-arbol'].map((n) => <img key={n} src={foto(n)} alt="" loading="lazy" />)}
          </div>
          <div className="bloque">
            <h2>{t('nosotros.titulo')}</h2>
            <p>{t('nosotros.p2')}</p>
          </div>
        </section>

        <Experiencias />

        <section id="experiencias" className="deslizable tierra">
          <div className="hierba" aria-hidden="true"><i data-deriva="-0.06" /><i data-deriva="0.08" className="b" /></div>
          <p className="palabra" aria-hidden="true">{t('nav.experiencias')}</p>
          <div className="bloque"><h2>{t('lista.titulo')}</h2><p>{t('lista.texto')}</p></div>
          <Carrusel etiqueta={t('lista.titulo')} clase="tarjetas chicas" velocidad={0.35}>
            {experiencias.map(([k, Icono, img]) => (
              <article className={`tarjeta${img ? '' : ' sin-foto'}`} key={k}>
                {img && <img src={foto(img)} alt="" loading="lazy" draggable="false" />}
                <div className="tarjeta-texto"><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`lista.${k}`)}</h3><p>{t(`listaDesc.${k}`)}</p></div></div>
              </article>
            ))}
          </Carrusel>
          <Carrusel etiqueta={t('lista.titulo')} clase="ancho">
            {galeriaMendoza.map((n) => <img key={n} src={foto(n)} alt="" loading="lazy" draggable="false" />)}
          </Carrusel>
          <div className="bloque ruta"><h2>{t('ruta.titulo')}</h2><p>{t('ruta.texto')}</p><a className="boton" href="#contacto">{t('ruta.boton')}</a></div>
        </section>

        <section id="ubicacion" className="bloque ubicacion">
          <div>
            <h2>{t('ubicacion.titulo')}</h2>
            <p>{t('ubicacion.texto')}</p>
            <p className="llegar">{t('ubicacion.llegar')}</p>
            <p className="valoracion"><Star size={20} fill="currentColor" />{t('ubicacion.nota')}</p>
            <a className="boton" target="_blank" rel="noreferrer" href="https://maps.app.goo.gl/JWvTJJFBWgi9aytQ6"><MapPin size={20} />{t('ubicacion.ver')}</a>
          </div>
          <iframe title={t('extra.mapa')} loading="lazy" src="https://www.google.com/maps?q=-33.0178017,-68.7336303&z=15&output=embed" />
        </section>

        <Clima />

        <Reserva sitio={sitio} />
        <Contacto />
      </main>

      <footer className="pie">
        <img className="pie-foto" src={foto('v-hojas-verde')} alt="" loading="lazy" />
        <div className="pie-cuerpo">
          <img className="pie-logo" src={logo} alt="Terranea Casa Rural" />
          <address>
            <p>Espejo 5683, Russell, Maipú, Mendoza</p>
            <p><Phone size={16} aria-hidden="true" /><a href="tel:+5492615708475">+54 9 261 5708475</a></p>
            <p><Phone size={16} aria-hidden="true" /><a href="tel:+5492615023320">+54 9 261 5023320</a></p>
            <p><Mail size={16} aria-hidden="true" /><a href="mailto:info@terraneacasarural.com">info@terraneacasarural.com</a></p>
          </address>
          <nav className="pie-enlaces" aria-label="Terranea">
            {['casa', 'finca', 'nosotros', 'sunsets', 'eventos', 'ubicacion', 'contacto'].map((s) => <Enlace key={s} a={s}>{t(`nav.${s}`)}</Enlace>)}
          </nav>
          <p className="redes"><a href="https://www.instagram.com/terraneacasarural/" target="_blank" rel="noreferrer" aria-label="Instagram"><IconoInstagram size={22} /></a><BotonCompartir /></p>
        </div>
        <div className="pie-base">
          <a className="acceso" href="/panel"><Lock size={16} />{t('nav.admin')}</a>
          <p className="firma">Powered by <a href="https://puma-code.com" target="_blank" rel="noreferrer">Puma Code</a></p>
        </div>
      </footer>
      <Sonido />
      <Chat />
    </>
  )
}
