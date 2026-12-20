import express from 'express'
import { existsSync } from 'node:fs'
import { publicas } from './rutas/publicas.js'
import { admin } from './rutas/admin.js'
import { nodo } from './rutas/nodo.js'
import { sincronizar } from './servicios/ical.js'
import { actualizarDolar } from './servicios/dolar.js'
import { q } from './db.js'
import { avisar } from './servicios/correo.js'
import { resolverConflictos } from './servicios/eventos.js'
import { enviarAlChef, programarEnvioChef, reintentarDJ } from './servicios/aliados.js'

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(express.json({ limit: '4mb' }))

// Cualquier cambio en reservas o eventos se le avisa al calendario del chef unos segundos después
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) programarEnvioChef() })
  next()
})
app.use('/api/nodo', nodo)
app.use('/api/admin', admin)
app.use('/api', publicas)
app.use('/api', (req, res) => res.status(404).json({ error: 'No existe' }))

const web = new URL('../../frontend/dist', import.meta.url).pathname
if (existsSync(web)) {
  // La demostración con pagos simulados no debe aparecer en Google; el panel nunca
  app.use((req, res, next) => {
    if (process.env.PAGOS_SIMULADOS === 'true' || req.path.startsWith('/panel')) res.set('X-Robots-Tag', 'noindex')
    next()
  })
  app.use(express.static(web, { extensions: ['html'], redirect: false }))
  app.use('/panel', (req, res) => res.sendFile(`${web}/panel.html`))
  app.use('/pagar', (req, res) => res.set('X-Robots-Tag', 'noindex').sendFile(`${web}/index.html`))
  app.use((req, res) => res.status(404).sendFile(`${web}/index.html`))
}

const puerto = process.env.PORT || 3000
app.listen(puerto, () => console.log(`Terranea en http://localhost:${puerto}`))

sincronizar().finally(programarEnvioChef)
setInterval(() => sincronizar().finally(programarEnvioChef), 30 * 60_000).unref()
setInterval(() => { enviarAlChef().catch(() => {}); reintentarDJ().catch(() => {}) }, 15 * 60_000).unref()

actualizarDolar()
setInterval(actualizarDolar, 60 * 60_000).unref()

// Las reservas de Booking que no pagaron en plazo: se le avisa una sola vez a Facundo, él decide en Booking
setInterval(() => {
  for (const r of q.todos("SELECT * FROM reservas WHERE estado = 'pendiente' AND canal = 'booking' AND vencida_avisada = 0 AND vence_en < datetime('now')")) {
    q.correr('UPDATE reservas SET vencida_avisada = 1 WHERE id = ?', r.id)
    avisar(`Venció el plazo de pago ${r.codigo}`, `${r.nombre} (Booking n° ${r.ref_externa}) no pagó la seña. Entrá al panel para cancelarla o escribirle.`)
  }
}, 60_000).unref()

// Los huéspedes tienen prioridad: si una reserva cae sobre un evento, el evento se oculta y se avisa
setInterval(resolverConflictos, 60_000).unref()
resolverConflictos()
