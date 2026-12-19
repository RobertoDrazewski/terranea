import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, ClipboardList, ChartColumn, Globe, House, LogOut, Megaphone, Receipt, DollarSign, Tag, UserRound, Users } from 'lucide-react'
import { api } from '../api'
import { logo } from '../fotos'
import CalendarioPanel from './CalendarioPanel'
import Tarifas from './Tarifas'
import Banners from './Banners'
import { Reservas, Cobros } from './Reservas'
import Inicio from './Inicio'
import { Perfil, Usuarios, Avatar } from './Cuenta'
import { Numeros, Gastos } from './Contabilidad'
import './panel.css'

// id, nombre, ícono, nombre corto para la barra de abajo del celular
const MENU = [['inicio', 'INICIO', House, 'INICIO'], ['reservas', 'RESERVAS', ClipboardList, 'RESERVAS'], ['calendario', 'CALENDARIO', CalendarDays, 'CALEND.'], ['cobros', 'COBROS Y DÓLAR', DollarSign, 'COBROS'], ['numeros', 'NÚMEROS', ChartColumn, 'NÚMEROS'], ['gastos', 'GASTOS', Receipt, 'GASTOS'], ['tarifas', 'TARIFAS', Tag, 'TARIFAS'], ['banners', 'BANNERS', Megaphone, 'BANNERS']]

const leer = () => { try { return sessionStorage.getItem('terranea') } catch { return null } }
const campos = (e) => Object.fromEntries(new FormData(e.target))

export default function Panel() {
  const [token, setToken] = useState(leer)
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState('inicio')
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [bienvenida, setBienvenida] = useState('')
  const [error, setError] = useState('')
  const barra = useRef(null)

  const salir = useCallback(() => { try { sessionStorage.removeItem('terranea') } catch { /* sin almacenamiento */ } setToken(null); setDatos(null) }, [])
  const cargar = useCallback(() => api('/admin/datos', { token }).then(setDatos).catch((e) => (e.estado === 401 ? salir() : setError(e.message))), [token, salir])
  useEffect(() => { if (token) cargar() }, [token, cargar])

  useEffect(() => { if (!bienvenida) return undefined; const id = setTimeout(() => setBienvenida(''), 6000); return () => clearTimeout(id) }, [bienvenida])
  useEffect(() => { barra.current?.querySelector('.activo')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [vista, datos])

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
  const Vista = { inicio: Inicio, reservas: Reservas, calendario: CalendarioPanel, cobros: Cobros, numeros: Numeros, gastos: Gastos, tarifas: Tarifas, banners: Banners, perfil: Perfil, usuarios: Usuarios }[vista]

  return (
    <div className="panel">
      <header className="panel-cabeza">
        <img src={logo} alt="Terranea" />
        <div className="cabeza-acciones">
          <div className="menu-cuenta">
            <button className="avatar-boton" onClick={() => setMenuAbierto(!menuAbierto)} aria-expanded={menuAbierto} aria-label="Mi cuenta">
              <Avatar u={datos.yo} /><span>{(datos.yo?.nombre || '').split(' ')[0]}</span>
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
      <nav ref={barra} aria-label="Herramientas">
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
