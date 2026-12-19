import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleCheck, CreditCard } from 'lucide-react'
import { api, usd, ars, fecha } from '../api'
import { logo } from '../fotos'
import CobroInfo from './CobroInfo'
import { paisesOrdenados, PROVINCIAS } from '../paises'

const codigoDeRuta = () => decodeURIComponent(window.location.pathname.split('/')[2] || '')

export default function Pagar() {
  const { t, i18n } = useTranslation()
  const [codigo, setCodigo] = useState(codigoDeRuta)
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  const [medio, setMedio] = useState('')
  const [origen, setOrigen] = useState({ pais: '', provincia: '' })
  const [busca, setBusca] = useState({ numero: '', email: '' })
  const [pago, setPago] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const paises = useMemo(() => paisesOrdenados(i18n.language), [i18n.language])

  useEffect(() => {
    const l = new URLSearchParams(window.location.search).get('lang')
    if (l) i18n.changeLanguage(l)
  }, [i18n])

  useEffect(() => {
    if (!codigo) return
    api(`/pagar/${encodeURIComponent(codigo)}`)
      .then((d) => {
        setR(d)
        if (d.idioma && !new URLSearchParams(window.location.search).get('lang')) i18n.changeLanguage(d.idioma)
        const permitidos = ['mercadopago', 'transferencia_usd', 'payoneer'].filter((m) => d.medios[m])
        setMedio(permitidos[0] || '')
      })
      .catch(() => setError(t('pagar.noEncontrada')))
  }, [codigo, i18n, t])

  const permitidos = r ? (origen.pais === 'AR' || r.pais === 'AR' ? ['mercadopago', 'transferencia_usd'] : r.pais || origen.pais ? ['transferencia_usd', 'payoneer'] : ['mercadopago', 'transferencia_usd', 'payoneer']).filter((m) => r.medios[m]) : []
  useEffect(() => { if (permitidos.length && !permitidos.includes(medio)) setMedio(permitidos[0]) }, [permitidos.join(), medio]) // eslint-disable-line react-hooks/exhaustive-deps

  const buscar = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const d = await api('/booking/buscar', { metodo: 'POST', cuerpo: { ...busca, idioma: i18n.language } })
      window.history.replaceState(null, '', `/pagar/${d.codigo}`)
      setCodigo(d.codigo)
    } catch (err) {
      setError(t(`reserva.errores.${err.message}`, { defaultValue: t('reserva.errores.red') }))
    }
  }

  const pagar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setError('')
    try {
      const d = await api(`/pagar/${encodeURIComponent(codigo)}`, { metodo: 'POST', cuerpo: { medio, ...origen } })
      if (d.pago.url) return window.location.assign(d.pago.url)
      setPago(d.pago)
    } catch (err) {
      setError(t(`reserva.errores.${err.message}`, { defaultValue: t('reserva.errores.red') }))
    } finally {
      setEnviando(false)
    }
  }

  const simular = async () => {
    try {
      await api('/pagos/simular', { metodo: 'POST', cuerpo: { codigo } })
      setR({ ...r, estado: 'señada' })
      setPago(null)
    } catch { setError(t('reserva.errores.ocupado')) }
  }

  return (
    <main className="pagar">
      <img className="marca" src={logo} alt="Terranea Casa Rural" />
      {!codigo ? (
        <form onSubmit={buscar}>
          <h1>{t('pagar.buscarTitulo')}</h1>
          <p>{t('pagar.buscarTexto')}</p>
          <label>{t('pagar.numero')}<input required value={busca.numero} onChange={(e) => setBusca({ ...busca, numero: e.target.value })} inputMode="numeric" /></label>
          <label>{t('formulario.email')}<input required type="email" value={busca.email} onChange={(e) => setBusca({ ...busca, email: e.target.value })} /></label>
          <label>{t('formulario.nombre')}<input value={busca.nombre || ''} onChange={(e) => setBusca({ ...busca, nombre: e.target.value })} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton">{t('pagar.buscar')}</button>
        </form>
      ) : !r ? (
        <p className={error ? 'error' : ''} role={error ? 'alert' : undefined}>{error || '…'}</p>
      ) : r.estado === 'señada' ? (
        <div className="resultado" role="status"><CircleCheck size={36} /><div><h1>{t('pagar.yaPagada')}</h1><p>{r.codigo}. {fecha(r.entrada)} - {fecha(r.salida)}</p></div></div>
      ) : pago?.simulado ? (
        <div className="resultado"><CreditCard size={36} /><div><h1>{t('pagar.titulo')}</h1><button className="boton" onClick={simular}>{t('reserva.pagarPrueba')}</button></div></div>
      ) : pago?.horas ? (
        <CobroInfo pago={pago} montoUsd={r.senaUsd} codigo={r.codigo} />
      ) : (
        <form onSubmit={pagar}>
          <h1>{t('pagar.titulo')}</h1>
          <p>{t('pagar.texto', { nombre: r.nombre, entrada: fecha(r.entrada), salida: fecha(r.salida) })}</p>
          <dl className="precio"><div className="total"><dt>{t('pagar.monto')}</dt><dd>{usd(r.senaUsd)}{permitidos.includes('mercadopago') ? ` (${ars(r.senaArs)})` : ''}</dd></div></dl>
          {r.requierePais && (
            <>
              <label>{t('formulario.pais')}
                <select required value={origen.pais} onChange={(e) => setOrigen({ pais: e.target.value, provincia: '' })}>
                  <option value="">{t('reserva.elegirPais')}</option>
                  {paises.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </label>
              {origen.pais === 'AR' && (
                <label>{t('reserva.provincia')}
                  <select required value={origen.provincia} onChange={(e) => setOrigen({ ...origen, provincia: e.target.value })}>
                    <option value="">{t('reserva.elegirProvincia')}</option>
                    {PROVINCIAS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
          <fieldset className="medios">
            <legend>{t('reserva.medioTitulo')}</legend>
            {permitidos.map((m) => <label key={m} className="medio"><input type="radio" name="medio" checked={medio === m} onChange={() => setMedio(m)} /><span>{t(`reserva.medios.${m}`)}</span></label>)}
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton" disabled={enviando || !medio}>{t('pagar.continuar')}</button>
        </form>
      )}
      <a className="enlace" href="/">{t('pagar.volver')}</a>
    </main>
  )
}
