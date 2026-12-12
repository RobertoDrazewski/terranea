import { q } from '../db.js'

const token = process.env.MP_ACCESS_TOKEN
export const simulados = () => !token && process.env.PAGOS_SIMULADOS === 'true'

const mp = async (ruta, cuerpo) => {
  const r = await fetch(`https://api.mercadopago.com${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`)
  return r.json()
}

export async function iniciarPago(reserva, montoArs) {
  if (simulados()) return { simulado: true }
  if (!token) return { sinPagos: true }
  const base = process.env.URL_PUBLICA
  const p = await mp('/checkout/preferences', {
    items: [{ title: `Seña reserva ${reserva.codigo}`, quantity: 1, unit_price: montoArs, currency_id: 'ARS' }],
    external_reference: reserva.codigo,
    back_urls: { success: `${base}/?pago=ok`, failure: `${base}/?pago=error`, pending: `${base}/?pago=pendiente` },
    notification_url: `${base}/api/pagos/webhook`,
  })
  return { url: p.init_point }
}

export function acreditar(codigoReserva, proveedor, referencia, montoArs) {
  const r = q.uno('SELECT * FROM reservas WHERE codigo = ?', codigoReserva)
  if (!r || montoArs + 1 < Math.round(r.sena_usd * r.cotizacion)) return null
  q.correr('INSERT OR IGNORE INTO pagos (reserva_id, proveedor, referencia, monto_ars, estado) VALUES (?, ?, ?, ?, ?)', r.id, proveedor, referencia, montoArs, 'aprobado')
  if (r.estado === 'pendiente') q.correr("UPDATE reservas SET estado = 'señada' WHERE id = ?", r.id)
  return r
}

// El aviso solo trae un id: el estado se consulta siempre a Mercado Pago
export async function confirmarPagoMP(id) {
  if (!token || !/^\d+$/.test(id)) return
  const p = await mp(`/v1/payments/${id}`)
  if (p.status === 'approved') acreditar(p.external_reference, 'mercadopago', String(p.id), p.transaction_amount)
}
