import { createHash } from 'node:crypto'
import { Router } from 'express'
import { q, db, ajustes, codigo } from '../db.js'
import { limite } from '../auth.js'
import { disponibilidadChef, chefUrl } from '../servicios/aliados.js'
import { cotizar, esFecha, hayCruce, ocupadas, hoy, estadiaEnDia } from '../precios.js'
import { token as tokenMP } from '../servicios/mercadopago.js'
import { iniciarPago, acreditar, confirmarPagoMP, simulados } from '../servicios/pagos.js'
import * as payoneer from '../servicios/payoneer.js'
import { PROVINCIAS } from '../lugares.js'
import { avisar } from '../servicios/correo.js'
import { responder, hayChat } from '../servicios/chat.js'
import { eventosPublicos, lugaresLibres, resolverConflictos } from '../servicios/eventos.js'
import { notificar } from '../servicios/push.js'
import { exportar } from '../servicios/ical.js'
import { clima } from '../servicios/clima.js'

export const publicas = Router()
const texto = (v, n = 200) => String(v ?? '').trim().slice(0, n)
const esCorreo = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

// Solo las fechas que la finca autorizó y que todavía no pasaron
publicas.get('/sunsets', (req, res) => res.json(q.todos('SELECT fecha, menu, maridaje FROM sunsets WHERE publicado = 1 AND fecha >= ? ORDER BY fecha', hoy())))

// Pronóstico de 7 días para el widget de la web y el encabezado del panel
publicas.get('/clima', async (req, res) => {
  try { res.json(await clima()) } catch (e) { res.status(502).json({ error: e.message }) }
})

const mpActivo = () => !!tokenMP() || simulados()
const medios = (a) => ({ mercadopago: mpActivo(), transferencia_usd: !!a.transf_usd_alias, payoneer: true })
const MEDIOS = ['mercadopago', 'transferencia_usd', 'payoneer']

// Lo que el huésped tiene que hacer según el medio elegido
async function cobrar(reserva, medio, montoArs, a) {
  if (medio === 'mercadopago') {
    q.correr("UPDATE reservas SET medio_pago = ?, vence_en = datetime('now','+30 minutes') WHERE id = ?", medio, reserva.id)
    return { medio, ...(await iniciarPago(reserva, montoArs)) }
  }
  if (medio === 'payoneer' && payoneer.activo()) {
    try {
      const rr = q.uno('SELECT * FROM reservas WHERE id = ?', reserva.id) || reserva
      const s = await payoneer.crearSesion({ referencia: `${rr.codigo}-${Date.now().toString(36).toUpperCase()}`, montoUsd: rr.sena_usd, email: rr.email, nombre: rr.nombre, pais: rr.pais, detalle: `Seña reserva ${rr.codigo}` })
      if (s.url) {
        q.correr("UPDATE reservas SET medio_pago = ?, vence_en = datetime('now','+30 minutes') WHERE id = ?", medio, reserva.id)
        return { medio, url: s.url }
      }
      console.error('Payoneer:', s.estado, s.info)
    } catch (e) { console.error('Payoneer:', e.message) }
    // si Payoneer no responde, el huésped sigue por el camino manual de siempre
  }
  q.correr("UPDATE reservas SET medio_pago = ?, vence_en = datetime('now', ?) WHERE id = ?", medio, `+${Math.max(1, Number(a.retencion_manual_horas) || 12)} hours`, reserva.id)
  return medio === 'transferencia_usd'
    ? { medio, alias: a.transf_usd_alias, titular: a.transf_usd_titular, horas: Number(a.retencion_manual_horas) || 12 }
    : { medio, horas: Number(a.retencion_manual_horas) || 12 }
}

function promosVisibles() {
  return q.todos('SELECT titulo, texto, titulo_en, texto_en, textos, imagen, descuento_pct, desde, hasta FROM promos WHERE activa = 1 AND hasta >= ? ORDER BY desde, id', hoy()).map((p) => {
    try { p.textos = p.textos ? JSON.parse(p.textos) : null } catch { p.textos = null }
    return p
  })
}

publicas.get('/sitio', (req, res) => {
  const a = ajustes()
  res.json({
    ocupadas: ocupadas(),
    promos: promosVisibles(),
    eventos: eventosPublicos(),
    requisitos: q.todos('SELECT texto_es, texto_en FROM requisitos ORDER BY id'),
    capacidad: Number(a.capacidad), checkin: a.checkin, checkout: a.checkout,
    pagoSimulado: simulados(),
    medios: medios(a),
  })
})

function validar(entrada, salida) {
  if (!esFecha(entrada) || !esFecha(salida) || entrada < hoy() || salida <= entrada) return 'fechas'
  if ((Date.parse(salida) - Date.parse(entrada)) / 86_400_000 > 60) return 'fechas'
  if (hayCruce(entrada, salida)) return 'ocupado'
}

// Disponibilidad del chef durante la estadía del huésped: libre, ocupado u otro estado, día por día
publicas.get('/chef/disponibilidad', limite(60, 10), async (req, res) => {
  const { entrada, salida } = req.query
  if (!esFecha(entrada) || !esFecha(salida) || salida <= entrada || (Date.parse(salida) - Date.parse(entrada)) / 86_400_000 > 60) return res.status(400).json({ error: 'fechas' })
  const datos = await disponibilidadChef(entrada, salida)
  if (!datos?.days) return res.json({ disponible: false })
  res.json({ disponible: true, dias: datos.days, avisoDias: datos.minNoticeDays, url: chefUrl })
})

// Reservar lugares en un evento publicado: queda confirmado y se paga en el evento
publicas.post('/eventos/:id/reservar', limite(10, 60), (req, res) => {
  const e = q.uno('SELECT * FROM eventos WHERE id = ? AND publico = 1 AND conflicto = 0 AND fecha >= ?', Number(req.params.id), hoy())
  if (!e || estadiaEnDia(e.fecha)) return res.status(404).json({ error: 'evento' })
  const b = req.body
  const d = { nombre: texto(b.nombre, 80), email: texto(b.email).toLowerCase(), telefono: texto(b.telefono, 40), idioma: texto(b.idioma, 5) }
  const personas = Number(b.personas)
  if (!d.nombre || !esCorreo(d.email) || !d.telefono || !Number.isInteger(personas) || personas < 1 || personas > 20) return res.status(400).json({ error: 'datos' })
  if (q.uno('SELECT 1 FROM inscripciones WHERE evento_id = ? AND email = ?', e.id, d.email)) return res.status(409).json({ error: 'repetida' })
  const libres = lugaresLibres(e)
  if (personas > libres) return res.status(409).json({ error: 'completo', libres })
  q.correr('INSERT INTO inscripciones (evento_id, nombre, email, telefono, personas, idioma) VALUES (?, ?, ?, ?, ?, ?)', e.id, d.nombre, d.email, d.telefono, personas, d.idioma)
  const cuerpo = `${d.nombre}: ${personas} ${personas === 1 ? 'lugar' : 'lugares'} para ${e.titulo || e.tipo} del ${e.fecha}`
  avisar(`Nuevo lugar reservado en un evento`, `${cuerpo}\n${d.email} · ${d.telefono}\nQuedan ${libres - personas} lugares.`)
  notificar({ titulo: 'Lugar reservado en un evento', cuerpo, url: '/panel' }).catch(() => {})
  res.json({ ok: true, libres: libres - personas })
})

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
  const d = { nombre: texto(b.nombre), email: texto(b.email), telefono: texto(b.telefono, 40), pais: texto(b.pais, 2).toUpperCase(), provincia: texto(b.provincia, 40), idioma: texto(b.idioma, 5), notas: texto(b.notas, 1000) }
  const huespedes = Number(b.huespedes)
  const a = ajustes()
  const medio = MEDIOS.includes(b.medio) ? b.medio : 'mercadopago'
  if (!d.nombre || !esCorreo(d.email) || !d.telefono || !/^[A-Z]{2}$/.test(d.pais) || !(huespedes >= 1 && huespedes <= Number(a.capacidad))) {
    return res.status(400).json({ error: 'datos' })
  }
  if (d.pais === 'AR' ? !PROVINCIAS.includes(d.provincia) : (d.provincia = '')) return res.status(400).json({ error: 'datos' })
  if (!medios(a)[medio]) return res.status(400).json({ error: 'medio' })
  const error = validar(b.entrada, b.salida)
  if (error) return res.status(409).json({ error })
  const c = cotizar(b.entrada, b.salida) // el precio siempre se calcula acá
  if (c.noches < c.minimo) return res.status(400).json({ error: 'minimo', minimo: c.minimo })

  const reserva = { id: 0, codigo: codigo(), ...d, entrada: b.entrada, salida: b.salida, huespedes }
  const r = db.prepare(`INSERT INTO reservas (codigo, nombre, email, telefono, pais, provincia, idioma, notas, entrada, salida, huespedes, total_usd, sena_usd, cotizacion, estado, origen, canal)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', 'web', 'web')`)
    .run(reserva.codigo, d.nombre, d.email, d.telefono, d.pais, d.provincia, d.idioma, d.notas, b.entrada, b.salida, huespedes, c.total, c.sena, c.cotizacion)
  reserva.id = Number(r.lastInsertRowid)
  resolverConflictos()
  avisar(`Nueva reserva ${reserva.codigo}`, `${d.nombre} (${d.email}, ${d.telefono})\n${b.entrada} al ${b.salida}, ${huespedes} huéspedes\nTotal USD ${c.total}, seña USD ${c.sena}\nMedio elegido: ${medio}`)
  try {
    res.json({ reserva, detalle: c, pago: await cobrar(reserva, medio, c.senaArs, a) })
  } catch (e) {
    console.error(e.message)
    res.json({ reserva, detalle: c, pago: { medio, sinPagos: true } })
  }
})

// Pagar la seña de una reserva ya cargada (Booking): el código es el que llega en el enlace
const PENDIENTE = "SELECT * FROM reservas WHERE codigo = ? AND estado IN ('pendiente','señada')"
const resumen = (r, a) => ({
  codigo: r.codigo, nombre: r.nombre, entrada: r.entrada, salida: r.salida, estado: r.estado, canal: r.canal, idioma: r.idioma,
  senaUsd: r.sena_usd, senaArs: Math.round(r.sena_usd * r.cotizacion), medios: medios(a),
  pais: r.pais, requierePais: !r.pais,
})

publicas.get('/pagar/:codigo', limite(60, 10), (req, res) => {
  const r = q.uno(PENDIENTE, texto(req.params.codigo, 20))
  r ? res.json(resumen(r, ajustes())) : res.status(404).json({ error: 'noencontrada' })
})

publicas.post('/pagar/:codigo', limite(20, 10), async (req, res) => {
  const a = ajustes()
  const r = q.uno("SELECT * FROM reservas WHERE codigo = ? AND estado = 'pendiente'", texto(req.params.codigo, 20))
  const medio = req.body.medio
  if (!r) return res.status(404).json({ error: 'noencontrada' })
  if (!MEDIOS.includes(medio) || !medios(a)[medio]) return res.status(400).json({ error: 'medio' })
  const vencida = r.canal === 'web' && r.vence_en && r.vence_en < new Date().toISOString().replace('T', ' ').slice(0, 19)
  if (vencida && hayCruce(r.entrada, r.salida, r.id)) return res.status(409).json({ error: 'ocupado' })
  const pais = texto(req.body.pais, 2).toUpperCase()
  const provincia = texto(req.body.provincia, 40)
  if (!r.pais && /^[A-Z]{2}$/.test(pais) && (pais !== 'AR' || PROVINCIAS.includes(provincia))) {
    q.correr('UPDATE reservas SET pais = ?, provincia = ? WHERE id = ?', pais, pais === 'AR' ? provincia : '', r.id)
  }
  try {
    res.json({ pago: await cobrar(r, medio, Math.round(r.sena_usd * r.cotizacion), a) })
  } catch (e) {
    console.error(e.message)
    res.json({ pago: { medio, sinPagos: true } })
  }
})

// El huésped de Booking busca su reserva con el número y el mismo mail que usó en Booking
publicas.post('/booking/buscar', limite(10, 10), (req, res) => {
  const numero = texto(req.body.numero, 40).replace(/\s/g, '').toLowerCase()
  const email = texto(req.body.email, 120).toLowerCase()
  const r = numero && email && q.uno("SELECT codigo FROM reservas WHERE canal = 'booking' AND estado = 'pendiente' AND lower(replace(ref_externa, ' ', '')) = ? AND lower(email) = ?", numero, email)
  if (r) return res.json({ codigo: r.codigo })
  // Si Facundo todavía no la cargó, le llega el aviso con los datos que dejó el huésped
  if (numero && esCorreo(email)) {
    const nombre = texto(req.body.nombre)
    q.correr('INSERT INTO mensajes (nombre, email, telefono, texto) VALUES (?, ?, ?, ?)', nombre || email, email, texto(req.body.telefono, 40),
      `Quiere pagar la seña de su reserva de Booking n° ${texto(req.body.numero, 40)}. Cargala en Reservas > Cargar reserva de Booking para enviarle el enlace de pago.`)
    avisar('Pago de seña de Booking', `${nombre} (${email}) pide pagar la seña de la reserva de Booking n° ${texto(req.body.numero, 40)}.`)
    return res.status(404).json({ error: 'avisado' })
  }
  res.status(404).json({ error: 'noencontrada' })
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

publicas.post('/pagos/payoneer', async (req, res) => {
  if (!payoneer.avisoValido(req.query.t)) return res.sendStatus(400)
  try { await payoneer.procesarAviso(req.body) } catch (e) { console.error('Payoneer:', e.message); return res.sendStatus(500) }
  res.sendStatus(200)
})

// Estadísticas propias, sin cookies ni datos personales: el visitante es un código que cambia cada día
const EVENTOS = new Set(['visita', 'instagram', 'chef_visto', 'chef_web', 'chef_instagram', 'compartir'])
publicas.post('/m', limite(120, 10), (req, res) => {
  res.sendStatus(204)
  const ua = String(req.headers['user-agent'] || '')
  if (!ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget/i.test(ua)) return
  const evento = String(req.body?.e || '')
  if (!EVENTOS.has(evento)) return
  const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
  const visitante = createHash('sha256').update(`${dia}|${req.ip}|${ua}|${process.env.JWT_SECRET || 'local'}`).digest('hex').slice(0, 16)
  const lugar = String(req.body?.l || '').replace(/[^\w-]/g, '').slice(0, 30) || null
  const idioma = String(req.body?.i || '').replace(/[^a-z]/g, '').slice(0, 2) || null
  const origen = ['directo', 'instagram', 'google', 'whatsapp', 'facebook', 'otro'].includes(req.body?.o) ? req.body.o : null
  const equipo = /mobile|android|iphone/i.test(ua) ? 'celular' : 'computadora'
  q.correr('INSERT INTO metricas (dia, evento, lugar, visitante, idioma, origen, equipo) VALUES (?, ?, ?, ?, ?, ?, ?)', dia, evento, lugar, visitante, idioma, origen, equipo)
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
