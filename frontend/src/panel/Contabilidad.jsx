import { useEffect, useMemo, useState } from 'react'
import { Camera, Eye, Trash2 } from 'lucide-react'
import { usd, ars, fecha } from '../api'
import { nombrePais } from '../paises'
import { CANALES } from './Reservas'

const hoyMza = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
const mesDe = (f, d = 0) => { const [a, m] = f.split('-').map(Number); const x = new Date(a, m - 1 + d, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` }
const finMes = (ym) => { const [a, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}` }
const periodos = () => {
  const h = hoyMza(); const m = mesDe(h)
  return { mes: ['Este mes', `${m}-01`, finMes(m)], pasado: ['Mes pasado', `${mesDe(h, -1)}-01`, finMes(mesDe(h, -1))], anio: ['Este año', `${h.slice(0, 4)}-01-01`, `${h.slice(0, 4)}-12-31`], todo: ['Todo', '', ''] }
}
const COLOR = { web: '#6f8f5a', booking: '#2f5fa7', airbnb: '#d9534f', manual: '#8a7a5c', externo: '#8a7a5c' }
const MEDIO = { mercadopago: 'Mercado Pago', transferencia_usd: 'Transferencia USD', payoneer: 'Payoneer', posnet: 'Posnet', efectivo: 'Efectivo', otro: 'Otro', manual: 'Otro' }

function Barras({ filas, color = '#6f8f5a', vacio }) {
  const max = Math.max(1, ...filas.map((f) => f[1]))
  if (!filas.length) return <p className="vacio">{vacio}</p>
  return (
    <ul className="barras">
      {filas.map(([n, v, extra]) => (
        <li key={n}><span className="barra-nombre">{n}</span><span className="barra-pista"><i style={{ width: `${(v / max) * 100}%`, background: color }} /></span><b>{extra ?? v}</b></li>
      ))}
    </ul>
  )
}

export function Numeros({ token, api }) {
  const P = useMemo(periodos, [])
  const [per, setPer] = useState('mes')
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const [, desde, hasta] = P[per]
    setD(null)
    api(`/admin/estadisticas?desde=${desde}&hasta=${hasta}`, { token }).then(setD).catch((e) => setError(e.message))
  }, [per, P, token, api])
  const ficha = (t, v, s) => <li className="tarjeta ficha-num"><small>{t}</small><strong>{v}</strong>{s && <em>{s}</em>}</li>
  return (
    <>
      <h2>NÚMEROS</h2>
      <div className="filtros" role="tablist">{Object.entries(P).map(([k, [n]]) => <button key={k} role="tab" aria-selected={per === k} className={per === k ? 'activo' : ''} onClick={() => setPer(k)}>{n}</button>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
      {!d ? <p>Cargando…</p> : (
        <>
          <ul className="fichas-num">
            {ficha('Cobrado', usd(d.cobrado_usd), `${usd(d.monedas.USD.recibido)} en dólares y ${ars(d.monedas.ARS.recibido)} en pesos`)}
            {ficha('Seña devuelta', usd(d.devuelto_usd), `${d.cancelaciones.cliente + d.cancelaciones.terranea} cancelaciones`)}
            {ficha('Gastos', usd(d.gastos_usd))}
            {ficha('Ganancia', usd(d.ganancia_usd), 'Cobrado menos devoluciones y gastos')}
          </ul>

          <h3>Reservas por canal</h3>
          <div className="tabla"><table>
            <thead><tr><th>Canal</th><th>Reservas</th><th>Noches</th><th>Total (USD)</th><th>Cobrado (USD)</th><th>Canceladas</th></tr></thead>
            <tbody>{Object.entries(d.canales).map(([c, v]) => <tr key={c}><td><span className="canal" style={{ background: COLOR[c] }}>{CANALES[c] || c}</span></td><td>{v.reservas}</td><td>{v.noches}</td><td>{v.total_usd ? usd(v.total_usd) : 'Se cobra en la plataforma'}</td><td>{usd(v.cobrado_usd)}</td><td>{v.canceladas}</td></tr>)}</tbody>
          </table></div>
          <p className="fuente">Airbnb y Booking sin datos cargados en el panel solo cuentan noches: el monto lo ve cada plataforma.</p>
          <p>Canceladas por el cliente: <b>{d.cancelaciones.cliente}</b> · Canceladas por Terranea: <b>{d.cancelaciones.terranea}</b></p>

          <h3>Cómo se cobró</h3>
          <Barras filas={Object.entries(d.medios).sort((a, b) => b[1] - a[1]).map(([m, v]) => [MEDIO[m] || m, v, usd(v)])} color="#8a7a5c" vacio="Todavía no hay cobros en este período." />

          <h3>De dónde vienen: Argentina, por provincia</h3>
          <Barras filas={Object.entries(d.origen.argentina).sort((a, b) => b[1] - a[1])} vacio="Todavía no hay reservas de la web con provincia." />
          <h3>De dónde vienen: resto del mundo, por país</h3>
          <Barras filas={Object.entries(d.origen.mundo).sort((a, b) => b[1] - a[1]).map(([c, v]) => [nombrePais(c, 'es'), v])} color="#2f5fa7" vacio="Todavía no hay reservas del exterior." />

          <h3>Gastos por categoría</h3>
          <Barras filas={d.gastos.map((g) => [g.categoria, g.usd, usd(g.usd)])} color="#d9534f" vacio="No hay gastos cargados en este período." />
        </>
      )}
    </>
  )
}

const CATEGORIAS = ['Internet', 'Impuesto municipal', 'Luz', 'Agua', 'Gas', 'Limpieza', 'Mantenimiento', 'Insumos', 'Sueldos', 'Seguros', 'Otros']

// La factura se achica en el navegador: pesa poco y se lee igual
async function reducirFactura(archivo) {
  const url = URL.createObjectURL(archivo)
  const img = new Image(); img.src = url; await img.decode()
  const k = Math.min(1, 1100 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(url)
  return c.toDataURL('image/jpeg', 0.72)
}

export function Gastos({ token, api, setError }) {
  const [lista, setLista] = useState([])
  const [foto, setFoto] = useState('')
  const [ver, setVer] = useState(null)
  const cargar = () => api('/admin/gastos', { token }).then(setLista).catch((e) => setError(e.message))
  useEffect(() => { cargar() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const guardar = async (e) => {
    e.preventDefault()
    const f = e.target
    const c = Object.fromEntries(new FormData(f))
    try {
      await api('/admin/gastos', { metodo: 'POST', token, cuerpo: { ...c, monto: Number(c.monto), foto } })
      f.reset(); setFoto(''); setError(''); cargar()
    } catch (err) { setError(err.message) }
  }
  const leerFoto = async (e) => { const a = e.target.files[0]; if (a) { try { setFoto(await reducirFactura(a)) } catch { setError('No se pudo leer esa foto.') } } }
  const mes = hoyMza().slice(0, 7)
  const totalMes = lista.filter((g) => g.fecha.startsWith(mes)).reduce((s, g) => s + g.monto_usd, 0)
  const verFoto = async (g) => { try { setVer((await api(`/admin/gastos/${g.id}/foto`, { token })).foto) } catch (err) { setError(err.message) } }
  return (
    <>
      <h2>GASTOS</h2>
      <p>Cargue cada gasto para saber la ganancia real. Puede sacarle una foto a la factura.</p>
      <form className="tarjeta formulario" onSubmit={guardar}>
        <label>Fecha<input type="date" name="fecha" defaultValue={hoyMza()} required /></label>
        <label>Qué se pagó<select name="categoria">{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Detalle (opcional)<input name="descripcion" maxLength="200" /></label>
        <label>Monto<input name="monto" type="number" min="0.01" step="0.01" inputMode="decimal" required /></label>
        <label>Moneda<select name="moneda" defaultValue="ARS"><option value="ARS">Pesos</option><option value="USD">Dólares</option></select></label>
        <label className="boton borde foto-factura"><Camera size={20} />{foto ? 'Cambiar foto de la factura' : 'Sacar o elegir foto de la factura'}<input type="file" accept="image/*" capture="environment" hidden onChange={leerFoto} /></label>
        {foto && <img className="factura-previa" src={foto} alt="Factura" />}
        <button className="boton grande">Guardar gasto</button>
      </form>
      <p><strong>Gastos de este mes: {usd(Math.round(totalMes))}</strong></p>
      {!lista.length && <p className="vacio">Todavía no hay gastos.</p>}
      <ul className="reservas">
        {lista.map((g) => (
          <li key={g.id} className="tarjeta">
            <div className="reserva-cabeza"><strong>{g.categoria}</strong><span>{g.moneda === 'USD' ? usd(g.monto_usd) : ars(g.monto_ars)}</span></div>
            <p>{fecha(g.fecha)}{g.descripcion ? ` · ${g.descripcion}` : ''} · equivale a {g.moneda === 'USD' ? ars(g.monto_ars) : usd(g.monto_usd)}</p>
            <div className="acciones-reserva">
              {g.tiene_foto ? <button className="enlace" onClick={() => verFoto(g)}><Eye size={18} />Ver factura</button> : null}
              <button className="enlace" onClick={() => window.confirm('¿Borrar este gasto?') && api(`/admin/gastos/${g.id}`, { metodo: 'DELETE', token }).then(cargar)}><Trash2 size={18} />Borrar</button>
            </div>
          </li>
        ))}
      </ul>
      {ver && <div className="visor" onClick={() => setVer(null)}><img src={ver} alt="Factura" /><button className="boton">Cerrar</button></div>}
    </>
  )
}
