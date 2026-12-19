import { q, ajustes } from '../db.js'

// Dólar MEP: legal y cercano al valor de mercado. Fuente pública y gratuita, sin clave.
const FUENTE = 'https://dolarapi.com/v1/dolares/bolsa'
const guardar = (k, v) => q.correr('INSERT INTO ajustes VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', k, String(v))

// El valor que usa la web: el que fijó Facundo, o el automático; si falla la consulta queda el último conocido
export function aplicarCotizacion() {
  const a = ajustes()
  const fija = Number(a.cotizacion_fija)
  const auto = Number(a.cotizacion_auto)
  const valor = a.cotizacion_modo === 'fija' && fija > 0 ? fija : auto > 0 ? auto : Number(a.cotizacion)
  guardar('cotizacion', Math.round(valor))
}

export async function actualizarDolar() {
  try {
    const r = await fetch(FUENTE, { signal: AbortSignal.timeout(10_000) })
    const valor = Math.round(Number((await r.json()).venta))
    if (!r.ok || !(valor >= 100 && valor <= 100_000)) throw new Error('Valor no válido')
    guardar('cotizacion_auto', valor)
    guardar('cotizacion_fecha', new Date().toISOString())
    aplicarCotizacion()
  } catch { /* se mantiene el último valor conocido */ }
}
