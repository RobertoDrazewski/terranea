import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { q } from '../db.js'
import { registrarPago } from './pagos.js'
import { avisar } from './correo.js'

// Credenciales de Payoneer Checkout cargadas por la finca desde el panel. El token se guarda cifrado y nunca vuelve al navegador.
const llave = () => createHash('sha256').update(`payoneer:${process.env.JWT_SECRET || 'local'}`).digest()
const leer = (n) => q.uno('SELECT valor FROM claves WHERE nombre = ?', n)?.valor || ''
const poner = (n, v) => q.correr('INSERT OR REPLACE INTO claves VALUES (?, ?)', n, v)

const cifrar = (txt) => {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', llave(), iv)
  const dato = Buffer.concat([c.update(txt, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), dato].map((b) => b.toString('base64')).join('.')
}
const descifrar = (s) => {
  try {
    const [iv, tag, dato] = s.split('.').map((x) => Buffer.from(x, 'base64'))
    const d = createDecipheriv('aes-256-gcm', llave(), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(dato), d.final()]).toString('utf8')
  } catch { return '' }
}

const BASES = { prueba: 'https://api.sandbox.oscato.com/api', real: 'https://api.live.oscato.com/api' }
const MIME = 'application/vnd.optile.payment.enterprise-v1-extensible+json'

export function datos() {
  const token = leer('payoneer_token') ? descifrar(leer('payoneer_token')) : ''
  return { usuario: leer('payoneer_usuario'), tienda: leer('payoneer_tienda'), modo: leer('payoneer_modo') === 'real' ? 'real' : 'prueba', token, probado: leer('payoneer_probado') === '1' }
}
export const estado = () => {
  const d = datos()
  return { usuario: d.usuario, tienda: d.tienda, modo: d.modo, conToken: !!d.token, completo: !!(d.usuario && d.tienda && d.token), activo: !!(d.usuario && d.tienda && d.token && d.probado) }
}
export const activo = () => estado().activo

export function guardar({ usuario, tienda, modo, token }) {
  poner('payoneer_usuario', usuario)
  poner('payoneer_tienda', tienda)
  poner('payoneer_modo', modo === 'real' ? 'real' : 'prueba')
  if (token) poner('payoneer_token', cifrar(token))
  poner('payoneer_probado', '0') // cualquier cambio obliga a probar de nuevo
}
export function desconectar() {
  q.correr("DELETE FROM claves WHERE nombre LIKE 'payoneer_%'")
}

async function llamar(ruta, metodo, cuerpo) {
  const d = datos()
  const r = await fetch(`${BASES[d.modo]}${ruta}`, {
    method: metodo,
    headers: { Authorization: `Basic ${Buffer.from(`${d.usuario}:${d.token}`).toString('base64')}`, 'Content-Type': MIME, Accept: MIME },
    body: cuerpo && JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(15_000),
  })
  const json = await r.json().catch(() => ({}))
  return { estado: r.status, json }
}

const secreto = () => createHmac('sha256', datos().token).update('aviso-de-pago').digest('hex').slice(0, 40)
export const avisoValido = (t) => {
  const a = Buffer.from(String(t || '')), b = Buffer.from(secreto())
  return a.length === b.length && timingSafeEqual(a, b)
}

const dosDec = (n) => Math.round(Number(n) * 100) / 100

// Abre la página de pago de Payoneer para una seña en dólares y devuelve su enlace
export async function crearSesion({ referencia, montoUsd, email, nombre, pais, detalle }) {
  const base = process.env.URL_PUBLICA || ''
  const d = datos()
  const [n1, ...n2] = String(nombre || 'Huésped').trim().split(/\s+/)
  const { estado: st, json } = await llamar('/lists', 'POST', {
    integration: 'HOSTED',
    transactionId: referencia,
    country: pais || 'AR',
    division: d.tienda,
    customer: {
      email,
      name: { firstName: n1 || 'Huésped', lastName: n2.join(' ') || 'Terranea' },
      addresses: { billing: { street: 'N/A', city: 'N/A', zip: '00000', country: pais || 'AR' } },
    },
    payment: { reference: referencia, amount: dosDec(montoUsd), currency: 'USD' },
    products: [{ name: detalle, amount: dosDec(montoUsd), quantity: 1 }],
    callback: { returnUrl: `${base}/?pago=ok`, cancelUrl: `${base}/?pago=error`, notificationUrl: `${base}/api/pagos/payoneer?t=${secreto()}` },
  })
  return { estado: st, url: json?.redirect?.url, info: json?.resultInfo || json?.status?.reason || json?.error || '' }
}

// Comprueba usuario, token y código de tienda abriendo una sesión de prueba que nadie llega a usar
export async function probar() {
  const d = datos()
  if (!d.usuario || !d.tienda || !d.token) return { ok: false, mensaje: 'Faltan datos: completá usuario, token y código de tienda.' }
  let r
  try {
    r = await crearSesion({ referencia: `PRUEBA-${Date.now().toString(36)}`, montoUsd: 1, email: 'prueba@terraneacasarural.com.ar', nombre: 'Prueba Terranea', pais: 'AR', detalle: 'Prueba de conexión' })
  } catch (e) {
    return { ok: false, mensaje: 'Payoneer no respondió. Probá de nuevo en un minuto.' }
  }
  if (r.estado === 401 || r.estado === 403) return { ok: false, mensaje: 'Payoneer no aceptó el usuario o el token. Revisá que sean del mismo entorno (prueba o real) y que no tengan espacios.' }
  if (r.url) { poner('payoneer_probado', '1'); return { ok: true, mensaje: `Conexión correcta en modo ${d.modo === 'real' ? 'real' : 'de prueba'}. Ya se puede cobrar con Payoneer en la web.` } }
  return { ok: false, mensaje: `Payoneer aceptó las claves pero no abrió la sesión de prueba${r.info ? ` (${String(r.info).slice(0, 160)})` : ''}. Revisá el código de tienda.` }
}

// Aviso de Payoneer: no se firma, así que el estado y el monto se consultan siempre a Payoneer con las claves de la finca
export async function procesarAviso(cuerpo) {
  const ent = String(cuerpo?.entity || '').toLowerCase()
  const longId = String(cuerpo?.identification?.longId || cuerpo?.longId || '')
  if (ent && ent !== 'payment') return
  if (!/^[\w-]{6,80}$/.test(longId)) return
  const { estado: st, json: c } = await llamar(`/charges/${encodeURIComponent(longId)}`, 'GET')
  if (st !== 200) return
  const ref = String(c?.identification?.transactionId || '')
  const cod = ref.match(/^(TR-[0-9A-F]{10})/)?.[1]
  const r = cod && q.uno('SELECT * FROM reservas WHERE codigo = ?', cod)
  if (!r) return
  const code = String(c?.status?.code || '').toLowerCase()
  const reason = String(c?.status?.reason || '').toLowerCase()
  if (code === 'charged' && ['debited', 'closed'].includes(reason)) {
    const monto = Number(c?.payment?.amount ?? c?.amount)
    const moneda = String(c?.payment?.currency || c?.currency || '').toUpperCase()
    if (moneda !== 'USD' || !(monto + 0.01 >= r.sena_usd)) {
      avisar(`Revisar cobro de Payoneer ${r.codigo}`, `Payoneer informó un cobro de ${monto} ${moneda} y la seña era USD ${r.sena_usd}. Revisalo en tu cuenta de Payoneer.`)
      return
    }
    registrarPago(r, { proveedor: 'payoneer', medio: 'payoneer', referencia: `payoneer:${longId}`, montoUsd: monto, montoArs: Math.round(monto * r.cotizacion), moneda: 'USD' })
    if (!['pendiente', 'señada'].includes(r.estado)) avisar(`Cobro de Payoneer en reserva ${r.estado} ${r.codigo}`, `${r.nombre} pagó USD ${monto} pero la reserva figura como ${r.estado}. Revisala en el panel.`)
  } else if (code === 'charged') {
    avisar(`Cobro de Payoneer en revisión ${r.codigo}`, `Payoneer marcó el pago de ${r.nombre} como "${reason}". Confirmalo en tu cuenta antes de aceptar la reserva.`)
  }
}
