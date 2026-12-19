import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, ClipboardList, Copy, Eye, EyeOff, ChartColumn, House, LogOut, Receipt, DollarSign, RefreshCw, Trash2, UserRound, Users } from 'lucide-react'
import { api, usd, ars, fecha } from '../api'
import { logo } from '../fotos'
import Calendario from '../componentes/Calendario'
import { Reservas, Cobros, CANALES, estadoDe } from './Reservas'
import Inicio from './Inicio'
import { Perfil, Usuarios, Avatar } from './Cuenta'
import { Numeros, Gastos } from './Contabilidad'
import './panel.css'

const MENU = [['inicio', 'Inicio', House], ['reservas', 'Reservas', ClipboardList], ['calendario', 'Calendario', CalendarDays], ['cobros', 'Cobros y dólar', DollarSign], ['numeros', 'Números', ChartColumn], ['gastos', 'Gastos', Receipt]]

const leer = () => { try { return sessionStorage.getItem('terranea') } catch { return null } }
const campos = (e) => Object.fromEntries(new FormData(e.target))
const pdf = () => import('../pdf')
const wa = (tel, texto) => `https://wa.me/${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`

export default function Panel() {
  const [token, setToken] = useState(leer)
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState('inicio')
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [bienvenida, setBienvenida] = useState('')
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
        setBienvenida(r.nombre || '')
        setToken(r.token)
      } catch (err) { setError(err.message || 'No se pudo conectar.') }
    }
    return (
      <form className="ingreso" onSubmit={ingresar}>
        <img src={logo} alt="Terranea" />
        <h1>Bienvenido</h1>
        <p>Ingrese para administrar Terranea Casa Rural.</p>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Contraseña<input name="clave" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton">Ingresar</button>
      </form>
    )
  }
  if (!datos) return <p className="ingreso">{error || 'Cargando…'}</p>

  const props = { datos, pedir, token, api, setError, ir: (v) => { setVista(v); setError('') }, nombre: (datos.yo?.nombre || '').split(' ')[0] }
  const ir = props.ir
  const Vista = { inicio: Inicio, reservas: Reservas, calendario: VistaCalendario, cobros: Cobros, numeros: Numeros, gastos: Gastos, perfil: Perfil, usuarios: Usuarios }[vista]

  return (
    <div className="panel">
      <header className="panel-cabeza">
        <img src={logo} alt="Terranea" />
        <div className="menu-cuenta">
          <button className="avatar-boton" onClick={() => setMenuAbierto(!menuAbierto)} aria-expanded={menuAbierto} aria-label="Mi cuenta">
            <Avatar u={datos.yo} /><span>{(datos.yo?.nombre || '').split(' ')[0]}</span>
          </button>
          {menuAbierto && (
            <div className="menu-lista" onClick={() => setMenuAbierto(false)}>
              <button onClick={() => ir('perfil')}><UserRound size={22} />Mi perfil</button>
              <button onClick={() => ir('usuarios')}><Users size={22} />Personas con acceso</button>
              <a href="/">Volver a la web</a>
              <button onClick={salir}><LogOut size={22} />Salir</button>
            </div>
          )}
        </div>
      </header>
      <nav>
        {MENU.map(([id, n, Icono]) => <button key={id} className={vista === id ? 'activo' : ''} onClick={() => ir(id)}><Icono size={24} />{n}</button>)}
        <a className="volver" href="/">Volver a la web</a>
        <button onClick={salir}><LogOut size={22} />Salir</button>
      </nav>
      <main>
        {bienvenida && <p className="bienvenida" role="status">Bienvenido, {bienvenida.split(' ')[0]}. <button className="enlace" onClick={() => setBienvenida('')}>Cerrar</button></p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Vista {...props} />
      </main>
    </div>
  )
}

const Borrar = ({ onClick }) => <button className="enlace" onClick={onClick}><Trash2 size={18} />Borrar</button>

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
  const ocupadas = datos.reservas.filter((r) => r.estado !== 'cancelada')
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
        <p className="leyenda-canales">{['web', 'booking', 'airbnb', 'manual'].map((c) => <span key={c}><i className={`c-${c}`} />{CANALES[c]}</span>)}<span><i className="c-pendiente" />Pendiente de pago</span></p>
        {elegida && <p className="detalle"><strong>{elegida.nombre}</strong><br />{fecha(elegida.entrada)} al {fecha(elegida.salida)}<br />{CANALES[elegida.canal] || 'Cargada a mano'} · {estadoDe(elegida).texto}</p>}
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
