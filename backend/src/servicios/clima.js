// MET Norway: gratuito y con uso comercial permitido, citando la fuente
const LAT = -33.0178
const LON = -68.7336
let cache = { hasta: 0, datos: null }

export async function pronostico() {
  if (Date.now() < cache.hasta) return cache.datos
  const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LAT}&lon=${LON}`, {
    headers: { 'User-Agent': 'terranea-casa-rural/1.0 info@terraneacasarural.com' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`Clima no disponible (${r.status})`)
  const dias = {}
  for (const p of (await r.json()).properties.timeseries) {
    const dia = new Date(p.time).toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
    const d = (dias[dia] ||= { dia, min: 99, max: -99, lluvia: 0, viento: 0 })
    const x = p.data.instant.details
    d.min = Math.min(d.min, x.air_temperature)
    d.max = Math.max(d.max, x.air_temperature)
    d.viento = Math.max(d.viento, Math.round(x.wind_speed * 3.6))
    d.lluvia = Math.round((d.lluvia + (p.data.next_1_hours?.details.precipitation_amount ?? p.data.next_6_hours?.details.precipitation_amount ?? 0)) * 10) / 10
  }
  cache = { hasta: Date.now() + 3_600_000, datos: Object.values(dias).slice(0, 7) }
  return cache.datos
}
