import { useEffect, useState } from 'react'
import { Bell, BellOff, CalendarSync, CircleCheck, CircleAlert, CreditCard, Download, Mail, Settings, Smartphone, Unplug, Wallet } from 'lucide-react'
import { api } from '../api'
import { Sincronizar } from './CalendarioPanel'
import PayoneerConexion from './PayoneerConexion'
import { activarAvisos, apagarAvisos, estadoAvisos, marcarIcono } from './avisos'

// Estado a la vista de cada conexión: conectada, sin probar o sin conectar
const Estado = ({ ok, texto }) => <span className={`estado ${ok ? 'ok' : 'falta'}`}>{ok ? <CircleCheck size={18} /> : <CircleAlert size={18} />}{texto}</span>

function Bloque({ icono: Icono, titulo, estado, children, abierto = false }) {
  return (
    <details className="tarjeta ajuste" open={abierto}>
      <summary><Icono size={28} /><span><strong>{titulo}</strong>{estado}</span></summary>
      <div className="ajuste-cuerpo">{children}</div>
    </details>
  )
}

const PASOS_CORREO = [
  <>Entrá a <strong>myaccount.google.com</strong> con la cuenta de Gmail que va a mandar los mails.</>,
  <>En el menú de la izquierda tocá <strong>Seguridad</strong> y activá la <strong>Verificación en dos pasos</strong> (sin esto Google no deja crear contraseñas de aplicación).</>,
  <>Volvé a Seguridad, buscá <strong>Contraseñas de aplicaciones</strong> (también sirve buscar "contraseñas de aplicaciones" en el buscador de la cuenta) y entrá.</>,
  <>Escribí un nombre, por ejemplo "Web Terranea", y tocá <strong>Crear</strong>.</>,
  <>Google muestra una clave de 16 letras. Copiala enseguida: no se vuelve a mostrar. Pegala acá abajo, con o sin espacios.</>,
  <>Tocá <strong>Guardar</strong> y después <strong>Probar correo</strong>. Te llega un mail de prueba a la dirección donde recibís los avisos.</>,
]

function Correo({ datos, pedir }) {
  const c = datos.correoConfig || {}
  const [v, setV] = useState({ usuario: c.usuario || '', destino: c.destino && c.destino !== c.usuario ? c.destino : '', clave: '' })
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const poner = (k) => (e) => { setMsg(null); setV({ ...v, [k]: e.target.value }) }
  const guardar = async (e) => {
    e.preventDefault()
    if (await pedir('/admin/correo', 'PUT', v)) { setV({ ...v, clave: '' }); setMsg({ ok: true, texto: 'Datos guardados. Ahora tocá "Probar correo".' }) }
  }
  const probar = async () => {
    setOcupado(true)
    const r = await pedir('/admin/correo/probar', 'POST')
    setOcupado(false)
    if (r) setMsg({ ok: r.ok, texto: r.mensaje })
  }
  const desconectar = async () => {
    if (!window.confirm('¿Desconectar el correo? La web deja de mandar confirmaciones y avisos por mail.')) return
    if (await pedir('/admin/correo', 'DELETE')) { setV({ usuario: '', destino: '', clave: '' }); setMsg(null) }
  }
  return (
    <>
      <p>Desde esta cuenta salen las confirmaciones de reserva, los pagos y los avisos a la finca.</p>
      <details className="instructivo">
        <summary>Cómo obtener la contraseña de aplicación</summary>
        <ol className="pasos">{PASOS.map((p, i) => <li key={i}>{p}</li>)}</ol>
        <p className="aviso">No uses la contraseña de siempre de Gmail: Google la rechaza. Si cambiás la contraseña de la cuenta, hay que crear otra clave de aplicación.</p>
      </details>
      <form className="formulario" onSubmit={guardar}>
        <label>Correo de Gmail<input type="email" required autoComplete="off" value={v.usuario} onChange={poner('usuario')} placeholder="finca@gmail.com" /></label>
        <label>Contraseña de aplicación<input type="password" autoComplete="new-password" value={v.clave} onChange={poner('clave')} placeholder={c.conClave ? 'Guardada. Escribí otra solo si querés cambiarla' : '16 letras que da Google'} /></label>
        <label>Correo donde recibir los avisos (opcional)<input type="email" autoComplete="off" value={v.destino} onChange={poner('destino')} placeholder="Si lo dejás vacío, el mismo de arriba" /></label>
        <div className="acciones-reserva">
          <button className="boton grande">Guardar</button>
          <button type="button" className="boton borde" onClick={probar} disabled={ocupado || !c.conClave}>{ocupado ? 'Probando…' : 'Probar correo'}</button>
          {(c.conClave || c.usuario) && c.origen !== 'servidor' && <button type="button" className="enlace" onClick={desconectar}><Unplug size={18} />Desconectar</button>}
        </div>
        {c.origen === 'servidor' && <p className="aviso">Hoy el correo funciona con la configuración del servidor. Si guardás datos acá, pasa a usarse esta cuenta.</p>}
        {msg && <p className={msg.ok ? 'aviso' : 'error'} role="status">{msg.texto}</p>}
      </form>
    </>
  )
}
const PASOS = PASOS_CORREO

const PASOS_MP = [
  <>Ingresá a <strong>mercadopago.com.ar/developers</strong> con la cuenta de Mercado Pago de la finca (la que recibe los cobros) y tocá <strong>Tus integraciones</strong>.</>,
  <>Tocá <strong>Crear aplicación</strong>. Poné un nombre, por ejemplo "Web Terranea", y elegí <strong>Pagos online</strong> y <strong>Checkout Pro</strong>. Aceptá los términos y creala.</>,
  <>Entrá a la aplicación y andá a <strong>Credenciales de producción</strong> (menú de la izquierda). Si Mercado Pago pide activar las credenciales, completá los datos del negocio que te pide.</>,
  <>Copiá el <strong>Access Token</strong>. Empieza con <strong>APP_USR-</strong> y es largo. No copies la "Public Key".</>,
  <>Pegalo acá abajo, tocá <strong>Guardar</strong> y después <strong>Probar conexión</strong>. Si sale bien, muestra la cuenta que va a recibir los cobros.</>,
]

function MercadoPago({ datos, pedir }) {
  const m = datos.mercadopago || {}
  const [token, setToken] = useState('')
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const guardar = async (e) => {
    e.preventDefault()
    if (await pedir('/admin/mercadopago', 'PUT', { token })) { setToken(''); setMsg({ ok: true, texto: 'Access Token guardado. Ahora tocá "Probar conexión".' }) }
  }
  const probar = async () => {
    setOcupado(true)
    const r = await pedir('/admin/mercadopago/probar', 'POST')
    setOcupado(false)
    if (r) setMsg({ ok: r.ok, texto: r.mensaje })
  }
  const desconectar = async () => {
    if (!window.confirm('¿Desconectar Mercado Pago? La web deja de ofrecer ese medio de pago.')) return
    if (await pedir('/admin/mercadopago', 'DELETE')) setMsg(null)
  }
  return (
    <>
      <p>Con esta conexión el huésped paga la seña con tarjeta o dinero en cuenta, y la reserva se confirma sola cuando Mercado Pago aprueba el pago.</p>
      <details className="instructivo">
        <summary>Cómo obtener el Access Token</summary>
        <ol className="pasos">{PASOS_MP.map((p, i) => <li key={i}>{p}</li>)}</ol>
        <p className="aviso">El Access Token da acceso a los cobros: no lo mandes por mail ni por chat. Pegalo solo acá.</p>
      </details>
      <form className="formulario" onSubmit={guardar}>
        <label>Access Token<input type="password" required autoComplete="new-password" spellCheck="false" value={token} onChange={(e) => { setMsg(null); setToken(e.target.value) }} placeholder={m.conToken ? 'Guardado. Pegá otro solo si querés cambiarlo' : 'APP_USR-…'} /></label>
        <div className="acciones-reserva">
          <button className="boton grande">Guardar</button>
          <button type="button" className="boton borde" onClick={probar} disabled={ocupado || !m.conToken}>{ocupado ? 'Probando…' : 'Probar conexión'}</button>
          {m.origen === 'panel' && <button type="button" className="enlace" onClick={desconectar}><Unplug size={18} />Desconectar</button>}
        </div>
        {m.origen === 'servidor' && <p className="aviso">Hoy Mercado Pago funciona con la configuración del servidor. Si guardás un token acá, pasa a usarse este.</p>}
        {msg && <p className={msg.ok ? 'aviso' : 'error'} role="status">{msg.texto}</p>}
      </form>
    </>
  )
}

function Avisos({ token, setError, pendientes }) {
  const [estado, setEstado] = useState(null)
  const [msg, setMsg] = useState(null)
  useEffect(() => { estadoAvisos().then(setEstado).catch(() => setEstado('no-disponible')) }, [])
  const cambiar = async () => {
    setMsg(null)
    try { setEstado(estado === 'activo' ? await apagarAvisos(token) : await activarAvisos(token)) } catch (e) { setError(e.message) }
  }
  const probar = async () => {
    setMsg(null)
    try {
      const { enviados } = await api('/admin/push/prueba', { metodo: 'POST', token })
      setMsg(enviados ? { ok: true, texto: 'Aviso enviado. Tendría que aparecer como banner en este dispositivo en unos segundos.' } : { ok: false, texto: 'No hay ningún dispositivo con avisos activos.' })
    } catch (e) { setMsg({ ok: false, texto: e.message }) }
  }
  const globo = () => {
    if (!('setAppBadge' in navigator)) return setMsg({ ok: false, texto: 'Este dispositivo no muestra número sobre el ícono. En Android funciona con la app instalada.' })
    marcarIcono(pendientes || 1)
    setMsg({ ok: true, texto: `Se marcó el ícono de la app con ${pendientes || 1}. Se actualiza solo con las reservas y consultas pendientes.` })
  }
  const textos = {
    'no-disponible': 'Este navegador no permite avisos. En iPhone, instale primero la app desde "Compartir > Agregar a inicio".',
    bloqueado: 'Los avisos están bloqueados. Permítalos desde los ajustes del navegador para este sitio.',
    apagado: 'Desactivados en este dispositivo.',
    activo: 'Activos en este dispositivo.',
  }
  if (!estado) return <p>Verificando…</p>
  return (
    <>
      <p>{textos[estado]} Cuando hay una reserva, un pago o una consulta, llega un banner al celular aunque el panel esté cerrado, y el ícono de la app muestra cuántas cosas esperan atención.</p>
      <div className="acciones-reserva">
        {(estado === 'apagado' || estado === 'activo') && <button className="boton grande" onClick={cambiar}>{estado === 'activo' ? 'Desactivar avisos' : 'Activar avisos'}</button>}
        {estado === 'activo' && <button className="boton borde" onClick={probar}>Probar banner</button>}
        {estado === 'activo' && <button className="boton borde" onClick={globo}>Probar número en el ícono</button>}
      </div>
      {msg && <p className={msg.ok ? 'aviso' : 'error'} role="status">{msg.texto}</p>}
    </>
  )
}

function Instalar() {
  const [evento, setEvento] = useState(window.__instalar || null)
  const [instalada, setInstalada] = useState(window.matchMedia?.('(display-mode: standalone)').matches)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    const antes = (e) => { e.preventDefault(); window.__instalar = e; setEvento(e) }
    const listo = () => { setInstalada(true); setEvento(null) }
    window.addEventListener('beforeinstallprompt', antes)
    window.addEventListener('appinstalled', listo)
    return () => { window.removeEventListener('beforeinstallprompt', antes); window.removeEventListener('appinstalled', listo) }
  }, [])
  const instalar = async () => {
    if (!evento) return setMsg('Desde Chrome en Android: tocá el menú de los tres puntos y elegí "Instalar app" o "Agregar a la pantalla principal". En iPhone: Compartir, y después "Agregar a inicio".')
    evento.prompt()
    const r = await evento.userChoice
    window.__instalar = null; setEvento(null)
    setMsg(r.outcome === 'accepted' ? 'Listo: la app quedó en la pantalla de inicio.' : '')
  }
  if (instalada) return <p><Estado ok texto="La app ya está instalada en este dispositivo" /></p>
  return (
    <>
      <p>Instalada, el panel se abre como una app más, a pantalla completa, y puede mostrar avisos y el número sobre el ícono.</p>
      <button className="boton grande" onClick={instalar}><Download size={20} />Instalar app en este dispositivo</button>
      {msg && <p className="aviso" role="status">{msg}</p>}
    </>
  )
}

export default function Ajustes({ datos, pedir, token, setError }) {
  const cal = datos.calendarios || []
  const calOk = cal.length > 0 && cal.every((c) => c.ultima_sync && !c.error)
  const p = datos.payoneer || {}
  const c = datos.correoConfig || {}
  const m = datos.mercadopago || {}
  const pend = (datos.reservas || []).filter((r) => r.estado === 'pendiente' && r.origen !== 'externo').length + (datos.mensajes || []).filter((m) => m.estado === 'nuevo').length
  return (
    <>
      <h2 className="titulo-ajustes"><Settings size={30} />AJUSTES</h2>
      <p>Las conexiones de la web. Cada una tiene su botón de prueba para confirmar que funciona.</p>
      <Bloque icono={CalendarSync} titulo="Calendarios de Airbnb y Booking" estado={cal.length ? <Estado ok={calOk} texto={calOk ? 'Conectados y leídos' : cal.some((x) => x.error) ? 'Hay un error de lectura' : 'Conectados, falta probar'} /> : <Estado ok={false} texto="Sin conectar" />}>
        <Sincronizar datos={datos} pedir={pedir} api={api} token={token} />
      </Bloque>
      <Bloque icono={CreditCard} titulo="Payoneer" estado={<Estado ok={!!p.activo} texto={p.activo ? `Conectado (${p.modo === 'real' ? 'cobros reales' : 'prueba'})` : p.completo ? 'Guardado, falta probar' : 'Sin conectar'} />}>
        <PayoneerConexion datos={datos} pedir={pedir} />
      </Bloque>
      <Bloque icono={Wallet} titulo="Mercado Pago" estado={<Estado ok={m.conToken && m.probado} texto={m.conToken ? (m.probado ? `Conectado${m.cuenta ? `: ${m.cuenta}` : ''}` : 'Guardado, falta probar') : 'Sin conectar'} />}>
        <MercadoPago datos={datos} pedir={pedir} />
      </Bloque>
      <Bloque icono={Mail} titulo="Correo de la finca" estado={<Estado ok={!!c.activo && (c.probado || c.origen === 'servidor')} texto={c.activo ? (c.probado || c.origen === 'servidor' ? `Conectado: ${c.usuario}` : 'Guardado, falta probar') : 'Sin conectar'} />}>
        <Correo datos={datos} pedir={pedir} />
      </Bloque>
      <Bloque icono={Bell} titulo="Avisos, banners y número en el ícono" estado={null}>
        <Avisos token={token} setError={setError} pendientes={pend} />
      </Bloque>
      <Bloque icono={Smartphone} titulo="App en el celular" estado={null}>
        <Instalar />
      </Bloque>
    </>
  )
}
