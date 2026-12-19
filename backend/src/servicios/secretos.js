import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

// Cifrado de claves que la finca carga desde el panel (token de Payoneer, contraseña de aplicación del correo)
const llave = (sal) => createHash('sha256').update(`${sal}:${process.env.JWT_SECRET || 'local'}`).digest()

export function cifrar(txt, sal) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', llave(sal), iv)
  const dato = Buffer.concat([c.update(txt, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), dato].map((b) => b.toString('base64')).join('.')
}
export function descifrar(s, sal) {
  try {
    const [iv, tag, dato] = String(s).split('.').map((x) => Buffer.from(x, 'base64'))
    const d = createDecipheriv('aes-256-gcm', llave(sal), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(dato), d.final()]).toString('utf8')
  } catch { return '' }
}
