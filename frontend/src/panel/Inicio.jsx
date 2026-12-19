import { AlertTriangle, CalendarCheck, DollarSign, Mail, Percent, PlaneLanding, Wallet } from 'lucide-react'
import { usd, ars, fecha } from '../api'
import { estadoDe } from './Reservas'

const hoyMza = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
const sumar = (f, n) => new Date(Date.parse(f) + n * 86_400_000).toISOString().slice(0, 10)

// Pantalla de inicio: lo que hay que atender hoy y los números del mes
export default function Inicio({ datos, ir, nombre }) {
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

      <h3>Próximas llegadas</h3>
      {!llegadas.length && <p className="vacio">No hay llegadas en los próximos 7 días.</p>}
      <ul className="reservas">
        {llegadas.map((r) => <li key={r.id} className="tarjeta"><strong>{r.nombre || 'Sin nombre'}</strong><p>{fecha(r.entrada)} al {fecha(r.salida)}{r.huespedes ? `, ${r.huespedes} personas` : ''} · {estadoDe(r).texto}</p></li>)}
      </ul>
    </>
  )
}
