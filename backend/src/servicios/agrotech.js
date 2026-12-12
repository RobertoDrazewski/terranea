// Lectura de los nodos reales que siguen reportando a AgroTech. Solo consulta.
const BASE = process.env.AGROTECH_API || 'https://api.agrotech-pumacode.com.ar'

const leer = async (ruta) => {
  const r = await fetch(`${BASE}/api/v1/telemetria${ruta}`, { signal: AbortSignal.timeout(10_000) })
  if (!r.ok) throw new Error(`AgroTech respondió ${r.status}`)
  return r.json()
}

export async function nodos() {
  const cuarteles = (await leer('/cuarteles')).filter((c) => c?.is_hardware)
  return Promise.all(cuarteles.map(async (c) => {
    const historial = await leer(`/${encodeURIComponent(c.vinedo_id)}?limit=2`).catch(() => [])
    return {
      id: c.vinedo_id, nombre: c.nombre, lat: c.lat, lon: c.lon,
      geocerca: (c.geocerca || []).map((p) => [p.lat, p.lon]),
      lectura: historial.at(-1) || null,
    }
  }))
}
