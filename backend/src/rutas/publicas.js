import { Router } from 'express'
import { q, db, ajustes, codigo } from '../db.js'
import { limite } from '../auth.js'
import { cotizar, esFecha, hayCruce, ocupadas, hoy } from '../precios.js'
import { iniciarPago, acreditar, confirmarPagoMP, simulados } from '../servicios/pagos.js'
import { avisar } from '../servicios/correo.js'
import { responder, hayChat } from '../servicios/chat.js'
import { exportar } from '../servicios/ical.js'

export const publicas = Router()
const texto = (v, n = 200) => String(v ?? '').trim().slice(0, n)
const esCorreo = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

// Solo las fechas que la finca autorizó y que todavía no pasaron
publicas.get('/sunsets', (req, res) => res.json(q.todos('SELECT fecha, menu, maridaje FROM sunsets WHERE publicado = 1 AND fecha >= ? ORDER BY fecha', hoy())))

publicas.get('/sitio', (req, res) => {
  const a = ajustes()
  res.json({
    ocupadas: ocupadas(),
    promo: q.uno('SELECT titulo, texto FROM promos WHERE activa = 1 AND hasta >= ? ORDER BY desde', hoy()) || null,
    requisitos: q.todos('SELECT texto_es, texto_en FROM requisitos ORDER BY id'),
    capacidad: Number(a.capacidad), checkin: a.checkin, checkout: a.checkout,
    pagoSimulado: simulados(),
  })
})

function validar(entrada, salida) {
  if (!esFecha(entrada) || !esFecha(salida) || entrada < hoy() || salida <= entrada) return 'fechas'
  if ((Date.parse(salida) - Date.parse(entrada)) / 86_400_000 > 60) return 'fechas'
  if (hayCruce(entrada, salida)) return 'ocupado'
}

publicas.get('/cotizacion', (req, res) => {
  const { entrada, salida } = req.query
  const error = validar(entrada, salida)
  if (error) return res.status(400).json({ error })
  const c = cotizar(entrada, salida)
  if (c.noches < c.minimo) return res.status(400).json({ error: 'minimo', minimo: c.minimo })
  res.json(c)
})

publicas.post('/reservas', limite(10, 60), async (req, res) => {
  const b = req.body
  const d = { nombre: texto(b.nombre), email: texto(b.email), telefono: texto(b.telefono, 40), pais: texto(b.pais, 60), idioma: texto(b.idioma, 5), notas: texto(b.notas, 1000) }
  const huespedes = Number(b.huespedes)
  if (!d.nombre || !esCorreo(d.email) || !d.telefono || !(huespedes >= 1 && huespedes <= Number(ajustes().capacidad))) {
    return res.status(400).json({ error: 'datos' })
  }
  const error = validar(b.entrada, b.salida)
  if (error) return res.status(409).json({ error })
  const c = cotizar(b.entrada, b.salida) // el precio siempre se calcula acá
  if (c.noches < c.minimo) return res.status(400).json({ error: 'minimo', minimo: c.minimo })

  const reserva = { codigo: codigo(), ...d, entrada: b.entrada, salida: b.salida, huespedes }
  db.prepare(`INSERT INTO reservas (codigo, nombre, email, telefono, pais, idioma, notas, entrada, salida, huespedes, total_usd, sena_usd, cotizacion, estado, origen)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', 'web')`)
    .run(reserva.codigo, d.nombre, d.email, d.telefono, d.pais, d.idioma, d.notas, b.entrada, b.salida, huespedes, c.total, c.sena, c.cotizacion)
  avisar(`Nueva reserva ${reserva.codigo}`, `${d.nombre} (${d.email}, ${d.telefono})\n${b.entrada} al ${b.salida}, ${huespedes} huéspedes\nTotal USD ${c.total}, seña USD ${c.sena}`)
  try {
    res.json({ reserva, detalle: c, pago: await iniciarPago(reserva, c.senaArs) })
  } catch (e) {
    console.error(e.message)
    res.json({ reserva, detalle: c, pago: { sinPagos: true } })
  }
})

// Solo para demostración, se activa con PAGOS_SIMULADOS=true y sin credenciales
publicas.post('/pagos/simular', limite(20, 60), (req, res) => {
  if (!simulados()) return res.status(404).end()
  const r = q.uno("SELECT * FROM reservas WHERE codigo = ? AND estado = 'pendiente'", texto(req.body.codigo, 20))
  if (!r || hayCruce(r.entrada, r.salida, r.id)) return res.status(409).json({ error: 'ocupado' })
  acreditar(r.codigo, 'simulado', `SIM-${r.codigo}`, Math.round(r.sena_usd * r.cotizacion))
  res.json({ ok: true })
})

publicas.post('/pagos/webhook', async (req, res) => {
  res.sendStatus(200)
  await confirmarPagoMP(String(req.query['data.id'] || req.body?.data?.id || '')).catch((e) => console.error(e.message))
})

publicas.post('/contacto', limite(5, 60), (req, res) => {
  const d = [texto(req.body.nombre), texto(req.body.email), texto(req.body.telefono, 40), texto(req.body.texto, 2000)]
  if (!d[0] || !esCorreo(d[1]) || !d[3]) return res.status(400).json({ error: 'datos' })
  q.correr('INSERT INTO mensajes (nombre, email, telefono, texto) VALUES (?, ?, ?, ?)', ...d)
  avisar(`Consulta de ${d[0]}`, `${d[3]}\n\n${d[1]} ${d[2]}`)
  res.json({ ok: true })
})

publicas.post('/chat', limite(20, 10), async (req, res) => {
  if (!hayChat()) return res.status(503).json({ error: 'sin-chat' })
  const mensajes = (Array.isArray(req.body.mensajes) ? req.body.mensajes : []).slice(-10)
    .map((m) => ({ rol: m?.rol === 'asistente' ? 'asistente' : 'visitante', texto: texto(m?.texto, 800) })).filter((m) => m.texto)
  if (mensajes.at(-1)?.rol !== 'visitante') return res.status(400).json({ error: 'datos' })
  try {
    res.json(await responder(mensajes))
  } catch (e) {
    console.error('Chat:', e.message)
    res.status(502).json({ error: 'chat' })
  }
})

publicas.get('/ical/terranea.ics', (req, res) => res.type('text/calendar').send(exportar()))
