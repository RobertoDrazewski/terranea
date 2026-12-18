import { q } from '../db.js'

// Dólar MEP: legal y cercano al valor de mercado. Fuente pública y gratuita, sin clave.
const FUENTE = 'https://dolarapi.com/v1/dolares/bolsa'

// Si la consulta falla, no se toca nada: queda el último valor conocido
export async function actualizarDolar() {
  try {
    const r = await fetch(FUENTE, { signal: AbortSignal.timeout(10_000) })
    const valor = Math.round(Number((await r.json()).venta))
    if (!r.ok || !(valor >= 100 && valor <= 100_000)) throw new Error('Valor no válido')
    for (const [k, v] of [['cotizacion', String(valor)], ['cotizacion_fecha', new Date().toISOString()]]) {
      q.correr('INSERT INTO ajustes VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', k, v)
    }
  } catch { /* se mantiene el último valor conocido */ }
}
