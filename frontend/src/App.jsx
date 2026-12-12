import { useTranslation } from 'react-i18next'
import { Lock, Globe, Sun, Sprout, Droplets, Droplet, Leaf, House, Apple, Bath, BedDouble, Mail, Phone, Waves, BookOpen, Camera, Car, ChefHat, Coffee, CookingPot, Flame, Grape, Landmark, MapPin, Mountain, Sofa, Star, Trees, Utensils, Wifi, Wine, Hand, Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from './api'
import Chat from './componentes/Chat'
import Contacto from './componentes/Contacto'
import { idiomas, rutaDe } from './i18n'
import { foto, logo } from './fotos'
import Recorrido from './componentes/Recorrido'
import Reserva, { WHATSAPP } from './componentes/Reserva'

const servicios = [['habitaciones', BedDouble], ['estar', Sofa], ['bano', Bath], ['cocina', CookingPot], ['comedor', Utensils],
  ['jardines', Trees], ['desayuno', Coffee], ['wifi', Wifi], ['parrilla', Flame], ['chef', ChefHat], ['estacionamiento', Car]]
const NOMBRES = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français', it: 'Italiano', de: 'Deutsch', nl: 'Nederlands', pl: 'Polski', zh: '中文', ja: '日本語', ko: '한국어', ru: 'Русский' }
const ecologia = [['energia', Sun], ['riego', Droplets], ['agua', Droplet], ['huerta', Sprout], ['aceite', Leaf], ['casa', House]]
const proceso = [['uva', Grape], ['vendimia', Hand], ['cajones', Package], ['embotellado', Wine]]
const experiencias = [['bodegas', Wine], ['gastronomia', Utensils], ['vinedo', Grape], ['aventura', Mountain], ['cultura', BookOpen], ['city', Landmark]]

const partes = [['laguna', 'laguna', Waves], ['vinedos', 'vinedo', Grape], ['olivar', 'olivar', Trees], ['frutales', 'desayuno', Apple]]

const irA = (id) => (e) => {
  e.preventDefault()
  document.getElementById(id).scrollIntoView({ behavior: 'smooth' })
}
const Enlace = ({ a, children, ...resto }) => <a href={`#${a}`} onClick={irA(a)} {...resto}>{children}</a>

export default function App() {
  const { t, i18n } = useTranslation()
  const [sitio, setSitio] = useState(null)
  useEffect(() => { document.title = `${t('extra.titulo')} | ${t('portada.titulo')}` }, [t])
  useEffect(() => { api('/sitio').then(setSitio).catch(() => {}) }, [])
  const cambiarIdioma = (l) => {
    if (window.location.protocol === 'file:') return i18n.changeLanguage(l)
    window.location.assign(rutaDe(l) + window.location.hash)
  }
  return (
    <>
      <header className="cabecera">
        <img src={logo} alt="Terranea Casa Rural" />
        <nav>
          {['recorrido', 'finca', 'nosotros', 'servicios', 'ubicacion', 'contacto'].map((s) => <Enlace key={s} a={s} className="seccion">{t(`nav.${s}`)}</Enlace>)}
          <label className="idiomas">
            <Globe size={18} aria-hidden="true" />
            <select aria-label="Language" value={i18n.language} onChange={(e) => cambiarIdioma(e.target.value)}>
              {idiomas.map((l) => <option key={l} value={l}>{NOMBRES[l]}</option>)}
            </select>
          </label>
          <Enlace a="reservar" className="boton">{t('nav.reservar')}</Enlace>
        </nav>
      </header>

      <main>
        <section className="portada">
          <picture>
            <source media="(max-width: 700px)" srcSet={foto('hero-m')} />
            <img src={foto('hero')} alt="" />
          </picture>
          <div>
            <h1>{t('portada.titulo')}</h1>
            <p>{t('portada.texto')}</p>
            <div className="acciones">
              <Enlace a="recorrido" className="boton">{t('portada.entrar')}</Enlace>
              <Enlace a="reservar" className="boton claro">{t('portada.reservar')}</Enlace>
            </div>
          </div>
        </section>

        <section id="casa" className="intro">
          <h2>{t('intro.titulo')}</h2>
          <p>{t('intro.p1')}</p>
          <p>{t('intro.p2')}</p>
        </section>

        <Recorrido />

        {sitio?.promo && <aside className="promo"><Star size={24} /><div><strong>{sitio.promo.titulo}</strong><p>{sitio.promo.texto}</p></div></aside>}

        <section id="finca" className="finca">
          <div className="bloque"><h2>{t('finca.titulo')}</h2><p>{t('finca.texto')}</p></div>
          {partes.map(([k, img, Icono]) => (
            <article key={k}>
              <img src={foto(img)} alt="" loading="lazy" />
              <div className="parte"><Icono size={34} strokeWidth={1.3} /><div><h3>{t(`finca.${k}.nombre`)}</h3><p>{t(`finca.${k}.texto`)}</p><p>{t(`finca.${k}.detalle`)}</p></div></div>
            </article>
          ))}
        </section>

        <section id="eco" className="bloque eco">
          <h2>{t('eco.titulo')}</h2>
          <p>{t('eco.texto')}</p>
          <ul className="comodidades">
            {ecologia.map(([k, Icono]) => (
              <li key={k}><Icono size={30} strokeWidth={1.3} /><div><h3>{t(`eco.${k}.nombre`)}</h3><p>{t(`eco.${k}.texto`)}</p></div></li>
            ))}
          </ul>
        </section>

        <section id="nosotros" className="nosotros">
          <img src={foto('anfitriones')} alt="" loading="lazy" />
          <div className="bloque">
            <h2>{t('nosotros.titulo')}</h2>
            <p>{t('nosotros.p1')}</p>
            <p>{t('nosotros.p2')}</p>
          </div>
        </section>

        <section id="servicios" className="bloque">
          <h2>{t('servicios.titulo')}</h2>
          <ul className="comodidades">
            {servicios.map(([k, Icono]) => (
              <li key={k}><Icono size={30} strokeWidth={1.3} /><div><h3>{t(`servicios.${k}.nombre`)}</h3><p>{t(`servicios.${k}.texto`)}</p></div></li>
            ))}
          </ul>
        </section>

        <section className="proceso">
          <h2>{t('proceso.titulo')}</h2>
          <ol>
            {proceso.map(([k, Icono]) => (
              <li key={k}>
                <img src={foto(`proc-${k}`)} alt={t(`proceso.${k}.nombre`)} loading="lazy" />
                <div><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`proceso.${k}.nombre`)}</h3><p>{t(`proceso.${k}.texto`)}</p></div></div>
              </li>
            ))}
          </ol>
        </section>

        <section id="vino" className="vino">
          <img src={foto('vino')} alt="" loading="lazy" />
          <div>
            <h2>{t('vino.titulo')}</h2>
            <p>{t('vino.texto')}</p>
            <p>{t('vino.detalle')}</p>
          </div>
        </section>

        <section className="bloque">
          <h2>{t('lista.titulo')}</h2>
          <p>{t('lista.texto')}</p>
          <ul className="comodidades cortas">
            {experiencias.map(([k, Icono]) => <li key={k}><Icono size={28} strokeWidth={1.3} /><div><h3>{t(`lista.${k}`)}</h3><p>{t(`listaDesc.${k}`)}</p></div></li>)}
          </ul>
        </section>

        <section id="experiencias" className="experiencias">
          <img src={foto('chef')} alt="" loading="lazy" />
          <div>
            <h2>{t('experiencias.titulo')}</h2>
            <p>{t('experiencias.texto')}</p>
            <p>{t('experiencias.detalle')}</p>
            <a className="boton" target="_blank" rel="noreferrer" href={`https://wa.me/${WHATSAPP}`}>{t('experiencias.boton')}</a>
          </div>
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

        <Reserva sitio={sitio} />
        <Contacto />
      </main>

      <footer>
        <img src={logo} alt="Terranea Casa Rural" />
        <p>Espejo 5683, Russell, Maipú, Mendoza</p>
        <ul>
          <li><Phone size={18} /><a href="tel:+5492615708475">+54 9 261 5708475</a></li>
          <li><Phone size={18} /><a href="tel:+5492615023320">+54 9 261 5023320</a></li>
          <li><Mail size={18} /><a href="mailto:info@terraneacasarural.com">info@terraneacasarural.com</a></li>
          <li><Camera size={18} /><a href="https://www.instagram.com/terraneacasarural/" target="_blank" rel="noreferrer">@terraneacasarural</a></li>
        </ul>
        <a className="acceso" href="/panel"><Lock size={16} />{t('nav.admin')}</a>
        <p className="firma">Powered by <a href="https://puma-code.com" target="_blank" rel="noreferrer">Puma Code</a></p>
      </footer>
      <Chat />
    </>
  )
}
