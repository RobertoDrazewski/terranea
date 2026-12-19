import { useTranslation } from 'react-i18next'
import { Banknote, MessageCircle } from 'lucide-react'
import { usd } from '../api'
import { WHATSAPP } from './WhatsApp'

// Qué tiene que hacer el huésped cuando pagó por transferencia en dólares o con Payoneer
export default function CobroInfo({ pago, montoUsd, codigo }) {
  const { t } = useTranslation()
  const monto = usd(montoUsd)
  const comprobante = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Terranea ${codigo}`)}`
  if (pago.medio === 'transferencia_usd') {
    return (
      <div className="cobro">
        <h3>{t('reserva.transf.titulo')}</h3>
        <p>{t('reserva.transf.texto', { monto, horas: pago.horas })}</p>
        <dl className="precio">
          <div><dt>{t('reserva.transf.alias')}</dt><dd>{pago.alias}</dd></div>
          {pago.titular && <div><dt>{t('reserva.transf.titular')}</dt><dd>{pago.titular}</dd></div>}
          <div><dt>{t('reserva.sena')}</dt><dd>{monto}</dd></div>
        </dl>
        <a className="boton" href={comprobante} target="_blank" rel="noreferrer"><MessageCircle size={20} />{t('reserva.transf.comprobante')}</a>
      </div>
    )
  }
  return (
    <div className="cobro">
      <h3>{t('reserva.payoneer.titulo')}</h3>
      <p><Banknote size={20} /> {t('reserva.payoneer.texto', { monto, horas: pago.horas })}</p>
    </div>
  )
}
