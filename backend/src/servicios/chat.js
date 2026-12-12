// Chat de la web. La clave queda en el servidor.
import { q, ajustes } from '../db.js'
import { ocupadas, hoy } from '../precios.js'

const CLAVE = process.env.OPENAI_API_KEY
const MODELO = process.env.OPENAI_MODEL || 'gpt-6-luna'
const TOPE_DIARIO = Number(process.env.CHAT_MAX_DIA || 300)
let dia = ''
let usados = 0

export const hayChat = () => !!CLAVE

const SECCIONES = ['casa', 'recorrido', 'finca', 'eco', 'nosotros', 'servicios', 'vino', 'experiencias', 'ubicacion', 'reservar', 'contacto']

function contexto(mensajes) {
  const a = ajustes()
  const tarifas = q.todos('SELECT anio, mes, precio_usd, min_noches FROM tarifas WHERE anio * 100 + mes >= ? ORDER BY anio, mes', Number(hoy().slice(0, 7).replace('-', '')))
    .map((t) => `${t.anio}-${String(t.mes).padStart(2, '0')}: USD ${t.precio_usd} por noche, mínimo ${t.min_noches}`).join('; ')
  // Solo quien conoce el código ve el estado de su reserva, sin datos personales
  const codigo = mensajes.map((m) => m.texto).join(' ').toUpperCase().match(/TR-[0-9A-F]{10}/)?.[0]
  const reserva = codigo && q.uno('SELECT codigo, entrada, salida, huespedes, estado FROM reservas WHERE codigo = ?', codigo)
  return `Sos el asistente de la web de Terranea Casa Rural. Respondé en el idioma del último mensaje, en texto plano, breve y amable.
Hablá solo de Terranea, su zona y las reservas. Si no sabés algo, decilo y ofrecé WhatsApp +54 9 261 5708475. No inventes datos.
No podés crear, cambiar ni cancelar reservas ni cobrar: para reservar se usa el calendario de la página. No calcules totales: el calendario los muestra exactos.

DATOS
Casa rural de más de 80 años, 135 m2, hasta ${a.capacidad} huéspedes. Tres habitaciones de 16 m2 (una queen, dos twin), sala con chimenea, aire acondicionado, sofá cama y smart TV, baño completo, cocina equipada, comedor, jardines, parrilla, wifi, estacionamiento, desayuno incluido. Chef privado opcional.
Finca de 6 ha: viñedos (Malbec y blend propios), olivar con aceite propio, frutales, huerta, laguna con muelle, riego automático, paneles solares, agua de pozo y red.
Dirección: Espejo 5683, Russell, Maipú, Mendoza. 25 minutos de la ciudad y 40 del aeropuerto MDZ.
Entrada desde ${a.checkin}, salida hasta ${a.checkout}. Limpieza USD ${a.limpieza_usd}. Seña ${a.sena_pct}% con Mercado Pago.
Tarifas: ${tarifas}
Hoy es ${hoy()}. Fechas ocupadas (entrada a salida): ${ocupadas().map((o) => `${o.entrada} a ${o.salida}`).join(', ') || 'ninguna'}.
${codigo ? `Reserva consultada: ${reserva ? JSON.stringify(reserva) : `no existe el código ${codigo}`}` : 'Para consultar una reserva, pedí el código que empieza con TR-.'}

ACCIONES (al final de la respuesta, en una línea aparte, como máximo una de cada una)
[[ir:SECCION]] para llevar al visitante a una parte de la página: ${SECCIONES.join(', ')}.
[[fechas:AAAA-MM-DD:AAAA-MM-DD]] cuando diga llegada y salida y estén libres: las marca en el calendario.`
}

export async function responder(mensajes) {
  if (dia !== hoy()) { dia = hoy(); usados = 0 }
  if (usados >= TOPE_DIARIO) throw new Error('Se alcanzó el tope diario del chat')
  usados++
  const r = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: MODELO, store: false, max_output_tokens: 1500, instructions: contexto(mensajes),
      input: mensajes.map((m) => ({ role: m.rol === 'asistente' ? 'assistant' : 'user', content: m.texto })),
    }),
  })
  const datos = await r.json()
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${datos.error?.message}`)
  const salida = (datos.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('')
  if (!salida) throw new Error('OpenAI no devolvió texto')
  const ir = salida.match(/\[\[ir:(\w+)\]\]/)?.[1]
  const fechas = salida.match(/\[\[fechas:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})\]\]/)
  return {
    texto: salida.replace(/\[\[[^\]]*\]\]/g, '').trim(),
    ir: SECCIONES.includes(ir) ? ir : null,
    fechas: fechas ? { entrada: fechas[1], salida: fechas[2] } : null,
  }
}
