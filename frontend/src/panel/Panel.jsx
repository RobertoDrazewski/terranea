import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, ClipboardList, Copy, Eye, EyeOff, FileDown, LogOut, Mail, MessageCircle, Plus, DollarSign, RefreshCw, Trash2 } from 'lucide-react'
import { api, usd, ars, fecha } from '../api'
import { logo } from '../fotos'
import Calendario from '../componentes/Calendario'
import './panel.css'

const MENU = [['reservas', 'Reservas', ClipboardList], ['calendario', 'Calendario', CalendarDays]]

const leer = () => { try { return sessionStorage.getItem('terranea') } catch { return null } }
const campos = (e) => Object.fromEntries(new FormData(e.target))
const pdf = () => import('../pdf')
const wa = (tel, texto) => `https://wa.me/${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`
const OCUPAN = ['señada', 'confirmada']

export default function Panel() {
  const [token, setToken] = useState(leer)
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState('reservas')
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

  const props = { datos, pedir, token, api, setError }
  const Vista = { reservas: Reservas, calendario: VistaCalendario }[vista]

  return (
    <div className="panel">
      <nav>
        <img src={logo} alt="Terranea" />
        {MENU.map(([id, n, Icono]) => <button key={id} className={vista === id ? 'activo' : ''} onClick={() => { setVista(id); setError('') }}><Icono size={24} />{n}</button>)}
        <a className="volver" href="/">Volver a la web</a>
        <button onClick={salir}><LogOut size={22} />Salir</button>
      </nav>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        <Vista {...props} />
      </main>
    </div>
  )
}

const ORIGEN = { web: 'Web', manual: 'Cargada a mano', externo: 'Airbnb o Booking' }
const ESTADO = { pendiente: 'Esperando la seña', señada: 'Con seña', confirmada: 'Confirmada', cancelada: 'Cancelada' }
const Borrar = ({ onClick }) => <button className="enlace" onClick={onClick}><Trash2 size={18} />Borrar</button>

function Reservas({ datos, pedir }) {
  const [abierto, setAbierto] = useState(false)
  const hoy = new Date().toLocaleDateString('sv-SE')
  const bajar = async (r) => (await (await pdf()).comprobante(r)).save(`${r.codigo}.pdf`)
  const nueva = async (e) => {
    e.preventDefault()
    const f = e.target
    if (await pedir('/admin/reservas', 'POST', campos(e))) { f.reset(); setAbierto(false) }
  }
  const lista = [...datos.reservas].filter((r) => r.estado !== 'cancelada').sort((a, b) => (a.salida >= hoy) === (b.salida >= hoy) ? a.entrada.localeCompare(b.entrada) : a.salida >= hoy ? -1 : 1)
  const nuevas = datos.mensajes.filter((m) => m.estado === 'nuevo')
  return (
    <>
      <h2>Reservas</h2>
      <button className="boton grande" onClick={() => setAbierto(!abierto)}><Plus size={22} />Cargar una reserva o bloquear fechas</button>
      {abierto && (
        <form className="tarjeta formulario" onSubmit={nueva}>
          <label>Llegada<input type="date" name="entrada" required /></label>
          <label>Salida<input type="date" name="salida" required /></label>
          <label>Nombre (si es un bloqueo, dejalo vacío)<input name="nombre" /></label>
          <label>Teléfono<input name="telefono" /></label>
          <label>Cantidad de personas<input type="number" name="huespedes" min="0" max="7" /></label>
          <button className="boton grande">Guardar</button>
        </form>
      )}
      {!lista.length && <p className="vacio">Todavía no hay reservas.</p>}
      <ul className="reservas">
        {lista.map((r) => (
          <li key={r.id} className={`tarjeta ${r.salida < hoy ? 'pasada' : ''}`}>
            <div>
              <strong>{r.nombre || 'Sin nombre'}</strong>
              <p>{fecha(r.entrada)} al {fecha(r.salida)}{r.huespedes ? `, ${r.huespedes} personas` : ''}</p>
              <p>{usd(r.total_usd)} · {ORIGEN[r.origen] || r.origen} · <b>{ESTADO[r.estado] || r.estado}</b></p>
            </div>
            <div className="acciones-reserva">
              {r.origen !== 'externo' && r.estado !== 'confirmada' && <button className="boton" onClick={() => pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: 'confirmada' })}>Confirmar</button>}
              {r.origen !== 'externo' && <button className="boton borde" onClick={() => window.confirm('¿Cancelar esta reserva? Las fechas quedan libres.') && pedir(`/admin/reservas/${r.id}`, 'PUT', { estado: 'cancelada' })}>Cancelar</button>}
              {r.telefono && <a className="enlace" href={wa(r.telefono, `Hola ${r.nombre}, te escribimos de Terranea por tu reserva ${r.codigo}.`)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
              {r.origen !== 'externo' && <button className="enlace" onClick={() => bajar(r)}><FileDown size={18} />PDF</button>}
            </div>
          </li>
        ))}
      </ul>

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

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function Precios({ datos, pedir }) {
  const a = datos.ajustes
  const cot = Number(a.cotizacion)
  // Los próximos 12 meses; si un mes no tiene precio cargado, arranca con el precio base
  const meses = useMemo(() => {
    const [y, m] = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' }).split('-').map(Number)
    return Array.from({ length: 12 }, (_, i) => {
      const anio = y + Math.floor((m - 1 + i) / 12), mes = ((m - 1 + i) % 12) + 1
      const t = datos.tarifas.find((x) => x.anio === anio && x.mes === mes)
      return { anio, mes, precio_usd: t?.precio_usd ?? Number(a.precio_base_usd), min_noches: t?.min_noches ?? Number(a.min_noches) }
    })
  }, [datos.tarifas, a.precio_base_usd, a.min_noches])
  const [filas, setFilas] = useState(meses)
  const [extras, setExtras] = useState({ limpieza_usd: a.limpieza_usd, sena_pct: a.sena_pct })
  const [guardado, setGuardado] = useState(false)
  useEffect(() => setFilas(meses), [meses])
  const cambiar = (i, k, v) => { setGuardado(false); setFilas((f) => f.map((x, j) => (j === i ? { ...x, [k]: v } : x))) }
  const guardar = async (e) => {
    e.preventDefault()
    const ok = await pedir('/admin/tarifas', 'PUT', filas.map((f) => ({ ...f, precio_usd: Number(f.precio_usd), min_noches: Number(f.min_noches) })))
    if (ok) setGuardado(!!(await pedir('/admin/ajustes', 'PUT', extras)))
  }
  const dias = a.cotizacion_fecha ? (Date.now() - Date.parse(a.cotizacion_fecha)) / 86_400_000 : null
  return (
    <>
      <h3>Precios</h3>
      <p>Todos los precios van en dólares. Los cambios valen para las reservas nuevas.</p>
      <div className="tarjeta dolar">
        <DollarSign size={28} />
        <div>
          <strong>Dólar hoy: {ars(cot)}</strong>
          <p>
            {a.cotizacion_fecha ? `Dólar MEP, actualizado el ${new Date(a.cotizacion_fecha).toLocaleString('es-AR', { timeZone: 'America/Argentina/Mendoza', dateStyle: 'short', timeStyle: 'short' })}.` : 'Valor de referencia: todavía no se pudo consultar el dólar.'}
            {dias > 1.5 && ' No se pudo actualizar en los últimos días: se usa el último valor conocido.'}
          </p>
        </div>
      </div>
      <form className="formulario precios" onSubmit={guardar}>
        {filas.map((f, i) => (
          <div key={`${f.anio}-${f.mes}`} className="tarjeta precio-mes">
            <strong>{MESES[f.mes - 1][0].toUpperCase() + MESES[f.mes - 1].slice(1)} {f.anio}</strong>
            <label>Por noche (USD)<input type="number" min="1" step="1" inputMode="numeric" value={f.precio_usd} onChange={(e) => cambiar(i, 'precio_usd', e.target.value)} required /></label>
            <label>Mínimo de noches<input type="number" min="1" step="1" inputMode="numeric" value={f.min_noches} onChange={(e) => cambiar(i, 'min_noches', e.target.value)} required /></label>
            <p className="aprox">Equivale a {ars(f.precio_usd * cot)} por noche</p>
          </div>
        ))}
        <div className="tarjeta precio-mes">
          <strong>Limpieza y seña</strong>
          <label>Limpieza (USD)<input type="number" min="0" step="1" inputMode="numeric" value={extras.limpieza_usd} onChange={(e) => { setGuardado(false); setExtras({ ...extras, limpieza_usd: e.target.value }) }} required /></label>
          <label>Seña (% del total)<input type="number" min="1" max="100" step="1" inputMode="numeric" value={extras.sena_pct} onChange={(e) => { setGuardado(false); setExtras({ ...extras, sena_pct: e.target.value }) }} required /></label>
        </div>
        <button className="boton grande">{guardado ? 'Precios guardados' : 'Guardar precios'}</button>
      </form>
    </>
  )
}

function VistaCalendario({ datos, pedir }) {
  const [elegida, setElegida] = useState(null)
  const [copiado, setCopiado] = useState(false)
  const ocupadas = datos.reservas.filter((r) => OCUPAN.includes(r.estado))
  const enlace = `${window.location.origin}/api/ical/terranea.ics`
  const copiar = async () => { try { await navigator.clipboard.writeText(enlace); setCopiado(true) } catch { window.prompt('Copiá este enlace:', enlace) } }
  const alta = async (e, ruta) => {
    e.preventDefault()
    const f = e.target
    if (await pedir(ruta, 'POST', campos(e))) f.reset()
  }
  return (
    <>
      <h2>Calendario</h2>
      <div className="tarjeta calendario-panel">
        <Calendario ocupadas={ocupadas} detalle={(r) => r.nombre} alElegir={(_, r) => setElegida(r)} />
        {elegida && <p className="detalle"><strong>{elegida.nombre}</strong><br />{fecha(elegida.entrada)} al {fecha(elegida.salida)}<br />{ORIGEN[elegida.origen] || elegida.origen}</p>}
      </div>

      <h3>Airbnb y Booking</h3>
      <p>Así las reservas de todos lados quedan en un solo calendario y no se pisan.</p>
      <ol className="pasos">
        <li>En Airbnb o Booking, copiá el enlace de calendario que dice "Exportar calendario" y pegalo acá abajo.</li>
        <li>En esas mismas páginas, en "Importar calendario", pegá este enlace:
          <code>{enlace}</code>
          <button className="enlace" onClick={copiar}><Copy size={18} />{copiado ? 'Copiado' : 'Copiar enlace'}</button>
        </li>
      </ol>
      <form className="tarjeta formulario" onSubmit={(e) => alta(e, '/admin/calendarios')}>
        <label>Plataforma<select name="nombre"><option>Airbnb</option><option>Booking</option></select></label>
        <label>Enlace del calendario<input name="url" type="url" placeholder="https://" required /></label>
        <button className="boton grande">Conectar</button>
      </form>
      <ul className="reservas">
        {datos.calendarios.map((c) => (
          <li key={c.id} className="tarjeta">
            <div><strong>{c.nombre}</strong><p>{c.error ? `No se pudo leer: ${c.error}` : c.ultima_sync ? `Actualizado ${c.ultima_sync}` : 'Todavía no se sincronizó'}</p></div>
            <div className="acciones-reserva"><Borrar onClick={() => window.confirm('¿Desconectar este calendario? Se sacan sus reservas de acá.') && pedir(`/admin/calendarios/${c.id}`, 'DELETE')} /></div>
          </li>
        ))}
      </ul>
      {datos.calendarios.length > 0 && <button className="boton borde" onClick={() => pedir('/admin/sincronizar', 'POST')}><RefreshCw size={18} />Actualizar ahora</button>}

      <Precios datos={datos} pedir={pedir} />

      <h3>Sunsets de la temporada</h3>
      <p>Las fechas nuevas quedan ocultas. Se muestran en la web cuando tocás "Publicar".</p>
      <form className="tarjeta formulario" onSubmit={(e) => alta(e, '/admin/sunsets')}>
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
