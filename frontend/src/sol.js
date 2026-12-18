// Posición del sol en la finca (Russell, Maipú). Cálculo astronómico local: no usa ningún servicio externo.
const LAT = -33.0178
const LON = -68.7336
const ZONA = 'America/Argentina/Mendoza'
const rad = Math.PI / 180

const hoyEnFinca = () => new Date().toLocaleDateString('sv-SE', { timeZone: ZONA })

// Hora de salida, mediodía solar y puesta del sol para un día (AAAA-MM-DD) en la finca
export function tramos(dia = hoyEnFinca()) {
  const [a, m, d] = dia.split('-').map(Number)
  const juliano = Date.UTC(a, m - 1, d, 15) / 86400000 + 2440587.5
  const n = Math.round(juliano - 2451545 + 0.0008)
  const js = n - LON / 360
  const M = (357.5291 + 0.98560028 * js) % 360
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad)
  const L = (M + C + 180 + 102.9372) % 360
  const tr = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad)
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad))
  const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec))) / rad
  const aFecha = (j) => new Date((j - 2440587.5) * 86400000)
  return { sale: aFecha(tr - w / 360), mediodia: aFecha(tr), pone: aFecha(tr + w / 360) }
}

export const hora = (fecha, idioma = 'es') => fecha.toLocaleTimeString(idioma, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA })

// 0 = amanecer, 1 = puesta; el sol sigue hasta el crepúsculo (1.06)
export function avance(ahora = new Date(), t = tramos()) {
  const f = (ahora - t.sale) / (t.pone - t.sale)
  return Math.min(Math.max(f, 0.02), 1.06)
}

// Con el sol alto la luz es neutra; al bajar se vuelve cálida y se apaga después de la puesta
export function luz(f) {
  const altura = Math.max(Math.sin(Math.PI * Math.min(f, 1)), 0)
  return { calor: Math.min(1, Math.max(0, 1 - altura * 1.15)), brillo: f > 1 ? Math.max(0.55, 1 - (f - 1) * 7) : 1, altura }
}
