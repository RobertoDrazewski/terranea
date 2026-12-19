// MET Norway: gratuito y con uso comercial permitido, citando la fuente
const LAT = -33.0178
const LON = -68.7336
const ZONA = 'America/Argentina/Mendoza'
let cache = { hasta: 0, datos: null }

// Del código de símbolo de MET a una condición simple
function condicion(simbolo = '') {
  const s = simbolo.replace(/_(day|night|polartwilight)$/, '')
  if (/thunder/.test(s)) return 'tormenta'
  if (/snow|sleet/.test(s)) return 'nieve'
  if (/rain|drizzle/.test(s)) return 'lluvia'
  if (/fog/.test(s)) return 'niebla'
  if (s === 'partlycloudy') return 'parcial'
  if (/cloudy/.test(s)) return 'nublado'
  return 'sol'
}
const horaLocal = (t) => Number(new Date(t).toLocaleString('en-GB', { timeZone: ZONA, hour: '2-digit', hour12: false })) % 24

async function consultar() {
  if (Date.now() < cache.hasta) return cache.datos
  const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LAT}&lon=${LON}`, {
    headers: { 'User-Agent': 'terranea-casa-rural/1.0 info@terraneacasarural.com' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`Clima no disponible (${r.status})`)
  const serie = (await r.json()).properties.timeseries
  const dias = {}
  for (const p of serie) {
    const dia = new Date(p.time).toLocaleDateString('sv-SE', { timeZone: ZONA })
    const d = (dias[dia] ||= { dia, min: 99, max: -99, lluvia: 0, viento: 0, simbolo: null, distancia: 99 })
    const x = p.data.instant.details
    d.min = Math.min(d.min, x.air_temperature)
    d.max = Math.max(d.max, x.air_temperature)
    d.viento = Math.max(d.viento, Math.round(x.wind_speed * 3.6))
    d.lluvia = Math.round((d.lluvia + (p.data.next_1_hours?.details.precipitation_amount ?? p.data.next_6_hours?.details.precipitation_amount ?? 0)) * 10) / 10
    // El símbolo del día es el más cercano a las 14 h
    const simbolo = p.data.next_6_hours?.summary.symbol_code || p.data.next_1_hours?.summary.symbol_code
    const dist = Math.abs(horaLocal(p.time) - 14)
    if (simbolo && dist < d.distancia) { d.simbolo = simbolo; d.distancia = dist }
  }
  // Lo más cercano a este momento; si la hora que llueve en el modelo es poca, no se afirma lluvia
  const ahoraMs = Date.now()
  const primero = serie.reduce((a, b) => (Math.abs(Date.parse(b.time) - ahoraMs) < Math.abs(Date.parse(a.time) - ahoraMs) ? b : a), serie[0])
  const x = primero.data.instant.details
  const simboloAhora = primero.data.next_1_hours?.summary.symbol_code || primero.data.next_6_hours?.summary.symbol_code
  const mmAhora = primero.data.next_1_hours?.details.precipitation_amount ?? 0
  const nubes = x.cloud_area_fraction ?? 50
  const h = horaLocal(primero.time)
  let condAhora = condicion(simboloAhora)
  if (condAhora === 'tormenta' || condAhora === 'nieve' || condAhora === 'lluvia') {
    if (mmAhora < 0.5) condAhora = nubes < 15 ? 'sol' : nubes < 50 ? 'parcial' : 'nublado'
  } else if (condAhora !== 'niebla') {
    condAhora = nubes < 15 ? 'sol' : nubes < 50 ? 'parcial' : 'nublado'
  }
  const lista = Object.values(dias).slice(0, 7).map(({ dia, min, max, lluvia, viento, simbolo }) => {
    let cond = condicion(simbolo)
    if (lluvia >= 2 && cond !== 'tormenta' && cond !== 'nieve') cond = 'lluvia'
    // Con muy poca agua prevista el día es nublado, no lluvioso
    else if ((cond === 'lluvia' || cond === 'tormenta') && lluvia < 1.5) cond = 'nublado'
    return { dia, min, max, lluvia, viento, cond }
  })
  const datos = {
    ahora: { temp: Math.round(x.air_temperature), viento: Math.round(x.wind_speed * 3.6), cond: condAhora, noche: /_night$/.test(simboloAhora || '') || h >= 21 || h < 6 },
    dias: lista,
  }
  cache = { hasta: Date.now() + 900_000, datos }
  return datos
}

export const pronostico = async () => (await consultar()).dias
export const clima = consultar
