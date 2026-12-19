import { q } from '../db.js'
import { cifrar, descifrar } from './secretos.js'

// Access Token de Mercado Pago cargado por la finca desde el panel (cifrado, nunca vuelve al navegador).
// Si no hay uno cargado se usa la variable MP_ACCESS_TOKEN del servidor.
const leer = (n) => q.uno('SELECT valor FROM claves WHERE nombre = ?', n)?.valor || ''
const poner = (n, v) => q.correr('INSERT OR REPLACE INTO claves VALUES (?, ?)', n, v)

export const token = () => (leer('mp_token') ? descifrar(leer('mp_token'), 'mercadopago') : '') || process.env.MP_ACCESS_TOKEN || ''

export function estado() {
  const propio = !!leer('mp_token')
  return { conToken: !!token(), origen: propio ? 'panel' : token() ? 'servidor' : '', cuenta: leer('mp_cuenta'), probado: leer('mp_probado') === '1' || (!propio && !!token()) }
}
export function guardar(t) {
  poner('mp_token', cifrar(t, 'mercadopago'))
  poner('mp_probado', '0')
  poner('mp_cuenta', '')
}
export const desconectar = () => q.correr("DELETE FROM claves WHERE nombre LIKE 'mp_%'")

// Consulta la cuenta dueña del token: si responde, el token sirve para cobrar
export async function probar() {
  const t = token()
  if (!t) return { ok: false, mensaje: 'Primero guardá el Access Token de Mercado Pago.' }
  try {
    const r = await fetch('https://api.mercadopago.com/users/me', { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(15_000) })
    if (r.status === 401 || r.status === 403) return { ok: false, mensaje: 'Mercado Pago no aceptó el Access Token. Copialo de nuevo desde "Credenciales de producción", completo y sin espacios.' }
    if (!r.ok) return { ok: false, mensaje: `Mercado Pago respondió con un error (${r.status}). Probá de nuevo en unos minutos.` }
    const u = await r.json()
    const cuenta = String(u.nickname || u.email || u.id || 'cuenta')
    poner('mp_cuenta', cuenta); poner('mp_probado', '1')
    return { ok: true, mensaje: `Conexión correcta. Los cobros van a la cuenta de Mercado Pago "${cuenta}".` }
  } catch {
    return { ok: false, mensaje: 'No se pudo conectar con Mercado Pago. Probá de nuevo en unos minutos.' }
  }
}
