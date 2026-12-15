import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { q, ajustes, codigo } from '../db.js'
import { firmar, soloAdmin, limite } from '../auth.js'
import { esFecha, hayCruce, hoy, cotizar } from '../precios.js'
import { enviar, hayCorreo } from '../servicios/correo.js'
import { sincronizar } from '../servicios/ical.js'
import { nodos } from '../servicios/agrotech.js'
import { pronostico } from '../servicios/clima.js'

export const admin = Router()

admin.post('/ingresar', limite(10, 15), (req, res) => {
  const u = q.uno('SELECT * FROM usuarios WHERE email = ?', String(req.body.email || '').toLowerCase())
  if (!u || !bcrypt.compareSync(String(req.body.clave || ''), u.password_hash)) return res.status(401).json({ error: 'Email o contraseña incorrectos.' })
  res.json({ token: firmar(u), nombre: u.nombre })
})

admin.use(soloAdmin)
const mal = (res, error) => res.status(400).json({ error })

admin.get('/datos', (req, res) => {
  res.json({
    reservas: q.todos('SELECT * FROM reservas ORDER BY entrada DESC'),
    pagos: q.todos('SELECT * FROM pagos ORDER BY id DESC'),
    mensajes: q.todos('SELECT * FROM mensajes ORDER BY id DESC'),
    presupuestos: q.todos('SELECT * FROM presupuestos ORDER BY id DESC').map((p) => ({ ...p, items: JSON.parse(p.items) })),
    tarifas: q.todos('SELECT * FROM tarifas ORDER BY anio, mes'),
    promos: q.todos('SELECT * FROM promos ORDER BY id DESC'),
    requisitos: q.todos('SELECT * FROM requisitos ORDER BY id'),
    calendarios: q.todos('SELECT * FROM calendarios'),
    sunsets: q.todos('SELECT * FROM sunsets ORDER BY fecha'),
    usuarios: q.todos("SELECT id, email, nombre FROM usuarios WHERE rol = 'propietario' OR ? = 'puma'", req.usuario.rol),
    rol: req.usuario.rol,
    zonas: q.todos('SELECT * FROM zonas').map((z) => ({ ...z, puntos: JSON.parse(z.puntos) })),
    lecturas: q.todos('SELECT * FROM lecturas ORDER BY id DESC LIMIT 100'),
    riego: q.todos('SELECT * FROM riego'),
    ajustes: ajustes(),
    correo: hayCorreo(),
  })
})
admin.get('/nodos', async (req, res) => {
  try { res.json(await nodos()) } catch (e) { res.status(502).json({ error: e.message }) }
})

admin.get('/clima', async (req, res) => {
  try { res.json(await pronostico()) } catch (e) { res.status(502).json({ error: e.message }) }
})

admin.get('/cotizar', (req, res) => {
  const { entrada, salida } = req.query
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada) return mal(res, 'Fechas no válidas.')
  res.json(cotizar(entrada, salida))
})

const ESTADOS = ['pendiente', 'señada', 'confirmada', 'cancelada']
admin.post('/reservas', (req, res) => {
  const b = req.body
  if (!esFecha(b.entrada) || !esFecha(b.salida) || b.salida <= b.entrada) return mal(res, 'Revisá las fechas.')
  if (hayCruce(b.entrada, b.salida)) return mal(res, 'Esas fechas ya están ocupadas.')
  const c = cotizar(b.entrada, b.salida)
  q.correr(`INSERT INTO reservas (codigo, nombre, email, telefono, entrada, salida, huespedes, total_usd, sena_usd, cotizacion, estado, origen)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmada', 'manual')`,
    codigo(), b.nombre || 'Bloqueo', b.email || '', b.telefono || '', b.entrada, b.salida, Number(b.huespedes) || 0, c.total, c.sena, c.cotizacion)
  res.json({ ok: true })
})
admin.put('/reservas/:id', (req, res) => {
  const r = q.uno('SELECT * FROM reservas WHERE id = ?', Number(req.params.id))
  const { estado } = req.body
  if (!r || !ESTADOS.includes(estado)) return mal(res, 'Reserva o estado no válido.')
  if (['señada', 'confirmada'].includes(estado) && hayCruce(r.entrada, r.salida, r.id)) return mal(res, 'Esas fechas ya están ocupadas por otra reserva.')
  q.correr('UPDATE reservas SET estado = ? WHERE id = ?', estado, r.id)
  res.json({ ok: true })
})

// Altas, cambios y bajas de las tablas simples
const TABLAS = {
  promos: ['titulo', 'texto', 'descuento_pct', 'desde', 'hasta', 'activa'],
  requisitos: ['texto_es', 'texto_en'],
  calendarios: ['nombre', 'url'],
  sunsets: ['fecha', 'menu', 'maridaje', 'publicado'],
  zonas: ['tipo', 'nombre', 'puntos'],
  presupuestos: ['nombre', 'email', 'telefono', 'items', 'total_usd', 'notas', 'valido_hasta'],
}
const valor = (v) => (v === undefined ? null : typeof v === 'object' && v !== null ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v)

for (const [tabla, campos] of Object.entries(TABLAS)) {
  admin.post(`/${tabla}`, (req, res) => {
    if (tabla === 'calendarios' && !String(req.body.url).startsWith('https://')) return mal(res, 'El enlace iCal tiene que empezar con https://')
    if (tabla === 'sunsets' && !esFecha(req.body.fecha)) return mal(res, 'Elegí una fecha.')
    const r = q.correr(`INSERT INTO ${tabla} (${campos.join(', ')}) VALUES (${campos.map(() => '?').join(', ')})`, ...campos.map((c) => valor(req.body[c])))
    res.json({ id: Number(r.lastInsertRowid) })
  })
  admin.delete(`/${tabla}/:id`, (req, res) => {
    const id = Number(req.params.id)
    q.correr(`DELETE FROM ${tabla} WHERE id = ?`, id)
    if (tabla === 'calendarios') q.correr("DELETE FROM reservas WHERE origen = 'externo' AND substr(uid, 1, ?) = ?", `${id}:`.length, `${id}:`)
    res.json({ ok: true })
  })
}
admin.put('/sunsets/:id', (req, res) => {
  q.correr('UPDATE sunsets SET publicado = ? WHERE id = ?', Number(!!req.body.publicado), Number(req.params.id))
  res.json({ ok: true })
})
admin.post('/sincronizar', async (req, res) => { await sincronizar(); res.json({ ok: true }) })

admin.put('/tarifas', (req, res) => {
  const lista = Array.isArray(req.body) ? req.body : [req.body]
  const valida = lista.length > 0 && lista.every(({ anio, mes, precio_usd, min_noches }) => anio >= 2026 && mes >= 1 && mes <= 12 && precio_usd > 0 && min_noches >= 1)
  if (!valida) return mal(res, 'Revisá los precios: tienen que ser números mayores a cero.')
  for (const { anio, mes, precio_usd, min_noches } of lista) {
    q.correr('INSERT INTO tarifas VALUES (?, ?, ?, ?) ON CONFLICT (anio, mes) DO UPDATE SET precio_usd = excluded.precio_usd, min_noches = excluded.min_noches', anio, mes, precio_usd, min_noches)
  }
  res.json({ ok: true })
})
admin.put('/ajustes', (req, res) => {
  const actuales = ajustes()
  const { limpieza_usd: l, sena_pct: sp } = req.body
  if ((l !== undefined && !(Number(l) >= 0)) || (sp !== undefined && !(Number(sp) >= 1 && Number(sp) <= 100))) return mal(res, 'Revisá la limpieza y el porcentaje de seña.')
  for (const [k, v] of Object.entries(req.body)) if (k in actuales) q.correr('UPDATE ajustes SET valor = ? WHERE clave = ?', String(v), k)
  res.json({ ok: true })
})

admin.put('/mensajes/:id', (req, res) => {
  q.correr("UPDATE mensajes SET estado = 'respondido' WHERE id = ?", Number(req.params.id))
  res.json({ ok: true })
})
admin.post('/mensajes/:id/responder', async (req, res) => {
  const m = q.uno('SELECT * FROM mensajes WHERE id = ?', Number(req.params.id))
  const respuesta = String(req.body.respuesta || '').trim()
  if (!m || !respuesta) return mal(res, 'Escribí una respuesta.')
  let enviado = false
  try {
    enviado = await enviar({ to: m.email, subject: 'Respuesta de Terranea Casa Rural', text: respuesta })
  } catch (e) { return mal(res, `No se pudo enviar el correo: ${e.message}`) }
  q.correr('UPDATE mensajes SET respuesta = ?, estado = ? WHERE id = ?', respuesta, enviado ? 'respondido' : 'borrador', m.id)
  res.json({ enviado })
})
admin.post('/presupuestos/:id/enviar', async (req, res) => {
  const p = q.uno('SELECT * FROM presupuestos WHERE id = ?', Number(req.params.id))
  if (!p?.email) return mal(res, 'El presupuesto no tiene email.')
  try {
    const ok = await enviar({
      to: p.email, subject: 'Presupuesto de Terranea Casa Rural', text: `Hola ${p.nombre}, te enviamos el presupuesto adjunto.`,
      attachments: [{ filename: `presupuesto-terranea-${p.id}.pdf`, content: Buffer.from(String(req.body.pdf || ''), 'base64') }],
    })
    ok ? res.json({ ok }) : mal(res, 'Falta configurar el correo (SMTP).')
  } catch (e) { mal(res, e.message) }
})

admin.put('/riego', (req, res) => {
  q.correr('UPDATE riego SET abierta = ?, actualizado_en = CURRENT_TIMESTAMP WHERE sector = ?', Number(!!req.body.abierta), String(req.body.sector))
  res.json({ ok: true })
})

admin.post('/usuarios', (req, res) => {
  const { email, nombre, clave } = req.body
  if (!email || String(clave || '').length < 10) return mal(res, 'La contraseña necesita al menos 10 caracteres.')
  try {
    q.correr('INSERT INTO usuarios (email, nombre, password_hash) VALUES (?, ?, ?)', email.toLowerCase(), nombre || '', bcrypt.hashSync(clave, 12))
    res.json({ ok: true })
  } catch { mal(res, 'Ese email ya existe.') }
})
admin.delete('/usuarios/:id', (req, res) => {
  if (Number(req.params.id) === req.usuario.id) return mal(res, 'No podés borrar tu propio usuario.')
  q.correr("DELETE FROM usuarios WHERE id = ? AND rol = 'propietario'", Number(req.params.id))
  res.json({ ok: true })
})
export { hoy }
