import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export default function Calendario({ ocupadas, seleccion = {}, alElegir, idioma = 'es', detalle, textos = ['Mes anterior', 'Mes siguiente'] }) {
  const inicio = new Date()
  const [mes, setMes] = useState(new Date(inicio.getFullYear(), inicio.getMonth(), 1))
  useEffect(() => {
    if (seleccion.entrada) setMes(new Date(`${seleccion.entrada.slice(0, 7)}-01T00:00:00`))
  }, [seleccion.entrada])
  const a = mes.getFullYear()
  const m = mes.getMonth()
  const hoy = inicio.toLocaleDateString('sv-SE')
  const huecos = (new Date(a, m, 1).getDay() + 6) % 7
  const dias = new Date(a, m + 1, 0).getDate()
  const mover = (n) => setMes(new Date(a, m + n, 1))

  return (
    <div className="calendario">
      <div className="calendario-mes">
        <button type="button" onClick={() => mover(-1)} aria-label={textos[0]}><ChevronLeft /></button>
        <strong>{mes.toLocaleDateString(idioma, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => mover(1)} aria-label={textos[1]}><ChevronRight /></button>
      </div>
      <div className="calendario-dias">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="semana">{new Date(2024, 0, i + 1).toLocaleDateString(idioma, { weekday: 'narrow' })}</span>)}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
        {Array.from({ length: dias }, (_, i) => {
          const f = iso(a, m, i + 1)
          const reserva = ocupadas.find((r) => r.entrada <= f && f < r.salida)
          const elegido = f === seleccion.entrada || f === seleccion.salida || (f > seleccion.entrada && f < seleccion.salida)
          // Un día ocupado igual puede ser salida de una estadía anterior
          const bloqueado = !detalle && (f < hoy || (reserva && !(seleccion.entrada && !seleccion.salida && f > seleccion.entrada)))
          return (
            <button type="button" key={f} disabled={bloqueado} title={reserva && detalle ? detalle(reserva) : undefined}
              className={`${reserva ? 'ocupado' : ''} ${reserva && detalle ? `c-${reserva.canal || 'manual'}${reserva.estado === 'pendiente' ? ' pend' : ''}` : ''} ${elegido ? 'elegido' : ''}`} onClick={() => alElegir?.(f, reserva)}>
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
