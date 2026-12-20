import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, ChefHat, ClipboardList, ChartColumn, Globe, House, LogOut, Megaphone, Receipt, Settings, Eye, Menu, X, DollarSign, Tag, UserRound, Users, Store } from 'lucide-react'
import { api } from '../api'
import { logo } from '../fotos'
import { IconoClima } from '../componentes/Clima'
import CalendarioPanel from './CalendarioPanel'
import Tarifas from './Tarifas'
import Banners from './Banners'
import Eventos from './Eventos'
import Proveedores from './Proveedores'
import Ajustes from './Ajustes'
import Visitas from './Visitas'
import Avisos, { Campana, pendientes } from './Avisos'
import { Bell } from 'lucide-react'
import { marcarIcono } from './avisos'
import { Reservas, Cobros } from './Reservas'
import Inicio from './Inicio'
import { Perfil, Usuarios, Avatar } from './Cuenta'
import { Numeros, Gastos } from './Contabilidad'
import './panel.css'

// id, nombre, ícono, nombre corto para la barra de abajo del celular
const MENU = [['inicio', 'INICIO', House, 'INICIO'], ['reservas', 'RESERVAS', ClipboardList, 'RESERVAS'], ['calendario', 'CALENDARIO', CalendarDays, 'CALEND.'], ['cobros', 'COBROS Y DÓLAR', DollarSign, 'COBROS'], ['numeros', 'NÚMEROS', ChartColumn, 'NÚMEROS'], ['gastos', 'GASTOS', Receipt, 'GASTOS'], ['eventos', 'EVENTOS', ChefHat, 'EVENTOS'], ['proveedores', 'PROVEEDORES', Store, 'PROVEED.'], ['tarifas', 'TARIFAS', Tag, 'TARIFAS'], ['banners', 'BANNERS', Megaphone, 'BANNERS'], ['visitas', 'VISITAS', Eye, 'VISITAS'], ['ajustes', 'AJUSTES', Settings, 'AJUSTES']]

const ZONA = 'America/Argentina/Mendoza'
const horaMza = () => new Date().toLocaleTimeString('es-AR', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false })
const fechaMza = () => new Date().toLocaleDateString('es-AR', { timeZone: ZONA, weekday: 'short', day: 'numeric', month: 'short' })

// Hora de Mendoza y tiempo de ahora, siempre a la vista en el encabezado
function RelojClima() {
  const [hora, setHora] = useState(horaMza)
  const [fecha, setFecha] = useState(fechaMza)
  const [clima, setClima] = useState(null)
  useEffect(() => { const id = setInterval(() => { setHora(horaMza()); setFecha(fechaMza()) }, 15_000); return () => clearInterval(id) }, [])
  useEffect(() => {
    const leerClima = () => api('/clima').then((c) => setClima(c.ahora)).catch(() => {})
    leerClima()
    const id = setInterval(leerClima, 1_800_000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="reloj-clima" aria-label="Hora y clima en Mendoza">
      <span className="reloj"><time>{hora}</time><small>{fecha}</small></span>
      {clima && <span className="clima-mini"><IconoClima cond={clima.cond} noche={clima.noche} size={26} /><b>{clima.temp}°</b></span>}
    </div>
  )
}

const leer = () => { try { return sessionStorage.getItem('terranea') } catch { return null } }
const campos = (e) => Object.fromEntries(new FormData(e.target))

export default function Panel() {
  const [token, setToken] = useState(leer)
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState('inicio')
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [bienvenida, setBienvenida] = useState('')
  const [error, setError] = useState('')
  const [lateral, setLateral] = useState(false)
  const barra = useRef(null)

  const salir = useCallback(() => { try { sessionStorage.removeItem('terranea') } catch { /* sin almacenamiento */ } setToken(null); setDatos(null) }, [])
  const cargar = useCallback(() => api('/admin/datos', { token }).then(setDatos).catch((e) => (e.estado === 401 ? salir() : setError(e.message))), [token, salir])
  useEffect(() => { if (token) cargar() }, [token, cargar])

  useEffect(() => {
    if (!datos) return
    marcarIcono(datos.reservas.filter((r) => r.estado === 'pendiente' && r.origen !== 'externo').length + datos.mensajes.filter((m) => m.estado === 'nuevo').length)
  }, [datos])
  useEffect(() => { if (!token) return undefined; const id = setInterval(cargar, 120_000); return () => clearInterval(id) }, [token, cargar])
  useEffect(() => { if (!bienvenida) return undefined; const id = setTimeout(() => setBienvenida(''), 6000); return () => clearTimeout(id) }, [bienvenida])
  useEffect(() => { barra.current?.querySelector('.activo')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [vista, datos])
  useEffect(() => { if (!lateral) return undefined; const tecla = (e) => e.key === 'Escape' && setLateral(false); window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla) }, [lateral])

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

  const props = { datos, pedir, token, api, setError, ir: (v) => { setVista(v); setError(''); setLateral(false) }, nombre: (datos.yo?.nombre || '').split(' ')[0] }
  const ir = props.ir
  const sinAtender = pendientes(datos).length
  const Vista = { inicio: Inicio, reservas: Reservas, calendario: CalendarioPanel, cobros: Cobros, numeros: Numeros, gastos: Gastos, eventos: Eventos, proveedores: Proveedores, tarifas: Tarifas, banners: Banners, ajustes: Ajustes, visitas: Visitas, avisos: Avisos, perfil: Perfil, usuarios: Usuarios }[vista]

  return (
    <div className="panel">
      <header className="panel-cabeza">
        <button className="hamburguesa" onClick={() => setLateral(true)} aria-label="Abrir el menú" aria-expanded={lateral}><Menu size={28} />{sinAtender > 0 && <b className="globo-rojo">{sinAtender > 99 ? '99+' : sinAtender}</b>}</button>
        <img src={logo} alt="Terranea" />
        <RelojClima />
        <div className="cabeza-acciones">
          <Campana n={sinAtender} className="campana-cabeza" onClick={() => ir('avisos')} />
          <div className="menu-cuenta">
            <button className="avatar-boton" onClick={() => setMenuAbierto(!menuAbierto)} aria-expanded={menuAbierto} aria-label="Mi cuenta">
              <Avatar u={datos.yo} /><span className="nombre-cuenta">{(datos.yo?.nombre || '').split(' ')[0]}</span>
            </button>
            {menuAbierto && (
              <div className="menu-lista" onClick={() => setMenuAbierto(false)}>
                <button onClick={() => ir('perfil')}><UserRound size={22} />MI PERFIL</button>
                <button onClick={() => ir('usuarios')}><Users size={22} />PERSONAS CON ACCESO</button>
              </div>
            )}
          </div>
          <a className="icono-cabeza" href="/" aria-label="Volver a la web"><Globe size={24} /><span>VOLVER A LA WEB</span></a>
          <button className="icono-cabeza" onClick={salir} aria-label="Salir"><LogOut size={24} /><span>SALIR</span></button>
        </div>
      </header>
      {lateral && <div className="velo-menu" onClick={() => setLateral(false)} aria-hidden="true" />}
      <nav ref={barra} className={lateral ? 'abierto' : ''} aria-label="Herramientas">
        <div className="menu-titulo"><strong>MENÚ</strong><button onClick={() => setLateral(false)} aria-label="Cerrar el menú"><X size={26} /></button></div>
        <button className={`solo-movil ${vista === 'avisos' ? 'activo' : ''}`} onClick={() => ir('avisos')}><Bell size={24} /><span className="n-largo">AVISOS</span>{sinAtender > 0 && <b className="globo-rojo en-menu">{sinAtender > 99 ? '99+' : sinAtender}</b>}</button>
        {MENU.map(([id, n, Icono, corto]) => <button key={id} className={vista === id ? 'activo' : ''} onClick={() => ir(id)} aria-label={n}><Icono size={24} /><span className="n-largo">{n}</span><span className="n-corto">{corto}</span></button>)}
      </nav>
      <main className={`vista-${vista}`}>
        {bienvenida && <p className="bienvenida" role="status">Bienvenido, {bienvenida.split(' ')[0]}. <button className="enlace" onClick={() => setBienvenida('')}>Cerrar</button></p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Vista {...props} />
      </main>
    </div>
  )
}
