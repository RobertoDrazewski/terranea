import { q, ajustes } from '../db.js'
import { avisar, enviar } from './correo.js'
import { confirmacion } from './textos.js'

// Correo de confirmación al huésped, en el idioma de su reserva (con el PDF si lo arma el panel)
export async function confirmarPorCorreo(r, pdfBase64) {
  if (!r.email) return false
  const a = ajustes()
  const c = confirmacion(r.idioma, { nombre: r.nombre, entrada: r.entrada, salida: r.salida, checkin: a.checkin, checkout: a.checkout, conPdf: !!pdfBase64 })
  return enviar({ to: r.email, subject: c.asunto, text: c.text, html: c.html, attachments: pdfBase64 ? [{ filename: `terranea-${r.codigo}.pdf`, content: Buffer.from(pdfBase64, 'base64') }] : undefined })
}

import { token as tokenMP } from './mercadopago.js'
export const simulados = () => !tokenMP() && process.env.PAGOS_SIMULADOS === 'true'

const mp = async (ruta, cuerpo) => {
  const r = await fetch(`https://api.mercadopago.com${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${tokenMP()}`, 'Content-Type': 'application/json' },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`)
  return r.json()
}

export async function iniciarPago(reserva, montoArs) {
  if (simulados()) return { simulado: true }
  if (!tokenMP()) return { sinPagos: true }
  const base = process.env.URL_PUBLICA
  const p = await mp('/checkout/preferences', {
    items: [{ title: `Seña reserva ${reserva.codigo}`, quantity: 1, unit_price: montoArs, currency_id: 'ARS' }],
    external_reference: reserva.codigo,
    back_urls: { success: `${base}/?pago=ok`, failure: `${base}/?pago=error`, pending: `${base}/?pago=pendiente` },
    notification_url: `${base}/api/pagos/webhook`,
  })
  return { url: p.init_point }
}

const redondear = (n) => Math.round(n * 100) / 100

// Registra un cobro y, si la reserva esperaba la seña, la pasa a "señada"
export function registrarPago(r, { proveedor, medio, referencia, montoUsd, montoArs, moneda }) {
  q.correr('INSERT OR IGNORE INTO pagos (reserva_id, proveedor, referencia, monto_ars, monto_usd, cotizacion, medio, moneda, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    r.id, proveedor, referencia, montoArs || 0, redondear(montoUsd), r.cotizacion, medio, moneda, 'aprobado')
  if (r.estado === 'pendiente') {
    q.correr("UPDATE reservas SET estado = 'señada', medio_pago = ? WHERE id = ?", medio, r.id)
    // Si pagó solo en la web, el huésped recibe la confirmación sin esperar a Facundo
    if (proveedor !== 'manual' && r.canal === 'web') confirmarPorCorreo(r).catch((e) => console.warn('Correo:', e.message))
  }
  avisar(`Cobro recibido ${r.codigo}`, `${r.nombre}: USD ${redondear(montoUsd)} (${medio}). Reserva del ${r.entrada} al ${r.salida}.`)
}

export function acreditar(codigoReserva, proveedor, referencia, montoArs) {
  const r = q.uno('SELECT * FROM reservas WHERE codigo = ?', codigoReserva)
  if (!r || montoArs + 1 < Math.round(r.sena_usd * r.cotizacion)) return null
  registrarPago(r, { proveedor, medio: proveedor === 'mercadopago' ? 'mercadopago' : proveedor, referencia, montoUsd: montoArs / r.cotizacion, montoArs, moneda: 'ARS' })
  return r
}

// El aviso solo trae un id: el estado se consulta siempre a Mercado Pago
export async function confirmarPagoMP(id) {
  if (!tokenMP() || !/^\d+$/.test(id)) return
  const p = await mp(`/v1/payments/${id}`)
  if (p.status === 'approved') acreditar(p.external_reference, 'mercadopago', String(p.id), p.transaction_amount)
}
