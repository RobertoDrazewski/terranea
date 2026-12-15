import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageCircle, Sunset, Wine, Utensils } from 'lucide-react'
import { api } from '../api'
import { hora, tramos } from '../sol'
import { WHATSAPP } from './Reserva'

export default function Sunsets() {
  const { t, i18n } = useTranslation()
  const [fechas, setFechas] = useState([])
  useEffect(() => { api('/sunsets').then(setFechas).catch(() => {}) }, [])
  const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
  const escribir = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`

  return (
    <section id="sunsets" className="sunsets">
      <div className="sunsets-cabeza">
        <Sunset size={44} strokeWidth={1.2} aria-hidden="true" />
        <div>
          <h2>{t('sunsets.titulo')}</h2>
          <p>{t('sunsets.texto')}</p>
        </div>
      </div>
      {fechas.length ? (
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
      ) : (
        <div className="sunsets-vacio">
          <p>{t('sunsets.vacio')}</p>
          <a className="boton claro" target="_blank" rel="noreferrer" href={escribir(t('sunsets.aviso'))}><MessageCircle size={18} />{t('sunsets.aviso')}</a>
        </div>
      )}
    </section>
  )
}
