import { useCallback, useEffect, useState } from 'react'
import { BadgeDollarSign, CalendarDays, ClipboardList, FileDown, FileText, LayoutDashboard, ListChecks, LogOut, Mail, Megaphone, MessageCircle, Settings, Sprout, Trash2, Wallet, BedDouble, Users } from 'lucide-react'
import { api, usd, ars, fecha } from '../api'
import { logo } from '../fotos'
import Calendario from '../componentes/Calendario'
import Finca from './Finca'
import './panel.css'

const MENU = [['resumen', 'Resumen', LayoutDashboard], ['reservas', 'Reservas', ClipboardList], ['calendario', 'Calendario', CalendarDays],
  ['tarifas', 'Tarifas', BadgeDollarSign], ['presupuestos', 'Presupuestos', FileText], ['mensajes', 'Mensajes', Mail],
  ['promos', 'Promociones', Megaphone], ['requisitos', 'Requisitos', ListChecks], ['finca', 'Finca', Sprout], ['ajustes', 'Ajustes', Settings]]

const leer = () => { try { return sessionStorage.getItem('terranea') } catch { return null } }
const campos = (e) => Object.fromEntries(new FormData(e.target))
const pdf = () => import('../pdf')
const wa = (tel, texto) => `https://wa.me/${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`
const OCUPAN = ['señada', 'confirmada']

export default function Panel() {
  const [token, setToken] = useState(leer)
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState('resumen')
  const [error, setError] = useState('')

  const salir = useCallback(() => { try { sessionStorage.removeItem('terranea') } catch { /* sin almacenamiento */ } setToken(null); setDatos(null) }, [])
  const cargar = useCallback(() => api('/admin/datos', { token }).then(setDatos).catch((e) => (e.estado === 401 ? salir() : setError(e.message))), [token, salir])
  useEffect(() => { if (token) cargar() }, [token, cargar])

  const pedir = async (ruta, metodo, cuerpo) => {
    setError('')
    try {
      const r = await api(ruta, { metodo, cuerpo, token })
      await cargar()
      return r
    } catch (e) {
      setError(e.message)
      return null
    }
  }

  if (!token) {
    const ingresar = async (e) => {
      e.preventDefault()
      try {
        const r = await api('/admin/ingresar', { metodo: 'POST', cuerpo: campos(e) })
        try { sessionStorage.setItem('terranea', r.token) } catch { /* sin almacenamiento */ }
        setError('')
        setToken(r.token)
      } catch (err) { setError(err.message || 'No se pudo conectar.') }
    }
    return (
      <form className="ingreso" onSubmit={ingresar}>
        <img src={logo} alt="Terranea" />
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Contraseña<input name="clave" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton">Ingresar</button>
      </form>
    )
  }
  if (!datos) return <p className="ingreso">{error || 'Cargando…'}</p>

  const props = { datos, pedir, token, api }
  const Vista = { resumen: Resumen, reservas: Reservas, calendario: VistaCalendario, tarifas: Tarifas, presupuestos: Presupuestos,
    mensajes: Mensajes, promos: Promos, requisitos: Requisitos, finca: Finca, ajustes: Ajustes }[vista]

  return (
    <div className="panel">
      <nav>
        <img src={logo} alt="Terranea" />
        {MENU.map(([id, n, Icono]) => <button key={id} className={vista === id ? 'activo' : ''} onClick={() => { setVista(id); setError('') }}><Icono size={20} />{n}</button>)}
        <button onClick={salir}><LogOut size={20} />Salir</button>
      </nav>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        <Vista {...props} />
      </main>
    </div>
  )
}

function Tabla({ cabeza, filas }) {
  if (!filas.length) return <p>Todavía no hay registros.</p>
  return (
    <div className="tabla"><table>
      <thead><tr>{cabeza.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{filas.map(([id, ...f]) => <tr key={id}>{f.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  )
}
const Borrar = ({ onClick }) => <button className="enlace" onClick={onClick}><Trash2 size={16} />Borrar</button>

function Resumen({ datos }) {
  const hoy = new Date().toLocaleDateString('sv-SE')
  const firmes = datos.reservas.filter((r) => OCUPAN.includes(r.estado) && r.origen !== 'externo')
  const proximas = firmes.filter((r) => r.salida >= hoy).sort((a, b) => a.entrada.localeCompare(b.entrada))
  const noches = firmes.reduce((s, r) => s + (Date.parse(r.salida) - Date.parse(r.entrada)) / 86400000, 0)
  const fichas = [[Wallet, usd(firmes.reduce((s, r) => s + r.total_usd, 0)), 'Total reservado'],
    [BadgeDollarSign, ars(datos.pagos.reduce((s, p) => s + p.monto_ars, 0)), 'Señas cobradas'],
    [BedDouble, noches, 'Noches vendidas'], [Users, proximas.length, 'Estadías por venir'],
    [Mail, datos.mensajes.filter((m) => m.estado === 'nuevo').length, 'Mensajes sin responder']]
  return (
    <>
      <h2>Resumen</h2>
      <ul className="fichas">{fichas.map(([Icono, v, n]) => <li key={n}><Icono /><div><strong>{v}</strong><p>{n}</p></div></li>)}</ul>
      <h3>Próximas llegadas</h3>
      <Tabla cabeza={['Llegada', 'Salida', 'Huésped', 'Total']} filas={proximas.slice(0, 8).map((r) => [r.id, fecha(r.entrada), fecha(r.salida), r.nombre, usd(r.total_usd)])} />
    </>
  )
}

function Reservas({ datos, pedir }) {
  const bajar = async (r) => (await (await pdf()).comprobante(r)).save(`${r.codigo}.pdf`)
  const listado = async () => {
    const filas = datos.reservas.map((r) => [`${fecha(r.entrada)} al ${fecha(r.salida)}, ${r.nombre} (${r.estado})`, usd(r.total_usd)])
    ;(await (await pdf()).documento('Listado de reservas', filas)).save('reservas.pdf')
  }
  const nueva = async (e) => {
    e.preventDefault()
    const f = e.target
    if (await pedir('/admin/reservas', 'POST', campos(e))) f.reset()
  }
  return (
    <>
      <h2>Reservas</h2>
      <button className="boton borde" onClick={listado}><FileDown size={18} />Listado en PDF</button>
      <Tabla cabeza={['Estadía', 'Huésped', 'Contacto', 'Total', 'Origen', 'Estado', '']} filas={datos.reservas.map((r) => [r.id,
        `${fecha(r.entrada)} al ${fecha(r.salida)}`, r.nombre,
        r.telefono ? <a href={wa(r.telefono, `Hola ${r.nombre}, te escribimos de Terranea por tu reserva ${r.codigo}.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> {r.telefono}</a> : r.email,
        usd(r.total_usd), r.origen,
        <select value={r.estado} onChange={(e) => pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: e.target.value })} aria-label="Estado">
          {['pendiente', 'señada', 'confirmada', 'cancelada'].map((s) => <option key={s}>{s}</option>)}
        </select>,
        <button className="enlace" onClick={() => bajar(r)}><FileDown size={16} />PDF</button>])} />
      <h3>Cargar reserva o bloquear fechas</h3>
      <form className="barra" onSubmit={nueva}>
        <label>Llegada<input type="date" name="entrada" required /></label>
        <label>Salida<input type="date" name="salida" required /></label>
        <label>Nombre<input name="nombre" /></label>
        <label>Teléfono<input name="telefono" /></label>
        <label>Huéspedes<input type="number" name="huespedes" min="0" max="7" /></label>
        <button className="boton">Guardar</button>
      </form>
    </>
  )
}

function VistaCalendario({ datos }) {
  const [elegida, setElegida] = useState(null)
  const ocupadas = datos.reservas.filter((r) => OCUPAN.includes(r.estado))
  return (
    <>
      <h2>Calendario</h2>
      <div className="angosto"><Calendario ocupadas={ocupadas} detalle={(r) => r.nombre} alElegir={(_, r) => setElegida(r)} /></div>
      {elegida && <p><strong>{elegida.nombre}</strong>: {fecha(elegida.entrada)} al {fecha(elegida.salida)}, {usd(elegida.total_usd)}, origen {elegida.origen}.</p>}
    </>
  )
}

function Tarifas({ datos, pedir }) {
  const guardar = (e) => { e.preventDefault(); const c = campos(e); pedir('/admin/tarifas', 'PUT', Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Number(v)]))) }
  return (
    <>
      <h2>Tarifas</h2>
      <p>Precio por noche de la casa completa, mes por mes.</p>
      <form className="barra" onSubmit={guardar}>
        <label>Año<input type="number" name="anio" defaultValue={new Date().getFullYear() + 1} required /></label>
        <label>Mes<select name="mes">{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2026, i).toLocaleDateString('es', { month: 'long' })}</option>)}</select></label>
        <label>USD por noche<input type="number" name="precio_usd" min="1" required /></label>
        <label>Mínimo de noches<input type="number" name="min_noches" min="1" defaultValue="2" required /></label>
        <button className="boton">Guardar</button>
      </form>
      <Tabla cabeza={['Mes', 'Noche', 'Mínimo']} filas={datos.tarifas.map((t) => [`${t.anio}-${t.mes}`, `${String(t.mes).padStart(2, '0')}/${t.anio}`, usd(t.precio_usd), t.min_noches])} />
    </>
  )
}

function Presupuestos({ datos, pedir }) {
  const [aviso, setAviso] = useState('')
  const crear = async (e) => {
    e.preventDefault()
    const f = e.target
    const c = campos(e)
    const items = []
    if (c.entrada && c.salida) {
      const p = await pedir(`/admin/cotizar?entrada=${c.entrada}&salida=${c.salida}`, 'GET')
      if (!p) return
      items.push({ detalle: `Alojamiento del ${fecha(c.entrada)} al ${fecha(c.salida)} (${p.noches} noches)`, monto: p.alojamiento })
      if (p.descuento) items.push({ detalle: p.promo, monto: -p.descuento })
      items.push({ detalle: 'Limpieza', monto: p.limpieza })
    }
    if (c.extra && c.monto) items.push({ detalle: c.extra, monto: Number(c.monto) })
    if (!items.length) return setAviso('Cargá fechas o un concepto con su monto.')
    const vence = new Date(Date.now() + Number(datos.ajustes.validez_dias) * 86400000).toLocaleDateString('sv-SE')
    const ok = await pedir('/admin/presupuestos', 'POST', { nombre: c.nombre, email: c.email, telefono: c.telefono, notas: c.notas, items, total_usd: items.reduce((s, i) => s + i.monto, 0), valido_hasta: vence })
    if (ok) { f.reset(); setAviso('Presupuesto creado.') }
  }
  const bajar = async (p) => (await (await pdf()).presupuesto(p)).save(`presupuesto-terranea-${p.id}.pdf`)
  const mandar = async (p) => {
    const doc = await (await pdf()).presupuesto(p)
    if (await pedir(`/admin/presupuestos/${p.id}/enviar`, 'POST', { pdf: doc.output('datauristring').split(',')[1] })) setAviso('Enviado por correo.')
  }
  return (
    <>
      <h2>Presupuestos</h2>
      <form className="barra" onSubmit={crear}>
        <label>Nombre<input name="nombre" required /></label><label>Email<input name="email" type="email" /></label><label>Teléfono<input name="telefono" /></label>
        <label>Llegada<input type="date" name="entrada" /></label><label>Salida<input type="date" name="salida" /></label>
        <label>Otro concepto<input name="extra" placeholder="Chef privado" /></label><label>Monto USD<input type="number" name="monto" /></label>
        <label>Notas<input name="notas" /></label><button className="boton">Crear</button>
      </form>
      {aviso && <p role="status">{aviso}</p>}
      <Tabla cabeza={['Número', 'Cliente', 'Total', 'Válido hasta', '']} filas={datos.presupuestos.map((p) => [p.id, p.id, p.nombre, usd(p.total_usd), fecha(p.valido_hasta),
        <span className="acciones">
          <button className="enlace" onClick={() => bajar(p)}><FileDown size={16} />PDF</button>
          {p.email && <button className="enlace" onClick={() => mandar(p)}><Mail size={16} />Enviar</button>}
          {p.telefono && <a href={wa(p.telefono, `Hola ${p.nombre}, tu presupuesto de Terranea es de ${usd(p.total_usd)}, válido hasta el ${fecha(p.valido_hasta)}.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>}
          <Borrar onClick={() => pedir(`/admin/presupuestos/${p.id}`, 'DELETE')} />
        </span>])} />
    </>
  )
}

function Mensajes({ datos, pedir }) {
  const responder = async (e, m) => {
    e.preventDefault()
    const { respuesta } = campos(e)
    const r = await pedir(`/admin/mensajes/${m.id}/responder`, 'POST', { respuesta })
    if (r && !r.enviado) window.location.href = `mailto:${m.email}?subject=${encodeURIComponent('Terranea Casa Rural')}&body=${encodeURIComponent(respuesta)}`
  }
  return (
    <>
      <h2>Mensajes</h2>
      {!datos.mensajes.length && <p>Todavía no hay consultas.</p>}
      {datos.mensajes.map((m) => (
        <article key={m.id} className="mensaje">
          <h3>{m.nombre}</h3>
          <p>{m.email} {m.telefono}. Estado: {m.estado}</p>
          <p>{m.texto}</p>
          <form onSubmit={(e) => responder(e, m)}>
            <textarea name="respuesta" rows="3" defaultValue={m.respuesta || ''} aria-label="Respuesta" required />
            <button className="boton"><Mail size={18} />Responder</button>
            {m.telefono && <a className="boton borde" href={wa(m.telefono, `Hola ${m.nombre}, te escribimos de Terranea.`)} target="_blank" rel="noreferrer">WhatsApp</a>}
          </form>
        </article>
      ))}
    </>
  )
}

function Alta({ ruta, pedir, entradas }) {
  const guardar = async (e) => { e.preventDefault(); const f = e.target; if (await pedir(ruta, 'POST', { activa: 1, ...campos(e) })) f.reset() }
  return (
    <form className="barra" onSubmit={guardar}>
      {entradas.map(([n, etiqueta, tipo = 'text']) => <label key={n}>{etiqueta}<input name={n} type={tipo} required /></label>)}
      <button className="boton">Agregar</button>
    </form>
  )
}

const Promos = ({ datos, pedir }) => (
  <>
    <h2>Promociones</h2>
    <p>Se muestran en la web y el descuento se aplica a las llegadas dentro del período.</p>
    <Alta ruta="/admin/promos" pedir={pedir} entradas={[['titulo', 'Título'], ['texto', 'Texto'], ['descuento_pct', 'Descuento %', 'number'], ['desde', 'Desde', 'date'], ['hasta', 'Hasta', 'date']]} />
    <Tabla cabeza={['Título', 'Descuento', 'Período', '']} filas={datos.promos.map((p) => [p.id, p.titulo, `${p.descuento_pct}%`, `${fecha(p.desde)} al ${fecha(p.hasta)}`, <Borrar onClick={() => pedir(`/admin/promos/${p.id}`, 'DELETE')} />])} />
  </>
)

const Requisitos = ({ datos, pedir }) => (
  <>
    <h2>Requisitos para reservar</h2>
    <Alta ruta="/admin/requisitos" pedir={pedir} entradas={[['texto_es', 'En español'], ['texto_en', 'En inglés']]} />
    <Tabla cabeza={['Español', 'Inglés', '']} filas={datos.requisitos.map((r) => [r.id, r.texto_es, r.texto_en, <Borrar onClick={() => pedir(`/admin/requisitos/${r.id}`, 'DELETE')} />])} />
  </>
)

function Ajustes({ datos, pedir }) {
  const etiquetas = { precio_base_usd: 'Precio base por noche (USD)', min_noches: 'Mínimo de noches base', limpieza_usd: 'Limpieza (USD)', sena_pct: 'Seña %', cotizacion: 'Pesos por dólar', checkin: 'Entrada', checkout: 'Salida', capacidad: 'Capacidad', validez_dias: 'Validez de presupuestos (días)' }
  return (
    <>
      <h2>Ajustes</h2>
      <form className="barra" onSubmit={(e) => { e.preventDefault(); pedir('/admin/ajustes', 'PUT', campos(e)) }}>
        {Object.entries(etiquetas).map(([k, n]) => <label key={k}>{n}<input name={k} defaultValue={datos.ajustes[k]} required /></label>)}
        <button className="boton">Guardar</button>
      </form>
      <h3>Calendarios externos (Airbnb, Booking)</h3>
      <p>Pegá el enlace iCal de cada plataforma. En cada una, importá este enlace: <code>{window.location.origin}/api/ical/terranea.ics</code></p>
      <Alta ruta="/admin/calendarios" pedir={pedir} entradas={[['nombre', 'Plataforma'], ['url', 'Enlace iCal', 'url']]} />
      <Tabla cabeza={['Plataforma', 'Última sincronización', 'Error', '']} filas={datos.calendarios.map((c) => [c.id, c.nombre, c.ultima_sync || 'Pendiente', c.error || '', <Borrar onClick={() => pedir(`/admin/calendarios/${c.id}`, 'DELETE')} />])} />
      <button className="boton borde" onClick={() => pedir('/admin/sincronizar', 'POST')}>Sincronizar ahora</button>
      <h3>Usuarios del panel</h3>
      <Alta ruta="/admin/usuarios" pedir={pedir} entradas={[['nombre', 'Nombre'], ['email', 'Email', 'email'], ['clave', 'Contraseña (10 o más)', 'password']]} />
      <Tabla cabeza={['Nombre', 'Email', '']} filas={datos.usuarios.map((u) => [u.id, u.nombre, u.email, <Borrar onClick={() => pedir(`/admin/usuarios/${u.id}`, 'DELETE')} />])} />
    </>
  )
}
