import nodemailer from 'nodemailer'
import { notificar } from './push.js'
import { q } from '../db.js'
import { cifrar, descifrar } from './secretos.js'

// El correo de la finca se carga desde el panel (Ajustes). Si no hay nada cargado, se usan las variables del servidor.
const leer = (n) => q.uno('SELECT valor FROM claves WHERE nombre = ?', n)?.valor || ''
const poner = (n, v) => q.correr('INSERT OR REPLACE INTO claves VALUES (?, ?)', n, v)

function config() {
  const usuario = leer('correo_usuario')
  const clave = leer('correo_clave') ? descifrar(leer('correo_clave'), 'correo') : ''
  if (usuario && clave) return { usuario, clave, destino: leer('correo_destino') || usuario, host: 'smtp.gmail.com', puerto: 465, origen: 'panel' }
  const { SMTP_USER, SMTP_PASS, SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '465', AVISOS_EMAIL } = process.env
  if (SMTP_USER && SMTP_PASS) return { usuario: SMTP_USER, clave: SMTP_PASS, destino: AVISOS_EMAIL || SMTP_USER, host: SMTP_HOST, puerto: Number(SMTP_PORT), origen: 'servidor' }
  return null
}
const transporte = (c) => nodemailer.createTransport({ host: c.host, port: c.puerto, secure: c.puerto === 465, auth: { user: c.usuario, pass: c.clave }, connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000 })

export const hayCorreo = () => !!config()

export function estadoCorreo() {
  const c = config()
  return { activo: !!c, origen: c?.origen || '', usuario: c?.usuario || leer('correo_usuario'), destino: c?.destino || leer('correo_destino'), conClave: !!leer('correo_clave'), probado: leer('correo_probado') === '1' }
}
export function guardarCorreo({ usuario, clave, destino }) {
  poner('correo_usuario', usuario)
  poner('correo_destino', destino || usuario)
  if (clave) poner('correo_clave', cifrar(clave, 'correo'))
  poner('correo_probado', '0')
}
export const desconectarCorreo = () => q.correr("DELETE FROM claves WHERE nombre LIKE 'correo_%'")

export async function enviar({ to, subject, text, html, attachments }) {
  const c = config()
  to = to || c?.destino
  if (!c || !to) return false
  await transporte(c).sendMail({ from: `Terranea Casa Rural <${c.usuario}>`, to, subject, text, html, attachments })
  return true
}

// Abre sesión en el correo y manda un mail de prueba a la dirección donde la finca recibe los avisos
export async function probarCorreo() {
  const c = config()
  if (!c) return { ok: false, mensaje: 'Primero guardá el correo y la contraseña de aplicación.' }
  try {
    const t = transporte(c)
    await t.verify()
    await t.sendMail({ from: `Terranea Casa Rural <${c.usuario}>`, to: c.destino, subject: 'Prueba de correo de Terranea', text: 'El correo de Terranea Casa Rural está bien configurado. Desde ahora las confirmaciones y los avisos salen por esta cuenta.' })
    poner('correo_probado', '1')
    return { ok: true, mensaje: `Conexión correcta. Te mandamos un mail de prueba a ${c.destino}; revisá la bandeja de entrada y el spam.` }
  } catch (e) {
    const auth = e.code === 'EAUTH' || /535|Invalid login|Username and Password/i.test(e.message)
    return { ok: false, mensaje: auth ? 'Gmail no aceptó la contraseña. Tiene que ser una contraseña de aplicación de 16 letras (no la de siempre), copiada sin espacios.' : `No se pudo conectar con el correo (${String(e.message).slice(0, 120)}).` }
  }
}

// Cada aviso al dueño sale por mail y también como notificación en el celular
export const avisar = (subject, text) => {
  notificar({ titulo: subject, cuerpo: String(text).split('\n')[0].slice(0, 160) }).catch((e) => console.warn('Push:', e.message))
  return enviar({ subject, text }).catch((e) => console.warn('Correo:', e.message))
}
