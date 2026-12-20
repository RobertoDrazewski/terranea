import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ChefHat, Clock, Disc3, MapPin, Sunset, Trash2, Users } from 'lucide-react'
import { fecha } from '../api'

const campos = (e) => Object.fromEntries(new FormData(e.target))
const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const DJ_ESTADO = { enviado: 'DJ pedido: ya figura en la web de DJs', fecha_ocupada: 'Ese día ya hay otra fecha cargada en la web de DJs', error: 'No se pudo enviar el pedido de DJ; se reintenta solo' }
const TIPO = { chef: { nombre: 'Chef', Icono: ChefHat }, sunset: { nombre: 'Sunset', Icono: Sunset } }

// Agenda aparte de los alojamientos: cenas del chef y sunsets, con hora y cantidad de personas
export default function Eventos({ datos, pedir }) {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
  const [mes, setMes] = useState(() => new Date(`${hoy.slice(0, 7)}-01T00:00:00`))
  const [dia, setDia] = useState(hoy)
  const a = mes.getFullYear(), m = mes.getMonth()
  const huecos = (new Date(a, m, 1).getDay() + 6) % 7
  const dias = new Date(a, m + 1, 0).getDate()
  const filas = Math.ceil((huecos + dias) / 7)
  const porDia = useMemo(() => {
    const t = {}
    for (const e of datos.eventos || []) (t[e.fecha] ||= []).push(e)
    return t
  }, [datos.eventos])
  const delDia = (porDia[dia] || []).slice().sort((x, y) => x.hora.localeCompare(y.hora))
  const titulo = mes.toLocaleDateString('es-AR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase()) + ' ' + a
  const mover = (n) => setMes(new Date(a, m + n, 1))
  const alta = async (e) => {
    e.preventDefault()
    const f = e.target
    if (await pedir('/admin/eventos', 'POST', { ...campos(e), fecha: dia })) f.reset()
  }
  const proximos = (datos.eventos || []).filter((e) => e.fecha >= hoy)
  const personasMes = (datos.eventos || []).filter((e) => e.fecha.startsWith(iso(a, m, 1).slice(0, 7))).reduce((s, e) => s + e.personas, 0)

  return (
    <div className="pantalla eventos-pantalla">
      <div className="pantalla-cabeza">
        <h2>EVENTOS</h2>
        <div className="cal-nav">
          <button className="redondo" onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft /></button>
          <strong>{titulo}</strong>
          <button className="redondo" onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight /></button>
          <button className="boton borde chico" onClick={() => { setMes(new Date(`${hoy.slice(0, 7)}-01T00:00:00`)); setDia(hoy) }}>Hoy</button>
        </div>
        <p className="eventos-resumen">{personasMes} personas este mes · {proximos.length} eventos por venir</p>
      </div>
      <div className="eventos-cuerpo">
        <div className="eventos-cal" style={{ '--filas': filas }}>
          {DIAS.map((d, i) => <span key={i} className="cal-dia-nombre">{d}</span>)}
          {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
          {Array.from({ length: dias }, (_, i) => {
            const f = iso(a, m, i + 1), lista = porDia[f] || []
            return (
              <button key={f} className={`ev-celda${f === dia ? ' elegida' : ''}${f === hoy ? ' hoy' : ''}`} onClick={() => setDia(f)} aria-label={`${i + 1}, ${lista.length} eventos`}>
                <b>{i + 1}</b>
                {lista.length > 0 && (
                  <span className="ev-marcas">
                    {lista.some((e) => e.tipo === 'chef') && <ChefHat size={16} />}
                    {lista.some((e) => e.tipo === 'sunset') && <Sunset size={16} />}
                    <small>{lista.reduce((s, e) => s + e.personas, 0)}</small>
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <section className="eventos-dia">
          <h3>{fecha(dia)}</h3>
          {!delDia.length && <p className="vacio">No hay eventos este día.</p>}
          <ul className="reservas">
            {delDia.map((e) => {
              const { Icono, nombre } = TIPO[e.tipo]
              return (
                <li key={e.id} className="tarjeta ev-item">
                  <Icono size={30} />
                  <div>
                    <strong>{e.titulo || nombre}</strong>
                    <p><Clock size={15} /> {e.hora} · <Users size={15} /> {e.personas} {e.personas === 1 ? 'persona' : 'personas'}</p>
                    {e.lugar && <p><MapPin size={15} /> {e.lugar}</p>}
                    {e.notas && <p>{e.notas}</p>}
                    <p className="ev-dj">
                      <Disc3 size={15} /> {e.dj ? (DJ_ESTADO[e.dj_estado] || 'DJ pedido') : 'Sin DJ'}{' '}
                      <button className="enlace" onClick={() => pedir(`/admin/eventos/${e.id}/dj`, 'POST', { dj: !e.dj })}>{e.dj ? (e.dj_estado === 'enviado' ? 'Quitar DJ' : 'Reintentar / quitar') : 'Pedir DJ'}</button>
                    </p>
                  </div>
                  <button className="enlace" aria-label="Borrar evento" onClick={() => window.confirm('¿Borrar este evento?') && pedir(`/admin/eventos/${e.id}`, 'DELETE')}><Trash2 size={22} /></button>
                </li>
              )
            })}
          </ul>
          <form className="formulario ev-form" onSubmit={alta}>
            <label>Tipo<select name="tipo" defaultValue="chef"><option value="chef">Chef</option><option value="sunset">Sunset</option></select></label>
            <label>Hora<input type="time" name="hora" defaultValue="20:00" required /></label>
            <label>Personas<input type="number" name="personas" min="1" max="500" inputMode="numeric" required /></label>
            <label>Nombre<input name="titulo" maxLength="120" placeholder="Cena de cumpleaños" /></label>
            <label>Hasta (opcional)<input type="time" name="hora_fin" /></label>
            <label className="ev-notas">Lugar (opcional)<input name="lugar" maxLength="160" placeholder="Tarima de la laguna" /></label>
            <label className="ev-notas">Notas<input name="notas" maxLength="500" /></label>
            <label className="ev-check"><input type="checkbox" name="dj" /> Necesita DJ: se crea el pedido en la web de DJs con hora, lugar y personas</label>
            <button className="boton">Agregar el {fecha(dia)}</button>
          </form>
        </section>
      </div>
    </div>
  )
}
