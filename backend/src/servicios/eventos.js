// Eventos de la finca (cenas del chef y sunsets): disponibilidad, conflictos con huéspedes y lugares reservados por la gente.
import { q } from '../db.js'
import { estadiaEnDia, hoy } from '../precios.js'
import { disponibilidadChef } from './aliados.js'
import { avisar } from './correo.js'
import { notificar } from './push.js'

const sumar = (f, n) => new Date(Date.parse(f) + n * 86_400_000).toISOString().slice(0, 10)
const MOTIVO_CHEF = {
  ocupado: 'El chef ya tiene otro compromiso ese día.',
  anticipacion: 'El chef necesita más días de aviso para esa fecha.',
  fuera: 'El chef todavía no abre agenda para esa fecha.',
}

// null si se puede; si no, el motivo en palabras para quien programa
export async function motivoNoDisponible(fecha, tipo) {
  const e = estadiaEnDia(fecha)
  if (e) return `Hay huéspedes alojados esa noche (${e.nombre || 'reserva'}, del ${e.entrada} al ${e.salida}). Los huéspedes tienen prioridad.`
  if (tipo === 'chef') {
    const d = await disponibilidadChef(fecha, fecha)
    const estado = d?.days?.[fecha]
    if (d?.days && estado !== 'libre') return MOTIVO_CHEF[estado] || 'El chef no está disponible ese día.'
  }
  return null
}

// Día por día de un mes: si hay huéspedes y qué dice el chef (para marcar el calendario del panel)
export async function disponibilidadMes(mes) {
  const desde = `${mes}-01`
  const hasta = sumar(new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 1)).toISOString().slice(0, 10), -1)
  const chef = await disponibilidadChef(desde, hasta)
  const dias = {}
  for (let f = desde; f <= hasta; f = sumar(f, 1)) dias[f] = { huespedes: !!estadiaEnDia(f), chef: chef?.days?.[f] || null }
  return { dias, chefConectado: !!chef?.days }
}

export const lugaresLibres = (e) => Math.max(0, (e.cupos || e.personas || 0) - (q.uno('SELECT COALESCE(SUM(personas), 0) n FROM inscripciones WHERE evento_id = ?', e.id).n))

// Eventos que se ven en la web: futuros, publicados y sin huéspedes ese día
export function eventosPublicos() {
  return q.todos("SELECT id, fecha, hora, hora_fin, tipo, titulo, notas, lugar, cupos, personas, precio_usd FROM eventos WHERE publico = 1 AND conflicto = 0 AND fecha >= ? ORDER BY fecha, hora", hoy())
    .filter((e) => !estadiaEnDia(e.fecha))
    .map((e) => ({ id: e.id, fecha: e.fecha, hora: e.hora, hora_fin: e.hora_fin, tipo: e.tipo, titulo: e.titulo, notas: e.notas, lugar: e.lugar, precio_usd: e.precio_usd, libres: lugaresLibres(e) }))
}

// Si después de armar un evento entra una reserva ese día, gana la reserva: el evento se oculta y se avisa
export function resolverConflictos() {
  for (const e of q.todos("SELECT * FROM eventos WHERE conflicto = 0 AND fecha >= ?", hoy())) {
    const est = estadiaEnDia(e.fecha)
    if (!est) continue
    q.correr('UPDATE eventos SET conflicto = 1, publico = 0 WHERE id = ?', e.id)
    const cuerpo = `El evento del ${e.fecha} (${e.titulo || e.tipo}) coincide con huéspedes alojados (${est.nombre || 'reserva'}, ${est.entrada} al ${est.salida}). Se ocultó de la web: revisalo en Eventos.`
    avisar('Evento en conflicto con huéspedes', cuerpo)
    notificar({ titulo: 'Evento en conflicto', cuerpo, url: '/panel' }).catch(() => {})
  }
}
