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
Finca de 6 ha: viñedos (Malbec y blend propios), olivar con aceite propio, frutales, huerta, laguna con muelle, riego automático, agua de pozo y red.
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

// Textos de un banner promocional en los 12 idiomas de la web, a pedido de quien administra (cuenta para el tope diario)
export const IDIOMAS = ['es', 'en', 'pt', 'fr', 'it', 'de', 'nl', 'pl', 'zh', 'ja', 'ko', 'ru']
export async function sugerirBanner({ idea, titulo, texto, ocasion, descuento, desde, hasta }) {
  if (!CLAVE) throw new Error('El asistente no está configurado')
  if (dia !== hoy()) { dia = hoy(); usados = 0 }
  if (usados >= TOPE_DIARIO) throw new Error('Se alcanzó el tope diario del asistente')
  usados++
  const r = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model: MODELO, store: false, max_output_tokens: 3000,
      instructions: `Escribís textos para un banner de Terranea Casa Rural (Maipú, Mendoza): casa rural con viñedo, olivar y laguna.
Tono profesional y cálido, sin exagerar ni inventar servicios ni datos. Título de hasta 6 palabras y texto de hasta 18 palabras.
En español usá trato de usted. Si te dan un título y un texto en español, conservalos tal cual y solo traducilos.
Respondé solo un JSON con una clave por idioma (${IDIOMAS.join(', ')}); cada una es un objeto con "titulo" y "texto".`,
      input: `Ocasión: ${String(ocasion || 'ninguna').slice(0, 80)}. Idea: ${String(idea || '').slice(0, 300)}. Título en español: ${String(titulo || '').slice(0, 120)}. Texto en español: ${String(texto || '').slice(0, 300)}. Descuento: ${Number(descuento) || 0}% solo reservando en la web. Estadías del ${desde || '?'} al ${hasta || '?'}.`,
    }),
  })
  const datos = await r.json()
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${datos.error?.message}`)
  const salida = (datos.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('')
  const json = salida.match(/\{[\s\S]*\}/)?.[0]
  let t
  try { t = json && JSON.parse(json) } catch { t = null }
  if (!t?.es?.titulo || !t?.es?.texto) throw new Error('El asistente no devolvió un texto válido')
  return Object.fromEntries(IDIOMAS.filter((l) => t[l]?.titulo).map((l) => [l, { titulo: String(t[l].titulo).slice(0, 200), texto: String(t[l].texto || '').slice(0, 300) }]))
}

// Edita una foto con IA para sumarle una ambientación (Navidad, Pascua, Día de la Madre...). Usa crédito de OpenAI: tope diario propio.
const TOPE_FOTOS = Number(process.env.BANNER_IA_MAX_DIA || 10)
let diaFotos = ''
let fotos = 0
export async function editarFoto(imagen, pedido) {
  if (!CLAVE) throw new Error('El asistente no está configurado')
  if (diaFotos !== hoy()) { diaFotos = hoy(); fotos = 0 }
  if (fotos >= TOPE_FOTOS) throw new Error('Se alcanzó el tope diario de fotos con IA')
  const m = String(imagen).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/)
  if (!m) throw new Error('La foto no es válida')
  fotos++
  const archivo = new Blob([Buffer.from(m[2], 'base64')], { type: m[1] })
  const prompt = `Edit this photo of a country house with vineyard and olive grove in Mendoza, Argentina. Keep the place, the composition, the lighting and the realism exactly as they are; do not change buildings, plants or the landscape. Only add this, tastefully and realistically: ${String(pedido).slice(0, 400)}. Do not add any text, letters or logos.`
  // Si un modelo fue dado de baja, se prueba el siguiente sin que Facundo vea el error
  const modelos = [...new Set([process.env.OPENAI_IMAGE_MODEL, 'gpt-image-2.5-sunburst', 'gpt-image-2.5-flare', 'gpt-image-2'].filter(Boolean))]
  let datos, ultimo = ''
  for (const modelo of modelos) {
    const form = new FormData()
    form.set('model', modelo)
    form.set('prompt', prompt)
    form.set('size', '1536x1024')
    form.set('n', '1')
    form.set('image', archivo, `foto.${m[1].split('/')[1]}`)
    const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${CLAVE}` }, body: form, signal: AbortSignal.timeout(120_000) })
    const d = await r.json()
    if (r.ok) { datos = d; break }
    ultimo = `OpenAI ${r.status}: ${d.error?.message}`
    if (!(r.status === 400 || r.status === 403 || r.status === 404) || !/model/i.test(d.error?.message || '')) throw new Error(ultimo)
  }
  if (!datos) throw new Error(ultimo)
  const b64 = datos.data?.[0]?.b64_json
  if (!b64) throw new Error('La IA no devolvió la foto')
  return `data:image/png;base64,${b64}`
}

// Consejo de negocio a pedido de quien administra, con los números reales de la finca
export async function asesorar() {
  if (!CLAVE) throw new Error('El asistente no está configurado')
  if (dia !== hoy()) { dia = hoy(); usados = 0 }
  if (usados >= TOPE_DIARIO) throw new Error('Se alcanzó el tope diario del asistente')
  usados++
  const h = hoy()
  const en60 = new Date(Date.parse(h) + 60 * 86_400_000).toISOString().slice(0, 10)
  let ocupadasNoches = 0
  for (let t = Date.parse(h); t < Date.parse(en60); t += 86_400_000) {
    const f = new Date(t).toISOString().slice(0, 10)
    if (ocupadas().some((o) => o.entrada <= f && f < o.salida)) ocupadasNoches++
  }
  const n = (sql, ...p) => q.uno(sql, ...p).n
  const datos = {
    hoy: h,
    ocupacion_proximos_60_dias: `${Math.round((ocupadasNoches / 60) * 100)}%`,
    reservas_web_ultimos_30_dias: n("SELECT COUNT(*) n FROM reservas WHERE canal = 'web' AND creada_en >= date('now','-30 days')"),
    canceladas_ultimos_30_dias: n("SELECT COUNT(*) n FROM reservas WHERE estado = 'cancelada' AND creada_en >= date('now','-30 days')"),
    pendientes_de_pago: n("SELECT COUNT(*) n FROM reservas WHERE estado = 'pendiente' AND origen <> 'externo'"),
    consultas_sin_responder: n("SELECT COUNT(*) n FROM mensajes WHERE estado = 'nuevo'"),
    cobrado_usd_ultimos_30_dias: Math.round(q.uno("SELECT COALESCE(SUM(monto_usd), 0) n FROM pagos WHERE estado = 'aprobado' AND creado_en >= date('now','-30 days')").n),
    eventos_proximos_30_dias: n("SELECT COUNT(*) n FROM eventos WHERE fecha BETWEEN ? AND date(?, '+30 days')", h, h),
    promociones_activas: q.todos('SELECT titulo, descuento_pct, desde, hasta FROM promos WHERE activa = 1 AND hasta >= ?', h),
    tarifas_usd_por_noche: q.todos('SELECT anio, mes, precio_usd, min_noches FROM tarifas WHERE anio * 100 + mes >= ? ORDER BY anio, mes LIMIT 6', Number(h.slice(0, 7).replace('-', ''))),
  }
  const r = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: MODELO, store: false, max_output_tokens: 1200,
      instructions: `Sos el asesor de negocio de Terranea Casa Rural (Maipú, Mendoza): casa rural con viñedo y olivar, reservas por la web, Booking y Airbnb, chef privado y sunsets.
Con los datos que te pasan, dale a quien administra entre 3 y 5 recomendaciones concretas y breves para cuidar la ocupación y los ingresos: precios, promociones solo web, cobros pendientes, consultas sin responder, eventos.
Español rioplatense con trato de usted, texto plano, sin tablas. Usá solo los datos recibidos, no inventes cifras. Si no hay datos suficientes, decilo.`,
      input: JSON.stringify(datos),
    }),
  })
  const respuesta = await r.json()
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${respuesta.error?.message}`)
  const salida = (respuesta.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('').trim()
  if (!salida) throw new Error('El asistente no devolvió texto')
  return salida
}
