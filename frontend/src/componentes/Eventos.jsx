import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Users, Info, ShieldCheck, Leaf, Wine, Send, Camera, ExternalLink, ChefHat } from 'lucide-react'
import { api } from '../api'
import { foto } from '../fotos'

const CHEF = 'https://privatechefmendoza.com.ar'
const CHEF_IG = 'https://www.instagram.com/privatechefmendoza/'

export function EventoTarjeta() {
  const { t } = useTranslation()
  return (
    <article id="eventos" className="duo-tarjeta">
      <figure className="duo-foto">
        <img src={foto('eventos')} alt={t('eventos.alt')} width="1152" height="864" />
        <span className="ilustrativa">{t('extra.ilustrativa')}</span>
      </figure>
      <div className="duo-cuerpo">
        <div className="duo-titulo">
          <Wine size={30} strokeWidth={1.3} aria-hidden="true" />
          <h2>{t('eventos.titulo')}</h2>
        </div>
        <p>{t('eventos.texto')}</p>
        <ul className="duo-lista">
          <li><Info size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t('eventos.mas20')}</p></li>
        </ul>
        <a className="boton claro" href="#consulta-evento"><Send size={20} />{t('eventos.enviar')}</a>
      </div>
    </article>
  )
}

export function Eventos() {
  const { t } = useTranslation()
  const [estado, setEstado] = useState('')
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
    <section id="consulta-evento" className="eventos">
      <ul className="eventos-datos">
        <li><ShieldCheck size={28} strokeWidth={1.3} aria-hidden="true" /><p>{t('eventos.casa')}</p></li>
        <li><Leaf size={28} strokeWidth={1.3} aria-hidden="true" /><p>{t('eventos.tranquilidad')}</p></li>
      </ul>
      <div className="eventos-consulta">
        <form onSubmit={enviar}>
          <label>{t('formulario.nombre')}<input name="nombre" required /></label>
          <label>{t('formulario.email')}<input name="email" type="email" required /></label>
          <label>{t('formulario.telefono')}<input name="telefono" type="tel" /></label>
          <label>{t('eventos.fecha')}<input name="fecha" type="date" /></label>
          <label>{t('eventos.personas')}<input name="personas" type="number" min="2" max="500" required /></label>
          <label className="ancho">{t('eventos.mensaje')}<textarea name="texto" rows="3" /></label>
          <button className="boton" type="submit"><Send size={20} />{t('eventos.enviar')}</button>
        </form>
        {estado && <p role="status" className={estado === 'fallo' ? 'error' : ''}>{t(`contacto.${estado}`)}</p>}
      </div>
    </section>
  )
}

// El logo se muestra sin cambios, sobre una placa clara con su espacio libre
export function ChefPrivado() {
  const { t } = useTranslation()
  return (
    <section id="chef" className="chef">
      <div className="chef-fotos">
        <figure className="chef-foto">
          <img src={foto('w-chef-retrato')} alt={t('chef.titulo')} width="864" height="1152" loading="lazy" />
        </figure>
        <figure className="chef-foto">
          <img src={foto('w-chef-parrilla')} alt={t('chef.titulo')} width="892" height="1120" loading="lazy" />
        </figure>
      </div>
      <div className="chef-texto">
        <div className="duo-titulo"><ChefHat size={34} strokeWidth={1.3} aria-hidden="true" /><h2>{t('chef.titulo')}</h2></div>
        <p>{t('chef.texto')}</p>
        <p>{t('chef.disponibilidad')}</p>
        <p>{t('chef.capacidad', { n: 7 })}</p>
        <div className="acciones">
          <a className="boton claro" href={CHEF} target="_blank" rel="noreferrer"><ExternalLink size={18} />{t('chef.web')}</a>
          <a className="boton claro" href={CHEF_IG} target="_blank" rel="noreferrer"><Camera size={18} />{t('chef.ig')}</a>
        </div>
      </div>
      <div className="placa"><img src="/logo-private-chef.svg" alt="Private Chef Mendoza" width="240" height="240" loading="lazy" /></div>
    </section>
  )
}
