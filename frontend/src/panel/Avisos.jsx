import { Bell, CalendarCheck, Mail } from 'lucide-react'
import { fecha } from '../api'

// Todo lo que espera atención: reservas por confirmar y consultas nuevas
export const pendientes = (datos) => {
  const reservas = (datos.reservas || []).filter((r) => r.estado === 'pendiente' && r.origen !== 'externo').map((r) => ({ tipo: 'reserva', id: r.id, titulo: 'Reserva pendiente', detalle: `${r.nombre || 'Huésped'} · ${fecha(r.entrada)} al ${fecha(r.salida)}` }))
  const consultas = (datos.mensajes || []).filter((m) => m.estado === 'nuevo').map((m) => ({ tipo: 'consulta', id: m.id, titulo: 'Consulta nueva', detalle: `${m.nombre || 'Sin nombre'}${m.texto ? ` · ${String(m.texto).slice(0, 80)}` : ''}` }))
  return [...reservas, ...consultas]
}

export function Campana({ n, onClick, className = '' }) {
  return (
    <button className={`campana ${className}`} onClick={onClick} aria-label={n ? `Avisos sin atender: ${n}` : 'Avisos'}>
      <Bell size={24} />
      {n > 0 && <b className="globo-rojo">{n > 99 ? '99+' : n}</b>}
    </button>
  )
}

export default function Avisos({ datos, ir }) {
  const lista = pendientes(datos)
  return (
    <>
      <h2 className="titulo-ajustes"><Bell size={30} />AVISOS</h2>
      {lista.length === 0 ? <p className="vacio">No hay nada pendiente. Todo está al día.</p> : (
        <>
          <p>Estos avisos esperan su atención. Desaparecen cuando se confirma la reserva o se marca la consulta como respondida.</p>
          <ul className="avisos-lista">
            {lista.map((a) => (
              <li key={`${a.tipo}${a.id}`}>
                <button className="tarjeta aviso-item" onClick={() => ir(a.tipo === 'reserva' ? 'reservas' : 'reservas')}>
                  {a.tipo === 'reserva' ? <CalendarCheck size={28} /> : <Mail size={28} />}
                  <span><strong>{a.titulo}</strong><small>{a.detalle}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
