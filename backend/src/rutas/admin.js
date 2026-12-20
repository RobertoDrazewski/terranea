import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { q, ajustes, codigo } from '../db.js'
import { PROVINCIAS } from '../lugares.js'
import { textos } from '../servicios/textos.js'
import { registrarPago, confirmarPorCorreo } from '../servicios/pagos.js'
import { aplicarCotizacion } from '../servicios/dolar.js'
import { firmar, soloAdmin, limite } from '../auth.js'
import { esFecha, hayCruce, hoy, cotizar } from '../precios.js'
import { enviar, hayCorreo, estadoCorreo, guardarCorreo, desconectarCorreo, probarCorreo } from '../servicios/correo.js'
import { sincronizar, leer as leerIcal } from '../servicios/ical.js'
import { clavePublica, guardarSuscripcion, quitarSuscripcion, notificar } from '../servicios/push.js'
import { sugerirBanner, editarFoto, asesorar, IDIOMAS } from '../servicios/chat.js'
import { nodos } from '../servicios/agrotech.js'
import { pronostico } from '../servicios/clima.js'
import * as payoneer from '../servicios/payoneer.js'
import * as mercadopago from '../servicios/mercadopago.js'
import { motivoNoDisponible, disponibilidadMes, lugaresLibres, resolverConflictos } from '../servicios/eventos.js'
import { enviarAlChef, estadoAliados, leerEstado, sincronizarDJ } from '../servicios/aliados.js'

export const admin = Router()

admin.post('/ingresar', limite(10, 15), (req, res) => {
  const u = q.uno('SELECT * FROM usuarios WHERE email = ?', String(req.body.email || '').toLowerCase())
  if (!u || !bcrypt.compareSync(String(req.body.clave || ''), u.password_hash)) return res.status(401).json({ error: 'Email o contraseña incorrectos.' })
  res.json({ token: firmar(u), nombre: u.nombre, rol: u.rol, foto: u.foto || '' })
})

admin.use(soloAdmin)
const mal = (res, error) => res.status(400).json({ error })

admin.get('/datos', (req, res) => {
  res.json({
    reservas: q.todos(`SELECT r.*, COALESCE((SELECT SUM(monto_usd) FROM pagos p WHERE p.reserva_id = r.id AND p.estado = 'aprobado'), 0) AS pagado_usd
      FROM reservas r ORDER BY entrada DESC`),
    pagos: q.todos('SELECT * FROM pagos ORDER BY id DESC'),
    mensajes: q.todos('SELECT * FROM mensajes ORDER BY id DESC'),
    presupuestos: q.todos('SELECT * FROM presupuestos ORDER BY id DESC').map((p) => ({ ...p, items: JSON.parse(p.items) })),
    tarifas: q.todos('SELECT * FROM tarifas ORDER BY anio, mes'),
    promos: q.todos('SELECT * FROM promos ORDER BY id DESC'),
    requisitos: q.todos('SELECT * FROM requisitos ORDER BY id'),
    calendarios: q.todos('SELECT * FROM calendarios'),
    sunsets: q.todos('SELECT * FROM sunsets ORDER BY fecha'),
    eventos: q.todos("SELECT * FROM eventos WHERE fecha >= date('now','-62 days') ORDER BY fecha, hora").map((e) => ({ ...e, libres: e.publico ? lugaresLibres(e) : null })),
    inscripciones: q.todos('SELECT * FROM inscripciones ORDER BY id DESC'),
    proveedores: q.todos('SELECT * FROM proveedores ORDER BY nombre COLLATE NOCASE'),
    usuarios: q.todos("SELECT id, email, nombre, rol, foto FROM usuarios WHERE rol IN ('propietario', 'admin') OR ? = 'puma'", req.usuario.rol),
    yo: q.uno('SELECT id, email, nombre, rol, foto FROM usuarios WHERE id = ?', req.usuario.id),
    rol: req.usuario.rol,
    zonas: q.todos('SELECT * FROM zonas').map((z) => ({ ...z, puntos: JSON.parse(z.puntos) })),
    lecturas: q.todos('SELECT * FROM lecturas ORDER BY id DESC LIMIT 100'),
    riego: q.todos('SELECT * FROM riego'),
    ajustes: ajustes(),
    payoneer: payoneer.estado(),
    correo: hayCorreo(),
    correoConfig: estadoCorreo(),
    mercadopago: mercadopago.estado(),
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
const MEDIOS = ['mercadopago', 'transferencia_usd', 'payoneer', 'posnet', 'efectivo', 'otro']
// Deja el número listo para wa.me: solo dígitos, con 54 y 9 delante (celulares de Argentina)
const soloWhatsapp = (v) => {
  let n = String(v || '').replace(/\D/g, '').replace(/^00/, '')
  if (!n) return ''
  if (n.startsWith('0')) n = n.slice(1)
  n = n.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2')
  if (n.length === 10) n = `549${n}`
  else if (n.startsWith('54') && !n.startsWith('549') && n.length === 12) n = `549${n.slice(2)}`
  return n.slice(0, 15)
}
const ahora = () => new Date().toISOString().replace('T', ' ').slice(0, 19)

admin.post('/reservas', (req, res) => {
  const b = req.body
  if (!esFecha(b.entrada) || !esFecha(b.salida) || b.salida <= b.entrada) return mal(res, 'Revisá las fechas.')
  if (hayCruce(b.entrada, b.salida)) return mal(res, 'Esas fechas ya están ocupadas.')
  const c = cotizar(b.entrada, b.salida)
  q.correr(`INSERT INTO reservas (codigo, nombre, email, telefono, entrada, salida, huespedes, total_usd, sena_usd, cotizacion, estado, origen, canal)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmada', 'manual', 'manual')`,
    codigo(), b.nombre || 'Bloqueo', b.email || '', b.telefono || '', b.entrada, b.salida, Number(b.huespedes) || 0, c.total, c.sena, c.cotizacion)
  resolverConflictos()
  res.json({ ok: true })
})

const enlacePago = (codigoReserva) => `${process.env.URL_PUBLICA || ''}/pagar/${codigoReserva}`

// Reserva de Booking: Facundo carga los datos del huésped y la web le manda el enlace para pagar la seña
admin.post('/reservas/booking', async (req, res) => {
  const b = req.body
  const idioma = String(b.idioma || 'es').slice(0, 2)
  const sena = Number(b.sena_usd)
  const total = Number(b.total_usd) || 0
  const ref = String(b.ref_externa || '').trim().slice(0, 40)
  if (!esFecha(b.entrada) || !esFecha(b.salida) || b.salida <= b.entrada) return mal(res, 'Revisá las fechas.')
  if (!String(b.nombre || '').trim()) return mal(res, 'Falta el nombre del huésped.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.email || '').trim())) return mal(res, 'Revisá el mail del huésped.')
  if (!ref) return mal(res, 'Falta el número de reserva de Booking.')
  if (!(sena > 0)) return mal(res, 'Escribí cuánto cobra Booking de seña, en dólares.')
  if (q.uno("SELECT 1 FROM reservas WHERE canal = 'booking' AND estado <> 'cancelada' AND origen = 'manual' AND lower(replace(ref_externa, ' ', '')) = ?", ref.replace(/\s/g, '').toLowerCase())) return mal(res, 'Esa reserva de Booking ya está cargada.')
  // El bloqueo que llegó por el calendario de Booking se reemplaza por esta reserva con datos
  q.correr("DELETE FROM reservas WHERE origen = 'externo' AND canal = 'booking' AND entrada = ? AND salida = ?", b.entrada, b.salida)
  if (hayCruce(b.entrada, b.salida)) return mal(res, 'Esas fechas ya están ocupadas por otra reserva.')
  const a = ajustes()
  const cod = codigo()
  const plazo = Math.max(5, Number(a.booking_plazo_min) || 30)
  q.correr(`INSERT INTO reservas (codigo, nombre, email, telefono, pais, provincia, idioma, entrada, salida, huespedes, total_usd, sena_usd, cotizacion, estado, origen, canal, ref_externa, vence_en)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', 'manual', 'booking', ?, datetime('now', ?))`,
    cod, String(b.nombre).trim(), String(b.email).trim(), String(b.telefono || '').trim(), String(b.pais || '').toUpperCase().slice(0, 2), PROVINCIAS.includes(b.provincia) ? b.provincia : '',
    idioma, b.entrada, b.salida, Number(b.huespedes) || 0, total, sena, Number(a.cotizacion), ref, `+${plazo} minutes`)
  const url = enlacePago(cod)
  const t = textos(idioma)
  let enviado = false
  try {
    enviado = await enviar({ to: String(b.email).trim(), subject: t.pagoAsunto, text: t.pagoCuerpo(String(b.nombre).trim(), `${fecha(b.entrada)} - ${fecha(b.salida)}`, url) })
  } catch (e) { console.warn('Correo:', e.message) }
  res.json({ ok: true, codigo: cod, enlace: url, enviado })
})

function actualizar(req, res) {
  const r = q.uno('SELECT * FROM reservas WHERE id = ?', Number(req.params.id))
  const { estado, cancelada_por: por, devuelto_usd: devuelto } = req.body
  if (!r || !ESTADOS.includes(estado)) return mal(res, 'Reserva o estado no válido.')
  if (r.origen === 'externo') return mal(res, 'Esta reserva viene de Airbnb o Booking: se cambia ahí.')
  if (['señada', 'confirmada'].includes(estado) && hayCruce(r.entrada, r.salida, r.id)) return mal(res, 'Esas fechas ya están ocupadas por otra reserva.')
  if (estado === 'cancelada') {
    if (!['cliente', 'terranea'].includes(por)) return mal(res, 'Indicá quién canceló la reserva.')
    const dev = Number(devuelto) || 0
    if (dev < 0 || dev > r.total_usd + 1) return mal(res, 'Revisá el monto devuelto.')
    q.correr('UPDATE reservas SET estado = ?, cancelada_por = ?, devuelto_usd = ? WHERE id = ?', estado, por, dev, r.id)
  } else {
    q.correr(`UPDATE reservas SET estado = ?, cancelada_por = NULL, devuelto_usd = 0${estado === 'pendiente' ? ", vence_en = datetime('now','+30 minutes')" : ''} WHERE id = ?`, estado, r.id)
  }
  res.json({ ok: true })
}
admin.put('/reservas/:id', actualizar)

// Gastos de la finca: internet, tasas, luz, agua... a mano o con foto de la factura
const r2 = (n) => Math.round(n * 100) / 100
admin.get('/gastos', (req, res) => res.json(q.todos('SELECT id, fecha, categoria, descripcion, monto_ars, monto_usd, moneda, cotizacion, foto IS NOT NULL AS tiene_foto FROM gastos ORDER BY fecha DESC, id DESC')))
admin.get('/gastos/:id/foto', (req, res) => {
  const g = q.uno('SELECT foto FROM gastos WHERE id = ?', Number(req.params.id))
  g?.foto ? res.json({ foto: g.foto }) : res.status(404).json({ error: 'Sin foto.' })
})
admin.post('/gastos', (req, res) => {
  const { fecha: f, categoria, descripcion, moneda, foto } = req.body
  const monto = Number(req.body.monto)
  const cot = Number(ajustes().cotizacion)
  if (!esFecha(f)) return mal(res, 'Revisá la fecha.')
  if (!(monto > 0) || !['USD', 'ARS'].includes(moneda)) return mal(res, 'Escribí el monto y elegí la moneda.')
  if (foto && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto) || foto.length > 900_000)) return mal(res, 'La foto no es válida o pesa demasiado.')
  const ars = moneda === 'ARS' ? monto : monto * cot
  const usd = moneda === 'USD' ? monto : monto / cot
  q.correr('INSERT INTO gastos (fecha, categoria, descripcion, monto_ars, monto_usd, moneda, cotizacion, foto) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    f, String(categoria || 'Otros').slice(0, 40), String(descripcion || '').slice(0, 200), r2(ars), r2(usd), moneda, cot, foto || null)
  res.json({ ok: true })
})
admin.delete('/gastos/:id', (req, res) => { q.correr('DELETE FROM gastos WHERE id = ?', Number(req.params.id)); res.json({ ok: true }) })

// Números del negocio en un período: ingresos por canal y moneda, cancelaciones, gastos y de dónde vienen los huéspedes
admin.get('/estadisticas', (req, res) => {
  const desde = esFecha(req.query.desde) ? req.query.desde : '0000-01-01'
  const hasta = esFecha(req.query.hasta) ? req.query.hasta : '9999-12-31'
  const reservas = q.todos('SELECT * FROM reservas WHERE entrada >= ? AND entrada <= ?', desde, hasta)
  const canales = {}
  const canal = (c) => (canales[c] ||= { reservas: 0, noches: 0, total_usd: 0, cobrado_usd: 0, canceladas: 0 })
  const noches = (r) => Math.round((Date.parse(r.salida) - Date.parse(r.entrada)) / 86_400_000)
  const origen = { argentina: {}, mundo: {} }
  let devuelto = 0
  const cancel = { cliente: 0, terranea: 0 }
  for (const r of reservas) {
    const c = canal(r.canal || 'manual')
    if (r.estado === 'cancelada') {
      c.canceladas++
      cancel[r.cancelada_por === 'terranea' ? 'terranea' : 'cliente']++
      devuelto += r.devuelto_usd || 0
      continue
    }
    c.reservas++
    c.noches += noches(r)
    c.total_usd += r.total_usd || 0
    if (r.origen !== 'externo' && r.pais) {
      if (r.pais === 'AR') origen.argentina[r.provincia || 'Sin dato'] = (origen.argentina[r.provincia || 'Sin dato'] || 0) + 1
      else origen.mundo[r.pais] = (origen.mundo[r.pais] || 0) + 1
    }
  }
  const pagos = q.todos(`SELECT p.*, r.canal FROM pagos p JOIN reservas r ON r.id = p.reserva_id WHERE p.estado = 'aprobado' AND substr(p.creado_en, 1, 10) >= ? AND substr(p.creado_en, 1, 10) <= ?`, desde, hasta)
  const monedas = { USD: { recibido: 0, equivalente_usd: 0 }, ARS: { recibido: 0, equivalente_usd: 0 } }
  const medios = {}
  for (const p of pagos) {
    const m = monedas[p.moneda === 'USD' ? 'USD' : 'ARS']
    m.recibido += p.moneda === 'USD' ? p.monto_usd : p.monto_ars
    m.equivalente_usd += p.monto_usd
    medios[p.medio || p.proveedor] = (medios[p.medio || p.proveedor] || 0) + p.monto_usd
    canal(p.canal || 'manual').cobrado_usd += p.monto_usd
  }
  const gastos = q.todos('SELECT categoria, SUM(monto_usd) AS usd, SUM(monto_ars) AS ars FROM gastos WHERE fecha >= ? AND fecha <= ? GROUP BY categoria ORDER BY usd DESC', desde, hasta)
  const gastosUsd = gastos.reduce((s, g) => s + g.usd, 0)
  const cobradoUsd = monedas.USD.equivalente_usd + monedas.ARS.equivalente_usd
  const redondear = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? r2(v) : v)))
  res.json(redondear({
    canales, cancelaciones: cancel, devuelto_usd: devuelto, monedas, medios, origen,
    gastos, gastos_usd: gastosUsd, cobrado_usd: cobradoUsd, ganancia_usd: cobradoUsd - devuelto - gastosUsd,
  }))
})

// Confirmación al huésped con el PDF que arma el panel
admin.post('/reservas/:id/correo', async (req, res) => {
  const r = q.uno('SELECT * FROM reservas WHERE id = ?', Number(req.params.id))
  if (!r || r.origen === 'externo' || r.estado === 'cancelada') return mal(res, 'Esta reserva no admite correo.')
  if (!r.email) return mal(res, 'La reserva no tiene email.')
  const pdf = String(req.body.pdf || '')
  if (pdf.length > 3_000_000) return mal(res, 'El PDF es demasiado grande.')
  try {
    res.json({ enviado: await confirmarPorCorreo(r, pdf || undefined) })
  } catch (e) { mal(res, `No se pudo enviar el correo: ${e.message}`) }
})

// Cobro registrado a mano: transferencia, Payoneer, posnet o efectivo en la finca
admin.post('/reservas/:id/pago', (req, res) => {
  const r = q.uno('SELECT * FROM reservas WHERE id = ?', Number(req.params.id))
  const { medio, moneda } = req.body
  const monto = Number(req.body.monto)
  if (!r || r.estado === 'cancelada' || r.origen === 'externo') return mal(res, 'Esta reserva no admite cobros.')
  if (!MEDIOS.includes(medio) || !['USD', 'ARS'].includes(moneda) || !(monto > 0)) return mal(res, 'Revisá el medio, la moneda y el monto.')
  const montoUsd = moneda === 'USD' ? monto : monto / r.cotizacion
  if (r.estado === 'pendiente' && r.canal === 'web' && hayCruce(r.entrada, r.salida, r.id)) return mal(res, 'Esas fechas ya están ocupadas por otra reserva.')
  registrarPago(r, { proveedor: 'manual', medio, referencia: `MAN-${r.codigo}-${Date.now()}`, montoUsd, montoArs: moneda === 'ARS' ? monto : 0, moneda })
  res.json({ ok: true })
})

// Altas, cambios y bajas de las tablas simples
const TABLAS = {
  promos: ['titulo', 'texto', 'descuento_pct', 'desde', 'hasta', 'activa', 'imagen', 'titulo_en', 'texto_en', 'textos'],
  requisitos: ['texto_es', 'texto_en'],
  calendarios: ['nombre', 'url'],
  sunsets: ['fecha', 'menu', 'maridaje', 'publicado'],
  eventos: ['fecha', 'hora', 'tipo', 'personas', 'titulo', 'notas', 'dj', 'lugar', 'hora_fin', 'publico', 'cupos', 'precio_usd', 'creado_por'],
  proveedores: ['nombre', 'rubro', 'contacto', 'whatsapp', 'telefono', 'email', 'notas', 'creado_por'],
  zonas: ['tipo', 'nombre', 'puntos'],
  presupuestos: ['nombre', 'email', 'telefono', 'items', 'total_usd', 'notas', 'valido_hasta'],
}
const valor = (v) => (v === undefined ? null : typeof v === 'object' && v !== null ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v)

for (const [tabla, campos] of Object.entries(TABLAS)) {
  admin.post(`/${tabla}`, async (req, res) => {
    if (tabla === 'calendarios' && !String(req.body.url).startsWith('https://')) return mal(res, 'El enlace iCal tiene que empezar con https://')
    if (tabla === 'sunsets' && !esFecha(req.body.fecha)) return mal(res, 'Elegí una fecha.')
    if (tabla === 'eventos') {
      const b = req.body
      if (!esFecha(b.fecha)) return mal(res, 'Elegí la fecha del evento.')
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.hora || '')) return mal(res, 'Elegí la hora del evento.')
      if (!['sunset', 'chef'].includes(b.tipo)) return mal(res, 'Elegí si es sunset o chef.')
      b.personas = Number(b.personas)
      if (!Number.isInteger(b.personas) || b.personas < 1 || b.personas > 500) return mal(res, 'Escribí cuántas personas son.')
      b.titulo = String(b.titulo || '').trim().slice(0, 120)
      b.notas = String(b.notas || '').trim().slice(0, 500)
      b.dj = b.dj === true || b.dj === 'on' || b.dj === 1 || b.dj === '1' ? 1 : 0
      b.lugar = String(b.lugar || '').trim().slice(0, 160)
      b.hora_fin = /^([01]\d|2[0-3]):[0-5]\d$/.test(b.hora_fin || '') ? b.hora_fin : ''
      if (b.fecha < hoy()) return mal(res, 'Esa fecha ya pasó.')
      const motivo = await motivoNoDisponible(b.fecha, b.tipo)
      if (motivo) return mal(res, motivo)
      b.publico = b.publico === true || b.publico === 'on' || b.publico === 1 || b.publico === '1' ? 1 : 0
      b.cupos = b.publico ? Number(b.cupos) || b.personas : 0
      if (b.publico && !(Number.isInteger(b.cupos) && b.cupos >= 1 && b.cupos <= 500)) return mal(res, 'Indicá cuántos lugares se pueden reservar.')
      b.precio_usd = Math.max(0, Math.min(10000, Number(b.precio_usd) || 0))
      b.creado_por = req.usuario.email
    }
    if (tabla === 'proveedores') {
      const b = req.body
      b.nombre = String(b.nombre || '').trim().slice(0, 120)
      if (!b.nombre) return mal(res, 'Escribí el nombre del proveedor.')
      for (const c of ['rubro', 'contacto', 'telefono', 'email']) b[c] = String(b[c] || '').trim().slice(0, 120)
      b.notas = String(b.notas || '').trim().slice(0, 1000)
      b.whatsapp = soloWhatsapp(b.whatsapp)
      b.creado_por = req.usuario.email
    }
    if (tabla === 'promos') {
      const b = req.body
      if (!String(b.titulo || '').trim() || !String(b.texto || '').trim()) return mal(res, 'Escribí el título y el texto del banner.')
      if (!(Number(b.descuento_pct) >= 0 && Number(b.descuento_pct) <= 90)) return mal(res, 'El descuento tiene que estar entre 0 y 90.')
      if (!esFecha(b.desde) || !esFecha(b.hasta) || b.hasta < b.desde) return mal(res, 'Revisá las fechas de la promoción.')
      if (b.imagen && (!/^data:image\/(jpeg|png|webp);base64,/.test(b.imagen) || b.imagen.length > 700_000)) return mal(res, 'La imagen es demasiado pesada.')
      b.activa = b.activa ?? 1
      const t = b.textos && typeof b.textos === 'object' ? b.textos : {}
      b.textos = Object.fromEntries(IDIOMAS.filter((l) => t[l]?.titulo?.trim()).map((l) => [l, { titulo: String(t[l].titulo).trim().slice(0, 200), texto: String(t[l].texto || '').trim().slice(0, 300) }]))
      b.titulo_en = b.textos.en?.titulo || null
      b.texto_en = b.textos.en?.texto || null
    }
    const r = q.correr(`INSERT INTO ${tabla} (${campos.join(', ')}) VALUES (${campos.map(() => '?').join(', ')})`, ...campos.map((c) => valor(req.body[c])))
    const id = Number(r.lastInsertRowid)
    if (tabla === 'eventos') {
      const ev = q.uno('SELECT * FROM eventos WHERE id = ?', id)
      return sincronizarDJ(ev).then((dj) => res.json({ id, dj }))
    }
    res.json({ id })
  })
  admin.delete(`/${tabla}/:id`, async (req, res) => {
    const id = Number(req.params.id)
    if (tabla === 'eventos') { const ev = q.uno('SELECT * FROM eventos WHERE id = ?', id); if (ev?.dj) await sincronizarDJ({ ...ev, dj: 0 }) }
    q.correr(`DELETE FROM ${tabla} WHERE id = ?`, id)
    if (tabla === 'calendarios') q.correr("DELETE FROM reservas WHERE origen = 'externo' AND substr(uid, 1, ?) = ?", `${id}:`.length, `${id}:`)
    res.json({ ok: true })
  })
}
admin.get('/eventos/disponibilidad', async (req, res) => {
  const mes = String(req.query.mes || '')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return mal(res, 'Mes no válido.')
  res.json(await disponibilidadMes(mes))
})
admin.put('/proveedores/:id', (req, res) => {
  const b = req.body
  const nombre = String(b.nombre || '').trim().slice(0, 120)
  if (!nombre) return mal(res, 'Escribí el nombre del proveedor.')
  const t = (v, n = 120) => String(v || '').trim().slice(0, n)
  q.correr('UPDATE proveedores SET nombre = ?, rubro = ?, contacto = ?, whatsapp = ?, telefono = ?, email = ?, notas = ? WHERE id = ?', nombre, t(b.rubro), t(b.contacto), soloWhatsapp(b.whatsapp), t(b.telefono), t(b.email), t(b.notas, 1000), Number(req.params.id))
  res.json({ ok: true })
})
admin.delete('/inscripciones/:id', (req, res) => { q.correr('DELETE FROM inscripciones WHERE id = ?', Number(req.params.id)); res.json({ ok: true }) })
admin.get('/aliados', (_req, res) => res.json({ ...estadoAliados(), chef: { ...estadoAliados().chef, ultimo: leerEstado('chef_sync') } }))
admin.post('/aliados/chef/enviar', async (_req, res) => res.json(await enviarAlChef()))
admin.post('/eventos/:id/dj', async (req, res) => {
  const ev = q.uno('SELECT * FROM eventos WHERE id = ?', Number(req.params.id))
  if (!ev) return mal(res, 'No existe el evento.')
  const dj = Number(!!req.body.dj)
  q.correr('UPDATE eventos SET dj = ? WHERE id = ?', dj, ev.id)
  res.json(await sincronizarDJ({ ...ev, dj }))
})
admin.put('/sunsets/:id', (req, res) => {
  q.correr('UPDATE sunsets SET publicado = ? WHERE id = ?', Number(!!req.body.publicado), Number(req.params.id))
  res.json({ ok: true })
})
admin.put('/promos/:id', (req, res) => {
  q.correr('UPDATE promos SET activa = ? WHERE id = ?', Number(!!req.body.activa), Number(req.params.id))
  res.json({ ok: true })
})
admin.post('/banners/sugerir', async (req, res) => {
  try { res.json(await sugerirBanner(req.body || {})) } catch (e) { mal(res, e.message) }
})
admin.post('/banners/foto', async (req, res) => {
  try {
    if (!String(req.body.pedido || '').trim()) return mal(res, 'Contá qué querés agregar a la foto.')
    res.json({ imagen: await editarFoto(req.body.imagen, req.body.pedido) })
  } catch (e) { mal(res, e.message) }
})
admin.post('/asesor', async (req, res) => {
  try { res.json({ texto: await asesorar() }) } catch (e) { mal(res, e.message) }
})

// Avisos en el celular
admin.get('/push/clave', (req, res) => res.json({ clave: clavePublica(), pendientes: q.uno("SELECT (SELECT COUNT(*) FROM reservas WHERE estado = 'pendiente' AND origen <> 'externo') + (SELECT COUNT(*) FROM mensajes WHERE estado = 'nuevo') AS n").n }))
admin.post('/push/suscribir', (req, res) => (guardarSuscripcion(req.body, req.usuario.id) ? res.json({ ok: true }) : mal(res, 'La suscripción no es válida.')))
admin.post('/push/baja', (req, res) => { quitarSuscripcion(String(req.body.endpoint || '')); res.json({ ok: true }) })
admin.post('/push/prueba', async (req, res) => res.json({ enviados: await notificar({ titulo: 'Terranea', cuerpo: 'Los avisos están funcionando en este celular.' }) }))
admin.post('/sincronizar', async (req, res) => { await sincronizar(); res.json({ ok: true }) })

admin.put('/tarifas', (req, res) => {
  const lista = Array.isArray(req.body) ? req.body : [req.body]
  const valida = lista.length > 0 && lista.every(({ anio, mes, precio_usd, min_noches }) => anio >= 2000 && anio <= 2200 && mes >= 1 && mes <= 12 && precio_usd > 0 && min_noches >= 1)
  if (!valida) return mal(res, 'Revisá los precios: tienen que ser números mayores a cero.')
  for (const { anio, mes, precio_usd, min_noches } of lista) {
    q.correr('INSERT INTO tarifas VALUES (?, ?, ?, ?) ON CONFLICT (anio, mes) DO UPDATE SET precio_usd = excluded.precio_usd, min_noches = excluded.min_noches', anio, mes, precio_usd, min_noches)
  }
  res.json({ ok: true })
})
admin.get('/metricas', (req, res) => {
  const dias = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365)
  const desde = new Date(Date.now() - (dias - 1) * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
  const n = (evento, extra = '') => q.uno(`SELECT COUNT(*) AS n FROM metricas WHERE dia >= ? AND evento = ? ${extra}`, desde, evento).n
  const porDia = Object.fromEntries(q.todos("SELECT dia, COUNT(*) AS n FROM metricas WHERE dia >= ? AND evento = 'visita' GROUP BY dia", desde).map((r) => [r.dia, r.n]))
  const serie = []
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
    serie.push({ dia: d, visitas: porDia[d] || 0 })
  }
  const grupo = (col, evento) => q.todos(`SELECT COALESCE(${col}, 'sin dato') AS nombre, COUNT(*) AS n FROM metricas WHERE dia >= ? AND evento = ? GROUP BY 1 ORDER BY n DESC LIMIT 8`, desde, evento)
  res.json({
    dias,
    visitas: n('visita'),
    visitantes: q.uno("SELECT COUNT(DISTINCT dia || visitante) AS n FROM metricas WHERE dia >= ? AND evento = 'visita'", desde).n,
    instagram: n('instagram'),
    chefVisto: n('chef_visto'),
    chefWeb: n('chef_web'),
    chefInstagram: n('chef_instagram'),
    compartido: n('compartir'),
    serie,
    instagramLugares: grupo('lugar', 'instagram'),
    origenes: grupo('origen', 'visita'),
    equipos: grupo('equipo', 'visita'),
    idiomas: grupo('idioma', 'visita'),
    desde: q.uno('SELECT MIN(dia) AS d FROM metricas')?.d || null,
  })
})
admin.put('/mercadopago', (req, res) => {
  const t = String(req.body.token ?? '').trim()
  if (!/^(APP_USR|TEST)-[A-Za-z0-9_-]{20,}$/.test(t)) return mal(res, 'El Access Token tiene que empezar con APP_USR- (o TEST-) y estar completo, sin espacios.')
  mercadopago.guardar(t)
  res.json({ ok: true })
})
admin.post('/mercadopago/probar', limite(10, 5), async (req, res) => res.json(await mercadopago.probar()))
admin.delete('/mercadopago', (req, res) => { mercadopago.desconectar(); res.json({ ok: true }) })
admin.put('/correo', (req, res) => {
  const lim = (v, n) => String(v ?? '').trim().slice(0, n)
  const usuario = lim(req.body.usuario, 120).toLowerCase(), destino = lim(req.body.destino, 120).toLowerCase()
  const clave = lim(req.body.clave, 80).replace(/\s/g, '')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuario)) return mal(res, 'Escribí el correo de Gmail desde el que se mandan los mails.')
  if (destino && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) return mal(res, 'El correo donde recibís los avisos no es válido.')
  if (!clave && !estadoCorreo().conClave) return mal(res, 'Pegá la contraseña de aplicación que te dio Google.')
  guardarCorreo({ usuario, destino, clave })
  res.json({ ok: true })
})
admin.post('/correo/probar', limite(10, 5), async (req, res) => res.json(await probarCorreo()))
admin.delete('/correo', (req, res) => { desconectarCorreo(); res.json({ ok: true }) })

// Comprueba un enlace de calendario antes de conectarlo
admin.post('/calendarios/probar', limite(20, 5), async (req, res) => {
  const url = String(req.body.url || '').trim()
  let host = ''
  try { host = new URL(url).hostname } catch { /* se informa abajo */ }
  if (!url.startsWith('https://') || !host || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return res.json({ ok: false, mensaje: 'El enlace tiene que empezar con https:// y ser el de exportar calendario.' })
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    const texto = await r.text()
    if (!r.ok || !texto.includes('BEGIN:VCALENDAR')) return res.json({ ok: false, mensaje: `Ese enlace no devolvió un calendario (respuesta ${r.status}). Copialo de nuevo desde "Exportar calendario".` })
    const n = leerIcal(texto).filter((e) => e.salida >= hoy()).length
    res.json({ ok: true, mensaje: `Enlace correcto: se leyeron ${n} ${n === 1 ? 'reserva futura' : 'reservas futuras'}.` })
  } catch {
    res.json({ ok: false, mensaje: 'No se pudo abrir el enlace. Revisá que esté completo.' })
  }
})

admin.put('/payoneer', (req, res) => {
  const lim = (v, n) => String(v ?? '').trim().slice(0, n)
  const usuario = lim(req.body.usuario, 120), tienda = lim(req.body.tienda, 120), token = lim(req.body.token, 400)
  if (!usuario || !tienda) return mal(res, 'Completá el usuario de la API y el código de tienda.')
  if (!token && !payoneer.estado().conToken) return mal(res, 'Pegá el token que generaste en Payoneer.')
  if (/\s/.test(usuario + tienda + token)) return mal(res, 'Los datos de Payoneer no llevan espacios. Revisá que se hayan copiado enteros.')
  payoneer.guardar({ usuario, tienda, token, modo: req.body.modo })
  res.json({ ok: true })
})
admin.post('/payoneer/probar', limite(10, 5), async (req, res) => res.json(await payoneer.probar()))
admin.delete('/payoneer', (req, res) => { payoneer.desconectar(); res.json({ ok: true }) })

const EDITABLES = ['limpieza_usd', 'sena_pct', 'cotizacion_modo', 'cotizacion_fija', 'transf_usd_alias', 'transf_usd_titular', 'payoneer_email', 'retencion_manual_horas', 'booking_plazo_min', 'checkin', 'checkout', 'capacidad']
admin.put('/ajustes', (req, res) => {
  const { limpieza_usd: l, sena_pct: sp, cotizacion_modo: modo, cotizacion_fija: fija } = req.body
  if ((l !== undefined && !(Number(l) >= 0)) || (sp !== undefined && !(Number(sp) >= 1 && Number(sp) <= 100))) return mal(res, 'Revisá la limpieza y el porcentaje de seña.')
  if (modo !== undefined && !['auto', 'fija'].includes(modo)) return mal(res, 'Elegí dólar automático o fijo.')
  if (fija !== undefined && fija !== '' && !(Number(fija) >= 100 && Number(fija) <= 100_000)) return mal(res, 'Escribí el valor del dólar en pesos.')
  if ((modo === 'fija' && !(Number(fija ?? ajustes().cotizacion_fija) > 0))) return mal(res, 'Para fijar el dólar escribí su valor.')
  for (const [k, v] of Object.entries(req.body)) if (EDITABLES.includes(k)) q.correr('INSERT INTO ajustes VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', k, String(v))
  aplicarCotizacion()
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

const gestiona = (req) => ['propietario', 'puma'].includes(req.usuario.rol)

// Facundo es el administrador principal: invita a otras personas, que reciben su clave por mail
admin.post('/usuarios', async (req, res) => {
  if (!gestiona(req)) return mal(res, 'Solo el administrador principal puede agregar personas.')
  const email = String(req.body.email || '').trim().toLowerCase()
  const nombre = String(req.body.nombre || '').trim().slice(0, 60)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return mal(res, 'Revisá el email.')
  if (!nombre) return mal(res, 'Escribí el nombre de la persona.')
  const clave = randomBytes(9).toString('base64url')
  try {
    q.correr("INSERT INTO usuarios (email, nombre, password_hash, rol) VALUES (?, ?, ?, 'admin')", email, nombre, bcrypt.hashSync(clave, 12))
  } catch { return mal(res, 'Ese email ya existe.') }
  const panel = `${process.env.URL_PUBLICA || ''}/panel`
  let enviado = false
  try {
    enviado = await enviar({ to: email, subject: 'Acceso al panel de Terranea Casa Rural',
      text: `Hola ${nombre},\n\nYa podés entrar al panel de Terranea Casa Rural.\n\nDirección: ${panel}\nEmail: ${email}\nContraseña: ${clave}\n\nPodés cambiar la contraseña desde tu perfil, arriba a la derecha.` })
  } catch (e) { console.warn('Correo:', e.message) }
  res.json({ ok: true, clave: enviado ? undefined : clave, enviado })
})
admin.delete('/usuarios/:id', (req, res) => {
  if (!gestiona(req)) return mal(res, 'Solo el administrador principal puede quitar personas.')
  if (Number(req.params.id) === req.usuario.id) return mal(res, 'No podés borrar tu propio usuario.')
  q.correr("DELETE FROM usuarios WHERE id = ? AND rol = 'admin'", Number(req.params.id))
  res.json({ ok: true })
})

// Cada persona edita su nombre, su foto y su contraseña
admin.put('/perfil', (req, res) => {
  const u = q.uno('SELECT * FROM usuarios WHERE id = ?', req.usuario.id)
  const { nombre, foto, clave_actual: actual, clave_nueva: nueva } = req.body
  if (!u) return mal(res, 'Usuario no encontrado.')
  if (nombre !== undefined) {
    if (!String(nombre).trim()) return mal(res, 'Escribí tu nombre.')
    q.correr('UPDATE usuarios SET nombre = ? WHERE id = ?', String(nombre).trim().slice(0, 60), u.id)
  }
  if (foto !== undefined) {
    if (foto && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto)) return mal(res, 'La foto no es válida.')
    if (String(foto).length > 400_000) return mal(res, 'La foto es muy pesada.')
    q.correr('UPDATE usuarios SET foto = ? WHERE id = ?', foto || null, u.id)
  }
  if (nueva) {
    if (!bcrypt.compareSync(String(actual || ''), u.password_hash)) return mal(res, 'La contraseña actual no es correcta.')
    if (String(nueva).length < 10) return mal(res, 'La contraseña nueva necesita al menos 10 caracteres.')
    q.correr('UPDATE usuarios SET password_hash = ? WHERE id = ?', bcrypt.hashSync(String(nueva), 12), u.id)
  }
  res.json({ ok: true })
})
export { hoy }
const fecha = (f) => f.split('-').reverse().join('/')
