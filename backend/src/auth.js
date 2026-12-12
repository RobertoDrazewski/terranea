import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET')
const secreto = process.env.JWT_SECRET || randomBytes(32).toString('hex')

export const firmar = (u) => jwt.sign({ id: u.id, email: u.email, rol: u.rol }, secreto, { expiresIn: '12h' })

export function soloAdmin(req, res, next) {
  try {
    req.usuario = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), secreto)
    next()
  } catch {
    res.status(401).json({ error: 'Sesión vencida. Volvé a ingresar.' })
  }
}

// Límite simple por IP para formularios e inicio de sesión
export const soloPuma = (req, res, next) => (req.usuario.rol === 'puma' ? next() : res.status(404).json({ error: 'No existe' }))

export function limite(maximo, minutos) {
  const cuentas = new Map()
  setInterval(() => cuentas.clear(), minutos * 60_000).unref()
  return (req, res, next) => {
    const n = (cuentas.get(req.ip) || 0) + 1
    cuentas.set(req.ip, n)
    if (n > maximo) return res.status(429).json({ error: 'Demasiados intentos. Probá más tarde.' })
    next()
  }
}
