import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleCheck, CreditCard, FileDown, MessageCircle } from 'lucide-react'
import Calendario from './Calendario'
import { api, usd, ars, fecha } from '../api'
import { logo } from '../fotos'

export const WHATSAPP = '5492615708475'
const vacio = { nombre: '', email: '', telefono: '', pais: '' }

export default function Reserva({ sitio }) {
  const { t, i18n } = useTranslation()
  const [fechas, setFechas] = useState({ entrada: '', salida: '' })
  const [huespedes, setHuespedes] = useState(2)
  const [persona, setPersona] = useState(vacio)
  const [precio, setPrecio] = useState(null)
  const [aviso, setAviso] = useState('')
  const [hecha, setHecha] = useState(null)
  const [enviando, setEnviando] = useState(false)

  // Los requisitos de base están traducidos; los que se carguen en el panel salen en español o inglés
  const requisito = (r) => {
    const base = ['requisitoDocumento', 'requisitoSena'].find((k) => i18n.getFixedT('es')(`extra.${k}`) === r.texto_es)
    if (base) return t(`extra.${base}`)
    return i18n.language === 'es' ? r.texto_es : r.texto_en
  }

  const elegir = (f) => setFechas(!fechas.entrada || fechas.salida || f <= fechas.entrada ? { entrada: f, salida: '' } : { ...fechas, salida: f })

  // El asistente puede marcar fechas en el calendario
  useEffect(() => {
    const marcar = (e) => setFechas(e.detail)
    window.addEventListener('terranea:fechas', marcar)
    return () => window.removeEventListener('terranea:fechas', marcar)
  }, [])

  useEffect(() => {
    setPrecio(null)
    setAviso('')
    if (!fechas.salida) return
    let vigente = true
    api(`/cotizacion?entrada=${fechas.entrada}&salida=${fechas.salida}`)
      .then((c) => vigente && setPrecio(c))
      .catch((e) => vigente && setAviso(t(`reserva.errores.${e.message}`, { ...e.datos, defaultValue: t('reserva.errores.red') })))
    return () => { vigente = false }
  }, [fechas, t])

  const reservar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setAviso('')
    try {
      const r = await api('/reservas', { metodo: 'POST', cuerpo: { ...persona, ...fechas, huespedes, idioma: i18n.language } })
      if (r.pago.url) return window.location.assign(r.pago.url)
      setHecha({ ...r, paso: r.pago.simulado ? 'pagar' : 'recibida' })
    } catch (err) {
      setAviso(t(`reserva.errores.${err.message}`, { defaultValue: t('reserva.errores.red') }))
    } finally {
      setEnviando(false)
    }
  }

  const pagar = async () => {
    try {
      await api('/pagos/simular', { metodo: 'POST', cuerpo: { codigo: hecha.reserva.codigo } })
      setHecha({ ...hecha, paso: 'pagada' })
    } catch {
      setAviso(t('reserva.errores.ocupado'))
    }
  }

  const descargar = async () => {
    const { comprobante } = await import('../pdf')
    const { reserva, detalle } = hecha
    const doc = await comprobante({ ...reserva, total_usd: detalle.total, sena_usd: detalle.sena, cotizacion: detalle.cotizacion }, i18n.language)
    doc.save(`${reserva.codigo}.pdf`)
  }

  const consulta = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t('reserva.mensaje', { entrada: fecha(fechas.entrada), salida: fecha(fechas.salida), huespedes }))}`

  return (
    <section id="reservar" className="bloque reserva">
      <img className="marca" src={logo} alt="Terranea Casa Rural" />
      <h2>{t('reserva.titulo')}</h2>
      <p>{t('reserva.texto', { entrada: sitio?.checkin || '14:00', salida: sitio?.checkout || '10:00' })}</p>

      {hecha ? (
        <div className="resultado" role="status">
          {hecha.paso === 'pagar' ? <CreditCard size={36} /> : <CircleCheck size={36} />}
          <div>
            <h3>{t(`reserva.${hecha.paso}`)}</h3>
            <p>{hecha.reserva.codigo}. {fecha(hecha.reserva.entrada)} - {fecha(hecha.reserva.salida)}. {t('reserva.sena')}: {ars(hecha.detalle.senaArs)}</p>
            {hecha.paso === 'pagar'
              ? <button className="boton" onClick={pagar}>{t('reserva.pagarPrueba')}</button>
              : <button className="boton" onClick={descargar}><FileDown size={20} />{t('reserva.pdf')}</button>}
            {aviso && <p className="error" role="alert">{aviso}</p>}
          </div>
        </div>
      ) : (
        <div className="reserva-columnas">
          <div><Calendario ocupadas={sitio?.ocupadas || []} seleccion={fechas} alElegir={elegir} idioma={i18n.language} textos={[t('extra.mesAnterior'), t('extra.mesSiguiente')]} />
          <p className="leyenda"><span><i />{t('reserva.libre')}</span><span><i className="o" />{t('reserva.ocupado')}</span><span><i className="e" />{t('reserva.elegido')}</span></p></div>
          <form onSubmit={reservar}>
            <p><strong>{t('reserva.entrada')}:</strong> {fecha(fechas.entrada) || t('reserva.elegir')}<br />
              <strong>{t('reserva.salida')}:</strong> {fecha(fechas.salida) || t('reserva.elegir')}</p>
            <label>{t('reserva.huespedes')}
              <select value={huespedes} onChange={(e) => setHuespedes(Number(e.target.value))}>
                {Array.from({ length: sitio?.capacidad || 7 }, (_, i) => <option key={i}>{i + 1}</option>)}
              </select>
              <small className="nota">{t('reserva.maximo', { n: sitio?.capacidad || 7 })}</small>
            </label>
            {precio && (
              <dl className="precio">
                <div><dt>{t('reserva.noches', { n: precio.noches })}</dt><dd>{usd(precio.alojamiento)}</dd></div>
                {precio.descuento > 0 && <div><dt>{precio.promo}</dt><dd>- {usd(precio.descuento)}</dd></div>}
                <div><dt>{t('reserva.limpieza')}</dt><dd>{usd(precio.limpieza)}</dd></div>
                <div className="total"><dt>{t('extra.total')}</dt><dd>{usd(precio.total)}</dd></div>
                <div><dt>{t('reserva.sena')}</dt><dd>{usd(precio.sena)} ({ars(precio.senaArs)})</dd></div>
              </dl>
            )}
            {precio && ['nombre', 'email', 'telefono', 'pais'].map((c) => (
              <label key={c}>{t(`formulario.${c}`)}
                <input type={c === 'email' ? 'email' : 'text'} required={c !== 'pais'} value={persona[c]} onChange={(e) => setPersona({ ...persona, [c]: e.target.value })} />
              </label>
            ))}
            {sitio?.requisitos.length > 0 && (
              <ul className="requisitos">{sitio.requisitos.map((r, i) => <li key={i}><CircleCheck size={18} /><span>{requisito(r)}</span></li>)}</ul>
            )}
            {aviso && <p className="error" role="alert">{aviso}</p>}
            <button className="boton" type="submit" disabled={!precio || enviando}><CreditCard size={20} />{t('reserva.boton')}</button>
            <a className="boton borde" href={consulta} target="_blank" rel="noreferrer"><MessageCircle size={20} />WhatsApp</a>
          </form>
        </div>
      )}
    </section>
  )
}
