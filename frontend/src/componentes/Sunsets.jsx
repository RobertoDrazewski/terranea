import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageCircle, Wine, Utensils } from 'lucide-react'
import { api } from '../api'
import { hora, tramos } from '../sol'
import { WHATSAPP } from './WhatsApp'

export default function Sunsets() {
  const { t, i18n } = useTranslation()
  const [fechas, setFechas] = useState([])
  useEffect(() => { api('/sunsets').then(setFechas).catch(() => {}) }, [])
  const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
  const escribir = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`

  if (!fechas.length) return null
  return (
    <section id="sunsets-fechas" className="sunsets">
        <ul className="sunsets-lista">
          {fechas.map((s) => (
            <li key={s.fecha}>
              <div className="sunsets-fecha">
                <strong>{dia(s.fecha)}</strong>
                <span>{t('sunsets.ocaso', { hora: hora(tramos(s.fecha).pone, i18n.language) })}</span>
              </div>
              <div className="sunsets-menu">
                {s.menu && <p><Utensils size={20} aria-hidden="true" /><span><b>{t('sunsets.menu')}</b> {s.menu}</span></p>}
                {s.maridaje && <p><Wine size={20} aria-hidden="true" /><span><b>{t('sunsets.maridaje')}</b> {s.maridaje}</span></p>}
              </div>
              <a className="boton claro" target="_blank" rel="noreferrer" href={escribir(`${t('sunsets.consultar')}: ${dia(s.fecha)}`)}><MessageCircle size={18} />{t('sunsets.consultar')}</a>
            </li>
          ))}
        </ul>
    </section>
  )
}
