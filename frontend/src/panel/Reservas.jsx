import { useMemo, useState } from 'react'
import { AlertTriangle, Ban, Banknote, CircleCheck, Clock, Copy, DollarSign, FileDown, Link2, Mail, MessageCircle, Plus } from 'lucide-react'
import { usd, ars, fecha } from '../api'
import PayoneerConexion from './PayoneerConexion'
import { paisesOrdenados, PROVINCIAS, nombrePais } from '../paises'

export const CANALES = { web: 'Web de Terranea', booking: 'Booking', airbnb: 'Airbnb', manual: 'Cargada a mano', externo: 'Otro calendario' }
const MEDIOS = { mercadopago: 'Mercado Pago (pesos)', transferencia_usd: 'Transferencia en dólares', payoneer: 'Payoneer (dólares)', posnet: 'Posnet en la finca', efectivo: 'Efectivo', otro: 'Otro medio' }
const IDIOMAS = ['es', 'en', 'pt', 'fr', 'it', 'de', 'nl', 'pl', 'zh', 'ja', 'ko', 'ru']
const nombreIdioma = (l) => { try { const n = new Intl.DisplayNames(['es'], { type: 'language' }).of(l); return n[0].toUpperCase() + n.slice(1) } catch { return l } }

const campos = (e) => Object.fromEntries(new FormData(e.target))
const pdf = () => import('../pdf')
const wa = (tel, texto) => `https://wa.me/${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`
const ahoraUtc = () => new Date().toISOString().replace('T', ' ').slice(0, 19)
export const enlacePago = (r) => `${window.location.origin}/pagar/${r.codigo}?lang=${r.idioma || 'es'}`

// Una sola palabra clara por reserva: es lo primero que mira Facundo
export function estadoDe(r) {
  if (r.estado === 'cancelada') return { id: 'cancelada', Icono: Ban, texto: r.cancelada_por === 'terranea' ? 'Cancelada por Terranea' : 'Cancelada por el cliente' }
  if (r.origen === 'externo') return { id: 'confirmada', Icono: CircleCheck, texto: `Confirmada en ${CANALES[r.canal] || 'otro calendario'}` }
  if (r.estado === 'pendiente') {
    const vencida = r.vence_en && r.vence_en < ahoraUtc()
    return { id: vencida ? 'vencida' : 'pendiente', Icono: vencida ? AlertTriangle : Clock, texto: vencida ? 'No pagó: venció el plazo' : 'Pendiente de pago' }
  }
  if (r.estado === 'señada') return { id: 'senada', Icono: Banknote, texto: 'Pagó la seña' }
  return { id: 'confirmada', Icono: CircleCheck, texto: 'Confirmada' }
}

function Tarjeta({ r, pedir }) {
  const [modo, setModo] = useState(null)
  const [aviso, setAviso] = useState('')
  const e = estadoDe(r)
  const saldo = Math.max(0, Math.round((r.total_usd - r.pagado_usd) * 100) / 100)
  const hoy = new Date().toLocaleDateString('sv-SE')
  const externa = r.origen === 'externo'
  const origen = [r.provincia, r.pais && nombrePais(r.pais)].filter(Boolean).join(', ')
  const bajar = async () => (await (await pdf()).comprobante(r)).save(`${r.codigo}.pdf`)
  const cobrar = async (ev) => {
    ev.preventDefault()
    const c = campos(ev)
    if (await pedir(`/admin/reservas/${r.id}/pago`, 'POST', { ...c, monto: Number(c.monto) })) setModo(null)
  }
  // Confirma y le manda al huésped el mail en su idioma con el PDF de la reserva
  const confirmar = async () => {
    setAviso('')
    if (!(await pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: 'confirmada' }))) return
    if (!r.email) return setAviso('Quedó confirmada. La reserva no tiene email, avisale por WhatsApp.')
    const doc = await (await pdf()).comprobante({ ...r, estado: null }, r.idioma || 'es')
    const m = await pedir(`/admin/reservas/${r.id}/correo`, 'POST', { pdf: doc.output('datauristring').split(',')[1] })
    setAviso(m?.enviado ? 'Quedó confirmada y le enviamos el mail al huésped.' : 'Quedó confirmada. El mail todavía no está configurado: avisale por WhatsApp.')
  }
  const cancelar = async (quien, form) => {
    const c = Object.fromEntries(new FormData(form))
    if (await pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: 'cancelada', cancelada_por: quien, devuelto_usd: Number(c.devuelto) || 0 })) setModo(null)
  }
  const cobroInicial = r.estado === 'pendiente' ? r.sena_usd : saldo
  const copiar = async () => { try { await navigator.clipboard.writeText(enlacePago(r)) } catch { window.prompt('Copiá este enlace:', enlacePago(r)) } }
  const mensaje = `Hola ${r.nombre}, para dejar confirmada su reserva ${r.codigo} en Terranea, pague la seña de ${usd(r.sena_usd)} en este enlace: ${enlacePago(r)}`

  return (
    <li className={`tarjeta reserva c-${r.canal || 'manual'} ${r.salida < hoy ? 'pasada' : ''}`}>
      <div className="reserva-cabeza">
        <strong>{r.nombre || 'Sin nombre'}</strong>
        <span className={`estado ${e.id}`}><e.Icono size={22} />{e.texto}</span>
      </div>
      <p>{fecha(r.entrada)} al {fecha(r.salida)}{r.huespedes ? `, ${r.huespedes} personas` : ''}</p>
      <p><span className={`canal c-${r.canal || 'manual'}`}>{CANALES[r.canal] || 'Cargada a mano'}</span>{r.ref_externa ? ` n° ${r.ref_externa}` : ''}{origen ? ` · ${origen}` : ''}</p>
      {!externa && r.total_usd > 0 && (
        <p className="dinero">Total {usd(r.total_usd)} · Seña {usd(r.sena_usd)} · Cobrado {usd(r.pagado_usd)}{r.estado !== 'cancelada' && saldo > 0 ? ` · Falta ${usd(saldo)} (${ars(saldo * r.cotizacion)})` : ''}
          {r.cotizacion ? ` · Dólar de la reserva ${ars(r.cotizacion)}` : ''}</p>
      )}
      {r.estado === 'cancelada' && r.devuelto_usd > 0 && <p className="dinero">Seña devuelta: {usd(r.devuelto_usd)}</p>}
      {r.estado === 'pendiente' && r.medio_pago && <p className="dinero">Eligió pagar con: {MEDIOS[r.medio_pago] || r.medio_pago}</p>}

      {!externa && modo === null && (
        <div className="acciones-reserva">
          {r.estado === 'pendiente' && <button className="boton" onClick={() => setModo('cobro')}><DollarSign size={20} />Ya cobré la seña</button>}
          {r.estado === 'señada' && <button className="boton" onClick={confirmar}><CircleCheck size={20} />Confirmar y avisar al huésped</button>}
          {['señada', 'confirmada'].includes(r.estado) && saldo > 0 && <button className="boton borde" onClick={() => setModo('cobro')}><Banknote size={20} />Registrar un cobro</button>}
          {r.estado === 'cancelada' && <button className="boton borde" onClick={() => pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: 'pendiente' })}>Volver a activarla</button>}
          {r.estado !== 'cancelada' && <button className="boton borde" onClick={() => setModo('cancelar')}><Ban size={20} />Cancelar</button>}
        </div>
      )}
      {!externa && r.estado === 'pendiente' && modo === null && r.canal === 'booking' && (
        <div className="acciones-reserva">
          <button className="enlace" onClick={copiar}><Link2 size={18} />Copiar enlace de pago</button>
          {r.telefono && <a className="enlace" href={wa(r.telefono, mensaje)} target="_blank" rel="noreferrer"><MessageCircle size={18} />Enviar por WhatsApp</a>}
        </div>
      )}

      {modo === 'cobro' && (
        <form className="formulario" onSubmit={cobrar}>
          <label>Medio de cobro<select name="medio" defaultValue={r.medio_pago && MEDIOS[r.medio_pago] ? r.medio_pago : 'transferencia_usd'}>{Object.entries(MEDIOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label>Moneda<select name="moneda" defaultValue="USD"><option value="USD">Dólares</option><option value="ARS">Pesos</option></select></label>
          <label>Monto recibido<input name="monto" type="number" min="0.01" step="0.01" inputMode="decimal" defaultValue={cobroInicial} required /></label>
          <div className="acciones-reserva"><button className="boton">Guardar cobro</button><button type="button" className="boton borde" onClick={() => setModo(null)}>Volver</button></div>
        </form>
      )}
      {modo === 'cancelar' && (
        <form className="formulario" onSubmit={(ev) => ev.preventDefault()}>
          <p>¿Quién canceló? Las fechas quedan libres.</p>
          {r.pagado_usd > 0 && <label>Seña devuelta (USD)<input name="devuelto" type="number" min="0" step="0.01" inputMode="decimal" defaultValue="0" /></label>}
          <div className="acciones-reserva">
            <button type="button" className="boton" onClick={(ev) => cancelar('cliente', ev.currentTarget.form)}>La canceló el cliente</button>
            <button type="button" className="boton" onClick={(ev) => cancelar('terranea', ev.currentTarget.form)}>La canceló Terranea</button>
            <button type="button" className="boton borde" onClick={() => setModo(null)}>Volver</button>
          </div>
        </form>
      )}

      {aviso && <p className="dinero" role="status"><strong>{aviso}</strong></p>}
      <div className="acciones-reserva">
        {r.telefono && !externa && <a className="enlace" href={wa(r.telefono, `Hola ${r.nombre}, te escribimos de Terranea por tu reserva ${r.codigo}.`)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
        {!externa && <button className="enlace" onClick={bajar}><FileDown size={18} />PDF</button>}
      </div>
    </li>
  )
}

function FormBooking({ pedir, alTerminar }) {
  const [listo, setListo] = useState(null)
  const [pais, setPais] = useState('')
  const paises = useMemo(() => paisesOrdenados('es'), [])
  const enviar = async (e) => {
    e.preventDefault()
    const c = campos(e)
    const r = await pedir('/admin/reservas/booking', 'POST', { ...c, sena_usd: Number(c.sena_usd), total_usd: Number(c.total_usd) || 0, huespedes: Number(c.huespedes) || 0 })
    if (r) setListo({ ...r, nombre: c.nombre, telefono: c.telefono, idioma: c.idioma })
  }
  if (listo) {
    const texto = `Hola ${listo.nombre}, para dejar confirmada su reserva de Booking en Terranea, pague la seña en este enlace: ${listo.enlace}?lang=${listo.idioma}`
    return (
      <div className="tarjeta formulario" role="status">
        <h3>Reserva cargada</h3>
        <p>{listo.enviado ? 'Le enviamos el enlace de pago al mail del huésped.' : 'El mail todavía no está configurado: mandele el enlace por Booking o por WhatsApp.'}</p>
        <code>{listo.enlace}</code>
        <div className="acciones-reserva">
          <button className="boton" onClick={() => navigator.clipboard?.writeText(`${listo.enlace}?lang=${listo.idioma}`)}><Copy size={20} />Copiar enlace</button>
          {listo.telefono && <a className="boton borde" href={wa(listo.telefono, texto)} target="_blank" rel="noreferrer"><MessageCircle size={20} />WhatsApp</a>}
          <button className="boton borde" onClick={() => { setListo(null); alTerminar() }}>Listo</button>
        </div>
      </div>
    )
  }
  return (
    <form className="tarjeta formulario" onSubmit={enviar}>
      <label>Nombre del huésped<input name="nombre" required /></label>
      <label>Email del huésped (el de Booking)<input name="email" type="email" required /></label>
      <label>Teléfono (si Booking lo muestra)<input name="telefono" type="tel" /></label>
      <label>Idioma del huésped<select name="idioma" defaultValue="en">{IDIOMAS.map((l) => <option key={l} value={l}>{nombreIdioma(l)}</option>)}</select></label>
      <label>Llegada<input type="date" name="entrada" required /></label>
      <label>Salida<input type="date" name="salida" required /></label>
      <label>Cantidad de personas<input type="number" name="huespedes" min="1" max="7" /></label>
      <label>Número de reserva de Booking<input name="ref_externa" inputMode="numeric" required /></label>
      <label>Seña que cobra Booking (USD)<input name="sena_usd" type="number" min="1" step="0.01" inputMode="decimal" required /></label>
      <label>Total de la reserva (USD, opcional)<input name="total_usd" type="number" min="0" step="0.01" inputMode="decimal" /></label>
      <label>País del huésped<select name="pais" value={pais} onChange={(e) => setPais(e.target.value)}><option value="">No sé</option>{paises.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
      {pais === 'AR' && <label>Provincia<select name="provincia"><option value="">No sé</option>{PROVINCIAS.map((p) => <option key={p}>{p}</option>)}</select></label>}
      <button className="boton grande"><Mail size={20} />Cargar y enviar enlace de pago</button>
    </form>
  )
}

const FILTROS = [['todas', 'Todas'], ['pendientes', 'Pendientes de pago'], ['senadas', 'Con seña'], ['canceladas', 'Canceladas']]

export function Reservas({ datos, pedir }) {
  const [abierto, setAbierto] = useState(null)
  const [filtro, setFiltro] = useState('todas')
  const hoy = new Date().toLocaleDateString('sv-SE')
  const nueva = async (e) => {
    e.preventDefault()
    const f = e.target
    if (await pedir('/admin/reservas', 'POST', campos(e))) { f.reset(); setAbierto(null) }
  }
  const coincide = (r) => {
    const id = estadoDe(r).id
    return { todas: r.estado !== 'cancelada', pendientes: ['pendiente', 'vencida'].includes(id), senadas: id === 'senada', canceladas: r.estado === 'cancelada' }[filtro]
  }
  const lista = datos.reservas.filter(coincide).sort((a, b) => (a.salida >= hoy) === (b.salida >= hoy) ? a.entrada.localeCompare(b.entrada) : a.salida >= hoy ? -1 : 1)
  const cuenta = (f) => datos.reservas.filter((r) => ({ todas: r.estado !== 'cancelada', pendientes: ['pendiente', 'vencida'].includes(estadoDe(r).id), senadas: estadoDe(r).id === 'senada', canceladas: r.estado === 'cancelada' }[f])).length
  const vencidasBooking = datos.reservas.filter((r) => r.canal === 'booking' && estadoDe(r).id === 'vencida')
  const nuevas = datos.mensajes.filter((m) => m.estado === 'nuevo')
  return (
    <>
      <h2>RESERVAS</h2>
      {vencidasBooking.length > 0 && (
        <div className="aviso" role="alert"><AlertTriangle size={28} /><p><strong>{vencidasBooking.length === 1 ? 'Una reserva de Booking no pagó la seña a tiempo.' : `${vencidasBooking.length} reservas de Booking no pagaron la seña a tiempo.`}</strong> Revisela abajo y, si corresponde, cancelala también en Booking.</p></div>
      )}
      <div className="acciones-reserva">
        <button className="boton grande" onClick={() => setAbierto(abierto === 'booking' ? null : 'booking')}><Plus size={22} />Cargar una reserva de Booking</button>
        <button className="boton grande borde" onClick={() => setAbierto(abierto === 'manual' ? null : 'manual')}><Plus size={22} />Cargar otra reserva o bloquear fechas</button>
      </div>
      {abierto === 'booking' && <FormBooking pedir={pedir} alTerminar={() => setAbierto(null)} />}
      {abierto === 'manual' && (
        <form className="tarjeta formulario" onSubmit={nueva}>
          <label>Llegada<input type="date" name="entrada" required /></label>
          <label>Salida<input type="date" name="salida" required /></label>
          <label>Nombre (si es un bloqueo, dejalo vacío)<input name="nombre" /></label>
          <label>Teléfono<input name="telefono" /></label>
          <label>Cantidad de personas<input type="number" name="huespedes" min="0" max="7" /></label>
          <button className="boton grande">Guardar</button>
        </form>
      )}
      <div className="filtros" role="tablist">
        {FILTROS.map(([id, n]) => <button key={id} role="tab" aria-selected={filtro === id} className={filtro === id ? 'activo' : ''} onClick={() => setFiltro(id)}>{n} ({cuenta(id)})</button>)}
      </div>
      {!lista.length && <p className="vacio">No hay reservas en esta lista.</p>}
      <ul className="reservas">{lista.map((r) => <Tarjeta key={r.id} r={r} pedir={pedir} />)}</ul>

      <h3>Consultas de la web{nuevas.length ? ` (${nuevas.length} nuevas)` : ''}</h3>
      {!datos.mensajes.length && <p className="vacio">No hay consultas.</p>}
      <ul className="reservas">
        {datos.mensajes.map((m) => (
          <li key={m.id} className="tarjeta">
            <div>
              <strong>{m.nombre}</strong>
              <p className="texto-consulta">{m.texto}</p>
            </div>
            <div className="acciones-reserva">
              <a className="boton borde" href={`mailto:${m.email}?subject=${encodeURIComponent('Terranea Casa Rural')}`}><Mail size={18} />Responder por mail</a>
              {m.telefono && <a className="enlace" href={wa(m.telefono, `Hola ${m.nombre}, te escribimos de Terranea por tu consulta.`)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
              {m.estado === 'nuevo' && <button className="enlace" onClick={() => pedir(`/admin/mensajes/${m.id}`, 'PUT', { estado: 'respondido' })}>Ya la respondí</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

// Dólar, datos de cobro y plazos: todo lo que Facundo puede ajustar sin pedir ayuda
export function Cobros({ datos, pedir }) {
  const a = datos.ajustes
  const [v, setV] = useState({ cotizacion_modo: a.cotizacion_modo, cotizacion_fija: a.cotizacion_fija, transf_usd_alias: a.transf_usd_alias, transf_usd_titular: a.transf_usd_titular,
    payoneer_email: a.payoneer_email, retencion_manual_horas: a.retencion_manual_horas, booking_plazo_min: a.booking_plazo_min })
  const [ok, setOk] = useState(false)
  const poner = (k) => (e) => { setOk(false); setV({ ...v, [k]: e.target.value }) }
  const guardar = async (e) => { e.preventDefault(); setOk(!!(await pedir('/admin/ajustes', 'PUT', v))) }
  const fechaDolar = a.cotizacion_fecha ? new Date(a.cotizacion_fecha).toLocaleString('es-AR', { timeZone: 'America/Argentina/Mendoza', dateStyle: 'short', timeStyle: 'short' }) : null
  return (
    <>
      <h2>COBROS Y DÓLAR</h2>
      <form className="formulario" onSubmit={guardar}>
        <div className="tarjeta dolar">
          <DollarSign size={28} />
          <div>
            <strong>Dólar que usa la web hoy: {ars(a.cotizacion)}</strong>
            <p>{fechaDolar ? `Último valor automático (dólar MEP): ${ars(a.cotizacion_auto || a.cotizacion)}, consultado el ${fechaDolar}.` : 'Todavía no se pudo consultar el dólar automático.'}</p>
            <p>Cada reserva guarda el dólar con el que se hizo. Si la consulta falla, la web sigue con el último valor conocido.</p>
          </div>
        </div>
        <fieldset className="medios">
          <legend>¿Cómo se calcula el dólar?</legend>
          <label className="medio"><input type="radio" name="modo" checked={v.cotizacion_modo === 'auto'} onChange={() => { setOk(false); setV({ ...v, cotizacion_modo: 'auto' }) }} /><span>Automático (se actualiza solo)</span></label>
          <label className="medio"><input type="radio" name="modo" checked={v.cotizacion_modo === 'fija'} onChange={() => { setOk(false); setV({ ...v, cotizacion_modo: 'fija' }) }} /><span>Lo fijo yo</span></label>
        </fieldset>
        {v.cotizacion_modo === 'fija' && <label>Valor del dólar en pesos<input type="number" min="100" step="1" inputMode="numeric" value={v.cotizacion_fija} onChange={poner('cotizacion_fija')} required /></label>}

        <h3>Transferencia en dólares</h3>
        <p>Estos datos los ve el huésped cuando elige pagar la seña por transferencia.</p>
        <label>Alias o cuenta<input value={v.transf_usd_alias} onChange={poner('transf_usd_alias')} /></label>
        <label>Titular de la cuenta<input value={v.transf_usd_titular} onChange={poner('transf_usd_titular')} /></label>

        <h3>Payoneer</h3>
        <label>Email de tu cuenta de Payoneer (solo para vos)<input type="email" value={v.payoneer_email} onChange={poner('payoneer_email')} /></label>

        <h3>Plazos</h3>
        <label>Horas que se guardan las fechas cuando el pago es manual<input type="number" min="1" max="72" value={v.retencion_manual_horas} onChange={poner('retencion_manual_horas')} /></label>
        <label>Minutos para pagar una reserva de Booking<input type="number" min="5" max="1440" value={v.booking_plazo_min} onChange={poner('booking_plazo_min')} /></label>
        <button className="boton grande">{ok ? 'Guardado' : 'Guardar'}</button>
      </form>
      <PayoneerConexion datos={datos} pedir={pedir} />
    </>
  )
}
