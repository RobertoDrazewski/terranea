import { useEffect, useState } from 'react'
import { AlertTriangle, Bell, BellOff, Sparkles, CalendarCheck, DollarSign, Mail, Percent, PlaneLanding, Wallet } from 'lucide-react'
import { api, usd, ars, fecha } from '../api'
import { estadoDe } from './Reservas'
import { activarAvisos, apagarAvisos, estadoAvisos } from './avisos'

const hoyMza = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
const sumar = (f, n) => new Date(Date.parse(f) + n * 86_400_000).toISOString().slice(0, 10)

// Avisos en este celular: llegan aunque el panel esté cerrado
function Avisos({ token, setError }) {
  const [estado, setEstado] = useState(null)
  useEffect(() => { estadoAvisos().then(setEstado).catch(() => setEstado('no-disponible')) }, [])
  if (!estado) return null
  const textos = {
    'no-disponible': 'Este navegador no permite avisos. En iPhone, instale primero la app desde "Compartir > Agregar a inicio".',
    bloqueado: 'Los avisos están bloqueados. Permítalos desde los ajustes del navegador para este sitio.',
    apagado: 'Active los avisos para enterarse al instante de una reserva, un pago o una consulta.',
    activo: 'Los avisos están activos en este dispositivo.',
  }
  const cambiar = async () => {
    try { setEstado(estado === 'activo' ? await apagarAvisos(token) : await activarAvisos(token)) } catch (e) { setError(e.message) }
  }
  const probar = () => api('/admin/push/prueba', { metodo: 'POST', token }).catch(() => {})
  return (
    <section className="tarjeta bloque-ia">
      {estado === 'activo' ? <Bell size={30} /> : <BellOff size={30} />}
      <div>
        <strong>Avisos en el celular</strong>
        <p>{textos[estado]}</p>
        {(estado === 'apagado' || estado === 'activo') && (
          <div className="acciones-reserva">
            <button className="boton borde chico" onClick={cambiar}>{estado === 'activo' ? 'Desactivar avisos' : 'Activar avisos'}</button>
            {estado === 'activo' && <button className="boton borde chico" onClick={probar}>Enviar prueba</button>}
          </div>
        )}
      </div>
    </section>
  )
}

// Consejo de negocio a pedido: cada pedido usa crédito de OpenAI
function Asesor({ token }) {
  const [texto, setTexto] = useState('')
  const [cargando, setCargando] = useState(false)
  const [aviso, setAviso] = useState('')
  const pedir = async () => {
    if (!window.confirm('El asesor usa crédito de OpenAI en cada pedido. ¿Pedir consejo ahora?')) return
    setCargando(true); setAviso('')
    try { setTexto((await api('/admin/asesor', { metodo: 'POST', token })).texto) } catch (e) { setAviso(e.message) }
    setCargando(false)
  }
  return (
    <section className="tarjeta bloque-ia">
      <Sparkles size={30} />
      <div>
        <strong>Pedir consejo</strong>
        <p>El asesor mira la ocupación, los cobros, las consultas y las tarifas, y sugiere qué hacer.</p>
        <button className="boton borde chico" onClick={pedir} disabled={cargando}>{cargando ? 'Pensando…' : 'Pedir consejo'}</button>
        {aviso && <p className="error" role="alert">{aviso}</p>}
        {texto && <p className="consejo">{texto}</p>}
      </div>
    </section>
  )
}

// Pantalla de inicio: lo que hay que atender hoy y los números del mes
export default function Inicio({ datos, ir, nombre, token, setError }) {
  const hoy = hoyMza()
  const mes = hoy.slice(0, 7)
  const activas = datos.reservas.filter((r) => r.estado !== 'cancelada')
  const pendientes = activas.filter((r) => ['pendiente', 'vencida'].includes(estadoDe(r).id))
  const vencidas = activas.filter((r) => estadoDe(r).id === 'vencida')
  const llegadas = activas.filter((r) => r.entrada >= hoy && r.entrada <= sumar(hoy, 7)).sort((a, b) => a.entrada.localeCompare(b.entrada))
  const consultas = datos.mensajes.filter((m) => m.estado === 'nuevo')
  const diasMes = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate()
  let ocupadas = 0
  for (let d = 1; d <= diasMes; d++) {
    const f = `${mes}-${String(d).padStart(2, '0')}`
    if (activas.some((r) => r.entrada <= f && f < r.salida && (r.origen === 'externo' || r.estado !== 'pendiente'))) ocupadas++
  }
  const cobradoMes = datos.pagos.filter((p) => p.estado === 'aprobado' && (p.creado_en || '').slice(0, 7) === mes).reduce((s, p) => s + (p.monto_usd || 0), 0)
  const cot = Number(datos.ajustes.cotizacion)
  const ficha = (Icono, titulo, valor, detalle, destino) => (
    <li>
      <button className="ficha" onClick={() => destino && ir(destino)}>
        <Icono size={32} />
        <span><small>{titulo}</small><strong>{valor}</strong>{detalle && <em>{detalle}</em>}</span>
      </button>
    </li>
  )
  return (
    <>
      <h2>Hola{nombre ? `, ${nombre}` : ''}</h2>
      {(vencidas.length > 0 || consultas.length > 0) && (
        <div className="aviso" role="alert">
          <AlertTriangle size={28} />
          <div>
            {vencidas.length > 0 && <p><strong>{vencidas.length === 1 ? '1 reserva no pagó la seña a tiempo.' : `${vencidas.length} reservas no pagaron la seña a tiempo.`}</strong></p>}
            {consultas.length > 0 && <p><strong>{consultas.length === 1 ? '1 consulta sin responder.' : `${consultas.length} consultas sin responder.`}</strong></p>}
            <button className="enlace" onClick={() => ir('reservas')}>Ir a Reservas</button>
          </div>
        </div>
      )}
      <ul className="fichas grandes">
        {ficha(Wallet, 'Pendientes de pago', pendientes.length, pendientes.length ? 'Esperan la seña' : 'Todo al día', 'reservas')}
        {ficha(PlaneLanding, 'Llegadas en 7 días', llegadas.length, llegadas[0] ? `La próxima: ${fecha(llegadas[0].entrada)}` : 'Ninguna por ahora', 'calendario')}
        {ficha(Percent, 'Ocupación del mes', `${Math.round((ocupadas / diasMes) * 100)}%`, `${ocupadas} de ${diasMes} noches`, 'calendario')}
        {ficha(CalendarCheck, 'Cobrado este mes', usd(Math.round(cobradoMes)), ars(cobradoMes * cot), 'cobros')}
        {ficha(DollarSign, 'Dólar de hoy', ars(cot), datos.ajustes.cotizacion_modo === 'fija' ? 'Fijado por usted' : 'Automático', 'cobros')}
        {ficha(Mail, 'Consultas nuevas', consultas.length, consultas.length ? 'Sin responder' : 'Sin pendientes', 'reservas')}
      </ul>

      <div className="inicio-bloques"><Avisos token={token} setError={setError} /><Asesor token={token} /></div>

      <h3>Próximas llegadas</h3>
      {!llegadas.length && <p className="vacio">No hay llegadas en los próximos 7 días.</p>}
      <ul className="reservas">
        {llegadas.map((r) => <li key={r.id} className="tarjeta"><strong>{r.nombre || 'Sin nombre'}</strong><p>{fecha(r.entrada)} al {fecha(r.salida)}{r.huespedes ? `, ${r.huespedes} personas` : ''} · {estadoDe(r).texto}</p></li>)}
      </ul>
    </>
  )
}
