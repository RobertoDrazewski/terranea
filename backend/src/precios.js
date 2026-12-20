import { q, ajustes } from './db.js'

const DIA = 86_400_000
export const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().startsWith(f)
export const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })

// Cada noche toma el precio de su mes, así una estadía puede cruzar dos tarifas
export function cotizar(entrada, salida) {
  const a = ajustes()
  const noches = []
  for (let t = Date.parse(entrada); t < Date.parse(salida); t += DIA) {
    const f = new Date(t)
    // Un año sin cargar repite el último año cargado para ese mes: así hay tarifas para cualquier año futuro
    const tarifa = q.uno('SELECT * FROM tarifas WHERE mes = ? AND anio <= ? ORDER BY anio DESC LIMIT 1', f.getUTCMonth() + 1, f.getUTCFullYear())
    noches.push({ precio: tarifa?.precio_usd ?? Number(a.precio_base_usd), minimo: tarifa?.min_noches ?? Number(a.min_noches) })
  }
  const alojamiento = noches.reduce((s, n) => s + n.precio, 0)
  const promo = q.uno('SELECT * FROM promos WHERE activa = 1 AND descuento_pct > 0 AND desde <= ? AND hasta >= ? ORDER BY descuento_pct DESC', entrada, entrada)
  const descuento = promo ? Math.round(alojamiento * promo.descuento_pct) / 100 : 0
  const limpieza = Number(a.limpieza_usd)
  const total = alojamiento - descuento + limpieza
  const sena = Math.round(total * Number(a.sena_pct)) / 100
  return {
    noches: noches.length, alojamiento, descuento, promo: promo?.titulo || null, limpieza, total, sena,
    cotizacion: Number(a.cotizacion), senaArs: Math.round(sena * Number(a.cotizacion)),
    minimo: Math.max(1, ...noches.map((n) => n.minimo)),
  }
}

// Bloquean: reservas pagadas o cargadas, las de Booking/Airbnb aunque falte la seña (la plataforma ya las tiene tomadas)
// y las pendientes de la web mientras dure su plazo
export const OCUPA = `(estado IN ('señada','confirmada') OR (estado = 'pendiente' AND (canal IN ('booking','airbnb')
  OR COALESCE(vence_en, datetime(creada_en,'+30 minutes')) > datetime('now'))))`

export const hayCruce = (entrada, salida, excepto = 0) =>
  !!q.uno(`SELECT 1 FROM reservas WHERE ${OCUPA} AND entrada < ? AND salida > ? AND id <> ?`, salida, entrada, excepto)

export const ocupadas = () =>
  q.todos(`SELECT entrada, salida FROM reservas WHERE ${OCUPA} AND salida >= ? ORDER BY entrada`, hoy())

// Los huéspedes de la casa tienen prioridad: un evento no se programa ni se publica en un día con alguien alojado esa noche
export const estadiaEnDia = (f) =>
  q.uno(`SELECT nombre, entrada, salida FROM reservas WHERE ${OCUPA} AND entrada <= ? AND salida > ? ORDER BY entrada LIMIT 1`, f, f)
