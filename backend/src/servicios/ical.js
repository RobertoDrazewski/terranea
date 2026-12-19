import { q, codigo, canalDe } from '../db.js'
import { ocupadas, hoy } from '../precios.js'

const compacta = (f) => f.replaceAll('-', '')
const larga = (f) => `${f.slice(0, 4)}-${f.slice(4, 6)}-${f.slice(6, 8)}`

export function exportar() {
  const sello = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  // Solo fechas propias: las importadas no se devuelven a su origen
  const propias = q.todos(`SELECT codigo, entrada, salida FROM reservas WHERE estado IN ('señada','confirmada') AND origen <> 'externo' AND salida >= ?`, hoy())
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Terranea//Reservas//ES',
    ...propias.flatMap((r) => ['BEGIN:VEVENT', `UID:${r.codigo}@terranea`, `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${compacta(r.entrada)}`, `DTEND;VALUE=DATE:${compacta(r.salida)}`, 'SUMMARY:Reservado', 'END:VEVENT']),
    'END:VCALENDAR', ''].join('\r\n')
}

export function leer(texto) {
  return texto.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).map((b) => {
    const dato = (re) => b.match(re)?.[1]?.trim()
    const inicio = dato(/\nDTSTART[^:\n]*:(\d{8})/)
    const fin = dato(/\nDTEND[^:\n]*:(\d{8})/)
    return inicio && fin ? { uid: dato(/\nUID:(.+)/) || `${inicio}-${fin}`, entrada: larga(inicio), salida: larga(fin) } : null
  }).filter(Boolean)
}

export async function sincronizar() {
  for (const c of q.todos('SELECT * FROM calendarios')) {
    try {
      const r = await fetch(c.url, { signal: AbortSignal.timeout(15_000) })
      const texto = await r.text()
      if (!r.ok || !texto.includes('BEGIN:VCALENDAR')) throw new Error(`Respuesta no válida (${r.status})`)
      const prefijo = `${c.id}:`
      q.correr("DELETE FROM reservas WHERE origen = 'externo' AND substr(uid, 1, ?) = ?", prefijo.length, prefijo)
      const canal = canalDe(c.nombre)
      for (const e of leer(texto).filter((e) => e.salida >= hoy())) {
        // Si Facundo ya cargó esa reserva con los datos del huésped, no se duplica el bloqueo
        const cargada = q.uno("SELECT 1 FROM reservas WHERE origen = 'manual' AND canal = ? AND estado <> 'cancelada' AND entrada = ? AND salida = ?", canal, e.entrada, e.salida)
        if (cargada) continue
        q.correr(`INSERT INTO reservas (codigo, nombre, entrada, salida, estado, origen, canal, uid) VALUES (?, ?, ?, ?, 'confirmada', 'externo', ?, ?)`,
          codigo(), c.nombre, e.entrada, e.salida, canal, prefijo + e.uid)
      }
      q.correr('UPDATE calendarios SET ultima_sync = CURRENT_TIMESTAMP, error = NULL WHERE id = ?', c.id)
    } catch (e) {
      q.correr('UPDATE calendarios SET error = ? WHERE id = ?', e.message, c.id)
    }
  }
}
export { ocupadas }
