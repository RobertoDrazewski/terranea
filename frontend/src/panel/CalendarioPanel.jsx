import { useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Eye, EyeOff, Link2, RefreshCw, Sunset, Trash2, UserRound, X } from 'lucide-react'
import { usd, fecha } from '../api'
import { CANALES, estadoDe } from './Reservas'

const campos = (e) => Object.fromEntries(new FormData(e.target))
const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const noches = (r) => Math.round((Date.parse(r.salida) - Date.parse(r.entrada)) / 86_400_000)
const Borrar = ({ onClick }) => <button type="button" className="enlace" onClick={onClick}><Trash2 size={18} />Borrar</button>

export function Modal({ titulo, cerrar, children }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={cerrar}>
      <div className="modal-caja" onClick={(e) => e.stopPropagation()}>
        <div className="modal-cabeza"><h3>{titulo}</h3><button className="enlace" onClick={cerrar} aria-label="Cerrar"><X size={26} /></button></div>
        {children}
      </div>
    </div>
  )
}

export function Sincronizar({ datos, pedir, api, token }) {
  const [copiado, setCopiado] = useState(false)
  const [url, setUrl] = useState('')
  const [prueba, setPrueba] = useState(null)
  const [probando, setProbando] = useState(false)
  const probarEnlace = async () => {
    setProbando(true); setPrueba(null)
    try { setPrueba(await api('/admin/calendarios/probar', { metodo: 'POST', cuerpo: { url }, token })) } catch (e) { setPrueba({ ok: false, mensaje: e.message }) }
    setProbando(false)
  }
  const actualizar = async () => { setProbando(true); await pedir('/admin/sincronizar', 'POST'); setProbando(false) }
  const enlace = `${window.location.origin}/api/ical/terranea.ics`
  const copiar = async () => { try { await navigator.clipboard.writeText(enlace); setCopiado(true) } catch { window.prompt('Copiá este enlace:', enlace) } }
  const alta = async (e) => { e.preventDefault(); const f = e.target; if (await pedir('/admin/calendarios', 'POST', campos(e))) { f.reset(); setUrl(''); setPrueba(null) } }
  return (
    <>
      <p>Así las reservas de todos lados quedan en un solo calendario y no se pisan.</p>
      <ol className="pasos">
        <li>En Airbnb o Booking, copiá el enlace de calendario que dice "Exportar calendario" y pegalo acá abajo.</li>
        <li>En esas mismas páginas, en "Importar calendario", pegá este enlace:
          <code>{enlace}</code>
          <button className="enlace" onClick={copiar}><Copy size={18} />{copiado ? 'Copiado' : 'Copiar enlace'}</button>
        </li>
      </ol>
      <form className="formulario" onSubmit={alta}>
        <label>Plataforma<select name="nombre"><option>Airbnb</option><option>Booking</option></select></label>
        <label>Enlace del calendario<input name="url" type="url" placeholder="https://" required value={url} onChange={(e) => { setUrl(e.target.value); setPrueba(null) }} /></label>
        <div className="acciones-reserva">
          <button type="button" className="boton borde" onClick={probarEnlace} disabled={!url || probando}>Probar enlace</button>
          <button className="boton grande">Conectar</button>
        </div>
        {prueba && <p className={prueba.ok ? 'aviso' : 'error'} role="status">{prueba.mensaje}</p>}
      </form>
      <ul className="reservas">
        {datos.calendarios.map((c) => (
          <li key={c.id} className="tarjeta">
            <div><strong>{c.nombre}</strong><p>{c.error ? `No se pudo leer: ${c.error}` : c.ultima_sync ? `Conexión correcta. Última lectura: ${c.ultima_sync}` : 'Todavía no se leyó. Tocá "Actualizar ahora" para probar.'}</p></div>
            <div className="acciones-reserva"><Borrar onClick={() => window.confirm('¿Desconectar este calendario? Se sacan sus reservas de acá.') && pedir(`/admin/calendarios/${c.id}`, 'DELETE')} /></div>
          </li>
        ))}
      </ul>
      {datos.calendarios.length > 0 && <button className="boton borde" onClick={actualizar} disabled={probando}><RefreshCw size={18} />Actualizar ahora</button>}
    </>
  )
}

function Sunsets({ datos, pedir }) {
  const alta = async (e) => { e.preventDefault(); const f = e.target; if (await pedir('/admin/sunsets', 'POST', campos(e))) f.reset() }
  return (
    <>
      <p>Las fechas nuevas quedan ocultas. Se muestran en la web cuando tocás "Publicar".</p>
      <form className="formulario" onSubmit={alta}>
        <label>Fecha<input type="date" name="fecha" required /></label>
        <label>Menú<input name="menu" /></label>
        <label>Maridaje<input name="maridaje" /></label>
        <button className="boton grande">Agregar</button>
      </form>
      <ul className="reservas">
        {datos.sunsets.map((s) => (
          <li key={s.id} className="tarjeta">
            <div><strong>{fecha(s.fecha)}</strong><p>{s.menu || 'Sin menú'}{s.maridaje ? ` · ${s.maridaje}` : ''}</p><p><b>{s.publicado ? 'Visible en la web' : 'Oculto'}</b></p></div>
            <div className="acciones-reserva">
              <button className="boton borde" onClick={() => pedir(`/admin/sunsets/${s.id}`, 'PUT', { publicado: !s.publicado })}>{s.publicado ? <><EyeOff size={18} />Ocultar</> : <><Eye size={18} />Publicar</>}</button>
              <Borrar onClick={() => window.confirm('¿Borrar este sunset?') && pedir(`/admin/sunsets/${s.id}`, 'DELETE')} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function CalendarioPanel({ datos, pedir, ir }) {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
  const [mes, setMes] = useState(() => new Date(`${hoy.slice(0, 7)}-01T00:00:00`))
  const [elegida, setElegida] = useState(null)
  const [modal, setModal] = useState(null)
  const a = mes.getFullYear(), m = mes.getMonth()
  const huecos = (new Date(a, m, 1).getDay() + 6) % 7
  const dias = new Date(a, m + 1, 0).getDate()
  const filas = Math.ceil((huecos + dias) / 7)
  const vivas = datos.reservas.filter((r) => r.estado !== 'cancelada')
  const primero = iso(a, m, 1), siguiente = iso(m === 11 ? a + 1 : a, (m + 1) % 12, 1)
  const delMes = vivas.filter((r) => r.entrada < siguiente && r.salida > primero).sort((x, y) => x.entrada.localeCompare(y.entrada))
  const titulo = mes.toLocaleDateString('es-AR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase()) + ' ' + a
  const mover = (n) => { setMes(new Date(a, m + n, 1)); setElegida(null) }

  return (
    <div className="pantalla calendario-pantalla">
      <div className="pantalla-cabeza">
        <h2>CALENDARIO</h2>
        <div className="cal-nav">
          <button className="redondo" onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft /></button>
          <strong>{titulo}</strong>
          <button className="redondo" onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight /></button>
          <button className="boton borde chico" onClick={() => { setMes(new Date(`${hoy.slice(0, 7)}-01T00:00:00`)); setElegida(null) }}>Hoy</button>
        </div>
        <div className="cal-botones">
          <button className="boton borde chico" onClick={() => ir('ajustes')}><Link2 size={18} />Airbnb y Booking</button>
          <button className="boton borde chico" onClick={() => setModal('sunsets')}><Sunset size={18} />Sunsets</button>
        </div>
      </div>
      <p className="leyenda-canales">{['web', 'booking', 'airbnb', 'manual'].map((c) => <span key={c}><i className={`c-${c}`} />{CANALES[c]}</span>)}<span><i className="c-pendiente" />Pendiente de pago</span></p>

      <div className="cal-grande" style={{ '--filas': filas }}>
        {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map((d) => <span key={d} className="cal-semana">{d}</span>)}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} className="cal-vacio" />)}
        {Array.from({ length: dias }, (_, i) => {
          const f = iso(a, m, i + 1)
          const r = vivas.find((x) => x.entrada <= f && f < x.salida)
          const sale = vivas.find((x) => x.salida === f)
          return (
            <button key={f} type="button" className={`cal-dia${r ? ` ocupa c-${r.canal || 'manual'}${r.estado === 'pendiente' && r.origen !== 'externo' ? ' pend' : ''}` : ''}${f === hoy ? ' es-hoy' : ''}${f < hoy ? ' pasado' : ''}${r && elegida === r.id ? ' elegido' : ''}`}
              onClick={() => r && setElegida(r.id === elegida ? null : r.id)}>
              <b>{i + 1}</b>
              {r && <span className={`cal-res${r.entrada === f ? ' entra' : ''}`}>{r.nombre}</span>}
              {sale && <small>Sale {sale.nombre}</small>}
            </button>
          )
        })}
      </div>

      <div className="reservas-mes">
        {delMes.length === 0 && <p className="vacio">No hay reservas en este mes.</p>}
        {delMes.map((r) => {
          const e = estadoDe(r)
          const saldo = Math.max(0, Math.round((r.total_usd - r.pagado_usd) * 100) / 100)
          return (
            <article key={r.id} className={`tarjeta reserva-mini c-${r.canal || 'manual'}${elegida === r.id ? ' elegida' : ''}`} onClick={() => setElegida(r.id === elegida ? null : r.id)}>
              <div className="mini-cabeza"><strong>{r.nombre}</strong><span className={`canal c-${r.canal || 'manual'}`}>{CANALES[r.canal] || 'A mano'}</span></div>
              <p>{fecha(r.entrada)} al {fecha(r.salida)} · {noches(r)} noches{r.huespedes ? <> · <UserRound size={15} className="en-linea" />{r.huespedes}</> : null}</p>
              <p className={`estado ${e.id}`}><e.Icono size={16} />{e.texto}</p>
              {r.origen !== 'externo' && <p className="dinero">Total {usd(r.total_usd)} · Pagado {usd(r.pagado_usd)}{saldo > 0 ? ` · Falta ${usd(saldo)}` : ''}</p>}
              <button className="enlace" onClick={(ev) => { ev.stopPropagation(); ir('reservas') }}>Abrir en RESERVAS</button>
            </article>
          )
        })}
      </div>

      {modal && <Modal titulo={modal === 'sync' ? 'Airbnb y Booking' : 'Sunsets de la temporada'} cerrar={() => setModal(null)}>{modal === 'sync' ? <Sincronizar datos={datos} pedir={pedir} /> : <Sunsets datos={datos} pedir={pedir} />}</Modal>}
    </div>
  )
}
