// Escenas de la portada: una foto por momento del día, todas con el mismo encuadre.
// La mezcla entre fotos depende de la hora y se ancla al amanecer y la puesta reales de la finca.
import { tramos } from './sol'

const ZONA = 'America/Argentina/Mendoza'
export const ESCENAS = ['noche', 'madrugada', 'manana', 'dia', 'almuerzo', 'sunset']
// Encuadre horizontal en pantallas angostas (0 = izquierda, 100 = derecha): sigue a la gente y al DJ
const FOCO = { noche: 80, madrugada: 60, manana: 0, dia: 40, almuerzo: 0, sunset: 80 }

const horaDecimal = (fecha) => {
  const [h, m] = fecha.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA }).split(':').map(Number)
  return (h % 24) + m / 60
}

const lineaDelDia = (s, p) => {
  const k = [[0, 'noche'], [1.5, 'noche'], [4, 'madrugada'], [s - 1.5, 'madrugada'], [s + 2, 'manana'], [s + 3, 'manana'],
    [s + 4.5, 'dia'], [11.8, 'dia'], [12.8, 'almuerzo'], [14.5, 'almuerzo'], [15.5, 'dia'], [p - 3.5, 'dia'],
    [p - 0.6, 'sunset'], [p + 0.3, 'sunset'], [p + 3, 'noche'], [24, 'noche']]
  // Los tiempos siempre avanzan, también en invierno, cuando el día es corto
  for (let i = 1; i < k.length; i++) k[i][0] = Math.max(k[i][0], k[i - 1][0] + 0.01)
  return k
}

const suave = (t) => t * t * (3 - 2 * t)

// Opacidad de cada foto a una hora del día (0 a 24), y hacia dónde mira el encuadre en el celular
export function escenaA(hora, dia = tramos()) {
  const k = lineaDelDia(horaDecimal(dia.sale), horaDecimal(dia.pone))
  const h = Math.min(Math.max(hora, 0), 24)
  let i = 0
  while (i < k.length - 2 && h > k[i + 1][0]) i++
  const [h0, a] = k[i]
  const [h1, b] = k[i + 1]
  const t = a === b ? 0 : suave(Math.min(Math.max((h - h0) / (h1 - h0), 0), 1))
  const pesos = a === b ? { [a]: 1 } : { [a]: 1 - t, [b]: t }
  const foco = Object.entries(pesos).reduce((n, [esc, w]) => n + FOCO[esc] * w, 0)
  return { pesos, foco }
}

// Posición del astro en el arco: el sol de día y la luna de noche (0 a 1)
export function astro(hora, dia = tramos()) {
  const s = horaDecimal(dia.sale)
  const p = horaDecimal(dia.pone)
  if (hora >= s && hora <= p) return { tipo: 'sol', u: (hora - s) / (p - s) }
  const noche = 24 - (p - s)
  const desde = hora > p ? hora - p : hora + 24 - p
  return { tipo: 'luna', u: Math.min(desde / noche, 1) }
}
