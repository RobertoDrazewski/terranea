// Mismo formato de lectura que los nodos de campo (Heltec)
import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'
import { q } from '../db.js'

export const nodo = Router()

nodo.use((req, res, next) => {
  const a = Buffer.from(String(req.headers['x-nodo-clave'] || ''))
  const b = Buffer.from(process.env.NODO_CLAVE || '')
  if (!b.length || a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: 'Nodo no autorizado' })
  next()
})

const CAMPOS = ['temp_aire', 'humedad_aire', 'presion_atm', 'humedad_suelo', 'temp_suelo', 'bateria_v', 'rssi', 'lat', 'lon']

nodo.post('/lecturas', (req, res) => {
  const b = req.body
  const valores = CAMPOS.map((c) => (Number.isFinite(b[c]) ? b[c] : null))
  if (!b.vinedo_id || valores[0] === null) return res.status(400).json({ error: 'Faltan vinedo_id o temp_aire' })
  q.correr(`INSERT INTO lecturas (vinedo_id, node_id, source, ${CAMPOS.join(', ')}) VALUES (?, ?, 'hardware', ${CAMPOS.map(() => '?').join(', ')})`,
    String(b.vinedo_id).slice(0, 64), String(b.node_id || '').slice(0, 64), ...valores)
  res.status(201).json({ ok: true })
})

nodo.get('/riego', (req, res) => res.json(q.todos('SELECT sector, abierta, modo FROM riego')))
