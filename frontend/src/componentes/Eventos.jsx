import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Users, Info, ShieldCheck, Send, Camera, ExternalLink } from 'lucide-react'
import { api } from '../api'
import { foto } from '../fotos'

const CHEF = 'https://privatechefmendoza.com.ar'
const CHEF_IG = 'https://www.instagram.com/privatechefmendoza/'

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
    <section id="eventos" className="eventos">
      <img src={foto('atardecer')} alt="" loading="lazy" />
      <div className="eventos-texto">
        <h2>{t('eventos.titulo')}</h2>
        <ul className="datos">
          <li><Users size={26} strokeWidth={1.4} /><p>{t('eventos.texto')}</p></li>
          <li><Info size={26} strokeWidth={1.4} /><p>{t('eventos.mas20')}</p></li>
          <li><ShieldCheck size={26} strokeWidth={1.4} /><p>{t('eventos.casa')}</p></li>
        </ul>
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
      <div className="placa"><img src="/logo-private-chef.svg" alt="Private Chef Mendoza" width="240" height="240" loading="lazy" /></div>
      <div>
        <h2>{t('chef.titulo')}</h2>
        <p>{t('chef.texto')}</p>
        <p>{t('chef.disponibilidad')}</p>
        <div className="acciones">
          <a className="boton" href={CHEF} target="_blank" rel="noreferrer"><ExternalLink size={18} />{t('chef.web')}</a>
          <a className="boton borde" href={CHEF_IG} target="_blank" rel="noreferrer"><Camera size={18} />{t('chef.ig')}</a>
        </div>
      </div>
    </section>
  )
}

export function Instagram() {
  const { t } = useTranslation()
  return (
    <section id="instagram" className="instagram">
      <div>
        <h2>{t('instagram.titulo')}</h2>
        <p>{t('instagram.texto')}</p>
        <a className="boton" href="https://www.instagram.com/terraneacasarural/" target="_blank" rel="noreferrer"><Camera size={18} />@terraneacasarural</a>
      </div>
      <ul className="reels">
        {[0, 1, 2].map((i) => <li key={i}><Camera size={28} strokeWidth={1.2} /><span>{t('instagram.reel')}</span></li>)}
      </ul>
    </section>
  )
}
