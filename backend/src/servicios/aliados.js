// Conexión con las otras dos webs del equipo: la del chef (disponibilidad y calendario) y la de DJs (solicitudes para eventos).
// Todo es de servidor a servidor, con una clave compartida que se carga como variable de entorno en Coolify.
import { q } from '../db.js'
import { OCUPA } from '../precios.js'

const CHEF_URL = (process.env.CHEF_URL || 'https://privatechefmendoza.com.ar').replace(/\/$/, '')
const DJ_URL = (process.env.DJ_URL || 'https://sunset-sessions.puma-code.com').replace(/\/$/, '')
export const chefUrl = CHEF_URL
const CLAVE_CHEF = process.env.INTEGRACION_CHEF_CLAVE || ''
const CLAVE_DJ = process.env.INTEGRACION_DJ_CLAVE || ''
const CORTE = 10_000

export const estadoAliados = () => ({ chef: { url: CHEF_URL, clave: !!CLAVE_CHEF }, dj: { url: DJ_URL, clave: !!CLAVE_DJ } })

// ── Chef: disponibilidad pública (no necesita clave) ──
let cacheChef = new Map()
export async function disponibilidadChef(desde, hasta) {
  const k = `${desde}|${hasta}`
  const c = cacheChef.get(k)
  if (c && c.hasta > Date.now()) return c.datos
  try {
    const r = await fetch(`${CHEF_URL}/api/integration/availability?from=${desde}&to=${hasta}`, { signal: AbortSignal.timeout(CORTE) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const datos = await r.json()
    if (cacheChef.size > 50) cacheChef = new Map()
    cacheChef.set(k, { datos, hasta: Date.now() + 120_000 })
    return datos
  } catch (e) {
    console.error('Chef:', e.message)
    return null
  }
}

// ── Chef: estadías y cenas de Terranea (foto completa, reemplaza lo anterior) ──
async function enviar(url, clave, metodo, cuerpo) {
  const r = await fetch(url, { method: metodo, headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; TerraneaSync/1.0; +https://terraneacasarural.com.ar)', 'x-integracion-clave': clave }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(CORTE) })
  if (!r.ok) {
    const tipo = r.headers.get('content-type') || ''
    const intermedio = tipo.includes('text/html') ? ` (html, server ${r.headers.get('server') || '?'})` : ''
    throw Object.assign(new Error(`HTTP ${r.status}${intermedio}`), { status: r.status })
  }
  return r.json().catch(() => ({}))
}
const guardar = (n, v) => q.correr('INSERT OR REPLACE INTO claves VALUES (?, ?)', n, JSON.stringify(v))
export const leerEstado = (n) => { try { return JSON.parse(q.uno('SELECT valor FROM claves WHERE nombre = ?', n)?.valor || 'null') } catch { return null } }

let enCurso = null
export function enviarAlChef() {
  if (!CLAVE_CHEF) return Promise.resolve({ activo: false })
  enCurso ||= (async () => {
    try {
      const estadias = q.todos(`SELECT codigo, entrada, salida, huespedes, canal FROM reservas WHERE ${OCUPA} AND salida >= date('now','-2 days')`)
        .map((r) => ({ code: r.codigo, from: r.entrada, to: r.salida, guests: Number(r.huespedes) || 0, channel: r.canal === 'web' ? 'web' : r.canal === 'externo' ? 'otro' : r.canal || '' }))
      const eventos = q.todos("SELECT id, fecha, hora, tipo, personas, titulo FROM eventos WHERE fecha >= date('now','-2 days')")
        .map((e) => ({ id: e.id, date: e.fecha, time: e.hora || '', type: e.tipo, people: Number(e.personas) || 0, title: e.titulo || '' }))
      await enviar(`${CHEF_URL}/api/integration/terranea`, CLAVE_CHEF, 'POST', { stays: estadias, events: eventos })
      guardar('chef_sync', { en: Date.now(), ok: true, estadias: estadias.length, eventos: eventos.length })
      return { activo: true, ok: true }
    } catch (e) {
      console.error('Chef sync:', e.message)
      guardar('chef_sync', { en: Date.now(), ok: false, error: e.message })
      return { activo: true, ok: false, error: e.message }
    }
  })().finally(() => { enCurso = null })
  return enCurso
}

let temporizador = null
export function programarEnvioChef() {
  if (!CLAVE_CHEF) return
  clearTimeout(temporizador)
  temporizador = setTimeout(() => enviarAlChef().catch(() => {}), 5000)
  temporizador.unref()
}

// ── DJ: un evento que necesita DJ crea (o actualiza) una solicitud con hora, lugar y personas ──
const finMasCuatro = (hora) => {
  const [h, m] = hora.split(':').map(Number)
  return `${String((h + 4) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
export async function sincronizarDJ(evento) {
  if (!CLAVE_DJ) return { activo: false }
  const ref = `terranea-${evento.id}`
  try {
    if (!evento.dj) {
      await enviar(`${DJ_URL}/api/integration/request/${ref}`, CLAVE_DJ, 'DELETE')
      q.correr("UPDATE eventos SET dj_estado = NULL WHERE id = ?", evento.id)
      return { activo: true, ok: true }
    }
    await enviar(`${DJ_URL}/api/integration/request`, CLAVE_DJ, 'POST', {
      ref, date: evento.fecha, start: evento.hora, end: evento.hora_fin || finMasCuatro(evento.hora),
      place: evento.lugar || 'Terranea Casa Rural, tarima de la laguna', people: evento.personas, title: evento.titulo || (evento.tipo === 'chef' ? 'Cena en Terranea' : 'Sunset en Terranea'),
    })
    q.correr("UPDATE eventos SET dj_estado = 'enviado' WHERE id = ?", evento.id)
    return { activo: true, ok: true }
  } catch (e) {
    console.error('DJ sync:', e.message)
    q.correr("UPDATE eventos SET dj_estado = ? WHERE id = ?", e.status === 409 ? 'fecha_ocupada' : 'error', evento.id)
    return { activo: true, ok: false, error: e.status === 409 ? 'fecha_ocupada' : e.message }
  }
}
export async function reintentarDJ() {
  if (!CLAVE_DJ) return
  for (const e of q.todos("SELECT * FROM eventos WHERE dj = 1 AND (dj_estado IS NULL OR dj_estado = 'error') AND fecha >= date('now')")) await sincronizarDJ(e)
}
