// Avisos al celular de la finca (Web Push): gratis, sin servicios de terceros más que el del propio navegador
import * as webpush from 'web-push'
import { q } from '../db.js'

let clave = null
function iniciar() {
  if (clave) return clave
  let pub = q.uno("SELECT valor FROM claves WHERE nombre = 'vapid_public'")?.valor
  let priv = q.uno("SELECT valor FROM claves WHERE nombre = 'vapid_private'")?.valor
  if (!pub || !priv) {
    ;({ publicKey: pub, privateKey: priv } = webpush.generateVAPIDKeys())
    q.correr("INSERT OR REPLACE INTO claves VALUES ('vapid_public', ?)", pub)
    q.correr("INSERT OR REPLACE INTO claves VALUES ('vapid_private', ?)", priv)
  }
  webpush.setVapidDetails(`mailto:${process.env.AVISOS_EMAIL || 'info@terraneacasarural.com'}`, pub, priv)
  clave = pub
  return pub
}

export const clavePublica = iniciar

export function guardarSuscripcion(sub, usuarioId) {
  if (!/^https:\/\//.test(sub?.endpoint || '') || !sub?.keys?.p256dh || !sub?.keys?.auth) return false
  q.correr('INSERT INTO suscripciones (endpoint, p256dh, auth, usuario_id) VALUES (?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, usuario_id = excluded.usuario_id',
    sub.endpoint, sub.keys.p256dh, sub.keys.auth, usuarioId)
  return true
}

export const quitarSuscripcion = (endpoint) => q.correr('DELETE FROM suscripciones WHERE endpoint = ?', endpoint)

// Lo que espera atención: es el número que se ve sobre el ícono de la app
export const pendientes = () => q.uno("SELECT (SELECT COUNT(*) FROM reservas WHERE estado = 'pendiente' AND origen <> 'externo') + (SELECT COUNT(*) FROM mensajes WHERE estado = 'nuevo') AS n").n

export async function notificar({ titulo, cuerpo, url = '/panel' }) {
  const subs = q.todos('SELECT * FROM suscripciones')
  if (!subs.length) return 0
  iniciar()
  const datos = JSON.stringify({ titulo, cuerpo, url, pendientes: pendientes() })
  let enviados = 0
  await Promise.allSettled(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, datos, { TTL: 86_400, urgency: 'high' })
      enviados++
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) quitarSuscripcion(s.endpoint)
      else console.warn('Push:', e.message)
    }
  }))
  return enviados
}
