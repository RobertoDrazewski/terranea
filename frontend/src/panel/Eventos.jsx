import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ChefHat, Clock, Disc3, Globe, House, MapPin, Sunset, Trash2, TriangleAlert, Users } from 'lucide-react'
import { fecha } from '../api'

const campos = (e) => Object.fromEntries(new FormData(e.target))
const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const DJ_ESTADO = { enviado: 'DJ pedido: ya figura en la web de DJs', fecha_ocupada: 'Ese día ya hay otra fecha cargada en la web de DJs', error: 'No se pudo enviar el pedido de DJ; se reintenta solo' }
const TIPO = { chef: { nombre: 'Chef', Icono: ChefHat }, sunset: { nombre: 'Sunset', Icono: Sunset } }

// Agenda aparte de los alojamientos: cenas del chef y sunsets, con hora y cantidad de personas
export default function Eventos({ datos, pedir, token, api }) {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
  const [mes, setMes] = useState(() => new Date(`${hoy.slice(0, 7)}-01T00:00:00`))
  const [dia, setDia] = useState(hoy)
  const [tipo, setTipo] = useState('chef')
  const [publico, setPublico] = useState(true)
  const [disp, setDisp] = useState({ dias: {}, chefConectado: false })
  const mesClave = `${mes.getFullYear()}-${String(mes.getMonth() + 1).padStart(2, '0')}`
  useEffect(() => {
    let vivo = true
    api(`/admin/eventos/disponibilidad?mes=${mesClave}`, { token }).then((d) => vivo && setDisp(d)).catch(() => {})
    return () => { vivo = false }
  }, [mesClave, datos.eventos?.length, datos.reservas?.length, token, api])
  const a = mes.getFullYear(), m = mes.getMonth()
  const huecos = (new Date(a, m, 1).getDay() + 6) % 7
  const dias = new Date(a, m + 1, 0).getDate()
  const filas = Math.ceil((huecos + dias) / 7)
  const porDia = useMemo(() => {
    const t = {}
    for (const e of datos.eventos || []) (t[e.fecha] ||= []).push(e)
    return t
  }, [datos.eventos])
  const estado = disp.dias[dia]
  const motivo = dia < hoy ? 'Esa fecha ya pasó.'
    : estado?.huespedes ? 'Hay huéspedes alojados esa noche. Los huéspedes tienen prioridad: no se puede programar un evento.'
    : tipo === 'chef' && estado?.chef && estado.chef !== 'libre' ? ({ ocupado: 'El chef ya tiene otro compromiso ese día.', anticipacion: 'El chef necesita más días de aviso para esa fecha.', fuera: 'El chef todavía no abre agenda para esa fecha.' }[estado.chef] || 'El chef no está disponible ese día.')
    : ''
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
              <button key={f} className={`ev-celda${f === dia ? ' elegida' : ''}${f === hoy ? ' hoy' : ''}${disp.dias[f]?.huespedes ? ' con-huespedes' : ''}`} onClick={() => setDia(f)} aria-label={`${i + 1}, ${lista.length} eventos`}>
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
          {estado?.huespedes && <p className="ev-aviso"><House size={18} /> Hay huéspedes alojados esa noche.</p>}
          {!estado?.huespedes && estado?.chef && estado.chef !== 'libre' && <p className="ev-aviso"><ChefHat size={18} /> Chef: {estado.chef === 'ocupado' ? 'ocupado' : estado.chef === 'anticipacion' ? 'sin tiempo de aviso' : 'agenda cerrada'}.</p>}
          {!disp.chefConectado && <p className="ev-aviso suave"><TriangleAlert size={18} /> No se pudo consultar la agenda del chef ahora; se vuelve a verificar al guardar.</p>}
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
                    {e.conflicto ? <p className="ev-aviso"><TriangleAlert size={15} /> Coincide con huéspedes: quedó oculto en la web.</p> : null}
                    {e.publico ? <p><Globe size={15} /> Publicado en la web · {e.libres} de {e.cupos} lugares libres{e.precio_usd > 0 ? ` · USD ${e.precio_usd} por persona` : ''}</p> : null}
                    {(datos.inscripciones || []).filter((i) => i.evento_id === e.id).map((i) => (
                      <p key={i.id} className="ev-inscripto"><Users size={15} /> {i.nombre} · {i.personas} · {i.telefono} · {i.email}
                        <button className="enlace" onClick={() => window.confirm('¿Quitar esta reserva de lugares?') && pedir(`/admin/inscripciones/${i.id}`, 'DELETE')}>Quitar</button></p>
                    ))}
                    <p className="ev-dj">
                      <Disc3 size={15} /> {e.dj ? (DJ_ESTADO[e.dj_estado] || 'DJ pedido') : 'Sin DJ'}{' '}
                      <button className="enlace" onClick={() => pedir(`/admin/eventos/${e.id}/dj`, 'POST', { dj: !e.dj })}>{e.dj ? (e.dj_estado === 'enviado' ? 'Quitar DJ' : 'Reintentar / quitar') : 'Pedir DJ'}</button>
                    </p>
                  </div>
                  <button className="boton borde chico" onClick={() => window.confirm('¿Cancelar este evento? Se libera el día también en las webs del chef y de DJs, y se baja de la web.') && pedir(`/admin/eventos/${e.id}`, 'DELETE')}><Trash2 size={18} /> Cancelar evento</button>
                </li>
              )
            })}
          </ul>
          <form className="formulario ev-form" onSubmit={alta}>
            <label>Tipo<select name="tipo" value={tipo} onChange={(x) => setTipo(x.target.value)}><option value="chef">Chef</option><option value="sunset">Sunset</option></select></label>
            <label>Hora<input type="time" name="hora" defaultValue="20:00" required /></label>
            <label>Personas<input type="number" name="personas" min="1" max="500" inputMode="numeric" required /></label>
            <label>Nombre<input name="titulo" maxLength="120" placeholder="Cena de cumpleaños" /></label>
            <label>Hasta (opcional)<input type="time" name="hora_fin" /></label>
            <label className="ev-notas">Lugar (opcional)<input name="lugar" maxLength="160" placeholder="Tarima de la laguna" /></label>
            <label className="ev-notas">Notas<input name="notas" maxLength="500" /></label>
            <label className="ev-check"><input type="checkbox" name="publico" checked={publico} onChange={(x) => setPublico(x.target.checked)} /> Publicar en la web: aparece como banner en las promociones y la gente reserva su lugar</label>
            {publico && <label>Lugares a reservar<input type="number" name="cupos" min="1" max="500" inputMode="numeric" placeholder="Igual a personas" /></label>}
            {publico && <label>Precio por persona, USD (opcional)<input type="number" name="precio_usd" min="0" step="1" inputMode="numeric" /></label>}
            <label className="ev-check"><input type="checkbox" name="dj" /> Necesita DJ: se crea el pedido en la web de DJs con hora, lugar y personas</label>
            {motivo && <p className="ev-aviso ev-notas" role="alert"><TriangleAlert size={18} /> {motivo}</p>}
            <button className="boton" disabled={!!motivo}>Agregar el {fecha(dia)}</button>
          </form>
        </section>
      </div>
    </div>
  )
}
