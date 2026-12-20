import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'

const carpeta = process.env.DATA_DIR || new URL('../data', import.meta.url).pathname
mkdirSync(carpeta, { recursive: true })
export const db = new DatabaseSync(`${carpeta}/terranea.db`)

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, nombre TEXT, password_hash TEXT NOT NULL, rol TEXT NOT NULL DEFAULT 'propietario');
CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS tarifas (anio INTEGER, mes INTEGER, precio_usd REAL NOT NULL, min_noches INTEGER NOT NULL, PRIMARY KEY (anio, mes));
CREATE TABLE IF NOT EXISTS reservas (id INTEGER PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, nombre TEXT, email TEXT, telefono TEXT, pais TEXT, idioma TEXT,
  entrada TEXT NOT NULL, salida TEXT NOT NULL, huespedes INTEGER, total_usd REAL DEFAULT 0, sena_usd REAL DEFAULT 0, cotizacion REAL DEFAULT 0,
  estado TEXT NOT NULL, origen TEXT NOT NULL, uid TEXT, notas TEXT, creada_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS pagos (id INTEGER PRIMARY KEY, reserva_id INTEGER, proveedor TEXT, referencia TEXT UNIQUE, monto_ars REAL, estado TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS mensajes (id INTEGER PRIMARY KEY, nombre TEXT, email TEXT, telefono TEXT, texto TEXT, respuesta TEXT, estado TEXT DEFAULT 'nuevo', creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS presupuestos (id INTEGER PRIMARY KEY, nombre TEXT, email TEXT, telefono TEXT, items TEXT, total_usd REAL, notas TEXT, valido_hasta TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS promos (id INTEGER PRIMARY KEY, titulo TEXT, texto TEXT, descuento_pct REAL DEFAULT 0, desde TEXT, hasta TEXT, activa INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS requisitos (id INTEGER PRIMARY KEY, texto_es TEXT, texto_en TEXT);
CREATE TABLE IF NOT EXISTS calendarios (id INTEGER PRIMARY KEY, nombre TEXT, url TEXT, ultima_sync TEXT, error TEXT);
CREATE TABLE IF NOT EXISTS eventos (id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, hora TEXT, tipo TEXT NOT NULL, personas INTEGER DEFAULT 0, titulo TEXT, notas TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS inscripciones (id INTEGER PRIMARY KEY, evento_id INTEGER NOT NULL, nombre TEXT, email TEXT, telefono TEXT, personas INTEGER NOT NULL, idioma TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS proveedores (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, rubro TEXT, contacto TEXT, telefono TEXT, email TEXT, notas TEXT, creado_por TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS suscripciones (id INTEGER PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, usuario_id INTEGER, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS metricas (id INTEGER PRIMARY KEY, dia TEXT NOT NULL, evento TEXT NOT NULL, lugar TEXT, visitante TEXT, idioma TEXT, origen TEXT, equipo TEXT, creado TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS metricas_dia ON metricas (dia, evento);
CREATE TABLE IF NOT EXISTS claves (nombre TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sunsets (id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, menu TEXT, maridaje TEXT, publicado INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS zonas (id INTEGER PRIMARY KEY, tipo TEXT, nombre TEXT, puntos TEXT);
CREATE TABLE IF NOT EXISTS lecturas (id INTEGER PRIMARY KEY, vinedo_id TEXT, node_id TEXT, source TEXT, temp_aire REAL, humedad_aire REAL, presion_atm REAL,
  humedad_suelo REAL, temp_suelo REAL, bateria_v REAL, rssi INTEGER, lat REAL, lon REAL, leido_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS gastos (id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, categoria TEXT, descripcion TEXT, monto_ars REAL DEFAULT 0, monto_usd REAL DEFAULT 0, moneda TEXT, cotizacion REAL, foto TEXT, creado_en TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS riego (sector TEXT PRIMARY KEY, abierta INTEGER DEFAULT 0, modo TEXT DEFAULT 'manual', actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP);
`)

export const q = {
  todos: (sql, ...p) => db.prepare(sql).all(...p),
  uno: (sql, ...p) => db.prepare(sql).get(...p),
  correr: (sql, ...p) => db.prepare(sql).run(...p),
}

export const ajustes = () => Object.fromEntries(q.todos('SELECT * FROM ajustes').map((a) => [a.clave, a.valor]))
export const codigo = () => `TR-${randomBytes(5).toString('hex').toUpperCase()}`
export const canalDe = (nombre) => (/booking/i.test(nombre || '') ? 'booking' : /airbnb/i.test(nombre || '') ? 'airbnb' : 'externo')

// Agrega columnas sin tocar los datos que ya existen
function columna(tabla, nombre, definicion) {
  if (!db.prepare(`PRAGMA table_info(${tabla})`).all().some((c) => c.name === nombre)) db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${nombre} ${definicion}`)
}

function migrar() {
  columna('usuarios', 'foto', 'TEXT')
  columna('proveedores', 'whatsapp', 'TEXT')
  for (const n of ['imagen', 'titulo_en', 'texto_en', 'textos']) columna('promos', n, 'TEXT')
  for (const [n, d] of [['canal', 'TEXT'], ['provincia', 'TEXT'], ['medio_pago', 'TEXT'], ['cancelada_por', 'TEXT'],
    ['ref_externa', 'TEXT'], ['vence_en', 'TEXT'], ['vencida_avisada', 'INTEGER DEFAULT 0'], ['devuelto_usd', 'REAL DEFAULT 0']]) columna('reservas', n, d)
  for (const [n, d] of [['dj', 'INTEGER DEFAULT 0'], ['lugar', 'TEXT'], ['hora_fin', 'TEXT'], ['dj_estado', 'TEXT'], ['publico', 'INTEGER DEFAULT 0'], ['cupos', 'INTEGER DEFAULT 0'], ['precio_usd', 'REAL DEFAULT 0'], ['conflicto', 'INTEGER DEFAULT 0'], ['creado_por', 'TEXT']]) columna('eventos', n, d)
  for (const [n, d] of [['monto_usd', 'REAL DEFAULT 0'], ['cotizacion', 'REAL DEFAULT 0'], ['medio', 'TEXT'], ['moneda', 'TEXT']]) columna('pagos', n, d)

  q.correr("UPDATE reservas SET canal = 'web' WHERE canal IS NULL AND origen = 'web'")
  q.correr("UPDATE reservas SET canal = 'manual' WHERE canal IS NULL AND origen = 'manual'")
  for (const r of q.todos("SELECT id, uid FROM reservas WHERE canal IS NULL AND origen = 'externo'")) {
    const cal = q.uno('SELECT nombre FROM calendarios WHERE id = ?', Number(String(r.uid).split(':')[0]))
    q.correr('UPDATE reservas SET canal = ? WHERE id = ?', canalDe(cal?.nombre), r.id)
  }
  // Pagos anteriores: se completa el equivalente en dólares con la cotización de cada reserva
  q.correr(`UPDATE pagos SET monto_usd = ROUND(monto_ars / (SELECT cotizacion FROM reservas r WHERE r.id = pagos.reserva_id), 2),
    cotizacion = (SELECT cotizacion FROM reservas r WHERE r.id = pagos.reserva_id), medio = proveedor, moneda = 'ARS'
    WHERE monto_usd = 0 AND monto_ars > 0 AND EXISTS (SELECT 1 FROM reservas r WHERE r.id = pagos.reserva_id AND r.cotizacion > 0)`)
}
migrar()

function sembrar() {
  // Valores de ejemplo, editables desde el panel
  const iniciales = { precio_base_usd: '150', min_noches: '2', limpieza_usd: '40', sena_pct: '30', cotizacion: '1450', cotizacion_fecha: '',
    checkin: '14:00', checkout: '10:00', capacidad: '7', validez_dias: '7',
    cotizacion_modo: 'auto', cotizacion_fija: '', cotizacion_auto: '',
    transf_usd_alias: '', transf_usd_titular: '', payoneer_email: '', retencion_manual_horas: '12', booking_plazo_min: '30' }
  for (const [k, v] of Object.entries(iniciales)) q.correr('INSERT OR IGNORE INTO ajustes VALUES (?, ?)', k, v)

  if (!q.uno('SELECT 1 FROM tarifas')) {
    const porMes = [180, 180, 170, 170, 135, 130, 135, 135, 150, 150, 160, 180]
    const anio = new Date().getFullYear()
    for (const a of [anio, anio + 1]) porMes.forEach((p, i) => q.correr('INSERT INTO tarifas VALUES (?, ?, ?, 2)', a, i + 1, p))
  }
  if (!q.uno('SELECT 1 FROM requisitos')) {
    for (const [es, en] of [
      ['Documento o pasaporte del titular de la reserva.', 'ID or passport of the booking holder.'],
      ['La reserva se confirma con el pago de la seña.', 'The booking is confirmed once the deposit is paid.'],
    ]) q.correr('INSERT INTO requisitos (texto_es, texto_en) VALUES (?, ?)', es, en)
  }
  for (const s of ['Viñedo', 'Olivar', 'Frutales y huerta', 'Jardines']) q.correr('INSERT OR IGNORE INTO riego (sector) VALUES (?)', s)

  if (!q.uno('SELECT 1 FROM zonas')) {
    // Cuadrado de 6 ha alrededor del pin: es aproximado, se redibuja desde el panel
    const [la, ln, a, b] = [-33.0178017, -68.7336303, 0.0011, 0.0013]
    q.correr("INSERT INTO zonas (tipo, nombre, puntos) VALUES ('Finca', 'Finca Terranea (límite aproximado)', ?)",
      JSON.stringify([[la + a, ln - b], [la + a, ln + b], [la - a, ln + b], [la - a, ln - b]]))
  }

  // La contraseña definida en el entorno vale en cada arranque, así se puede cambiar sin tocar la base
  const fijar = (email, nombre, clave, rol) => q.correr(
    'INSERT INTO usuarios (email, nombre, password_hash, rol) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash',
    email.toLowerCase(), nombre, bcrypt.hashSync(clave, 12), rol)

  // Usuario del estudio: es el único que ve la capa de Maipú y el nodo de AgroTech
  const { PUMA_EMAIL, PUMA_PASSWORD, ADMIN_PASSWORD } = process.env
  if (PUMA_EMAIL && PUMA_PASSWORD) fijar(PUMA_EMAIL, 'Puma Code', PUMA_PASSWORD, 'puma')

  const email = process.env.ADMIN_EMAIL || 'admin@terranea.local'
  if (ADMIN_PASSWORD) fijar(email, 'Administrador', ADMIN_PASSWORD, 'propietario')
  else if (!q.uno("SELECT 1 FROM usuarios WHERE rol = 'propietario'")) {
    const clave = randomBytes(9).toString('base64url')
    fijar(email, 'Administrador', clave, 'propietario')
    console.log(`Usuario del panel creado: ${email}`)
    console.log(`Contraseña generada (guardala, no se vuelve a mostrar): ${clave}`)
  }
}
sembrar()

// Proveedores de eventos y sunsets de la zona de Maipú: se cargan una sola vez; después se editan o se borran desde el panel
function sembrarProveedores() {
  if (q.uno("SELECT 1 FROM claves WHERE nombre = 'proveedores_sembrados'")) return
  const L = [
    ['E.V.J. Group', 'Baños químicos', 'Antártida Argentina 351, Maipú', '5492616730022', '', 'Baños químicos portátiles y módulos VIP para eventos, con desagote en el Gran Mendoza. Datos tomados de su sitio web evjgroup.com.'],
    ['Saniservi', 'Baños químicos', 'Bruno Morón 3433, Coquimbito, Maipú', '5492615687881', '', 'Alquiler de baños químicos para eventos, con servicio de limpieza y mantenimiento. Datos tomados de saniservi.com.'],
    ["Sanit's Cuyo", 'Baños químicos', 'Las Heras y Guaymallén (reparto en el Gran Mendoza)', '5492616796997', '', 'Baños químicos para eventos, con entrega y retiro. Datos tomados de sanitscuyo.com.'],
    ['Makyguchi Sillas Tiffany', 'Mesas y sillas', 'Maipú', '5492613052376', '', 'Alquiler de sillas Tiffany, mobiliario y ambientación. Contacto tomado de su página de Facebook.'],
    ['Banquetes Adamo', 'Mesas y sillas · Equipo de cocina', 'Ozamis 1659, General Gutiérrez, Maipú', '5492616438988', '(0261) 497-2505', 'Alquiler de mesas, sillas, living, vajilla, hornos y calefactores; logística para eventos. Segundo celular 261 691-2255.'],
    ['Gye Banquetes y Living Gabriel', 'Mesas y sillas · Equipo de cocina', 'Usandivaras 833, Maipú', '5492615432933', '(0261) 481-1022', 'Mesas redondas y tablones, sillas, cubresillas, vajilla, hornos y freezers; servicio de banquete hasta 300 personas. Otro celular 261 659-7207.'],
    ['Staff Catering & Servicios', 'Equipo de cocina · Vajilla', 'Loria Oeste 165, Godoy Cruz', '', '(0261) 439-8042', 'Vajilla y equipamiento para fiestas, catering, sonido e iluminación. Teléfono fijo: confirmar por llamada si atienden WhatsApp.'],
    ['El Marquez Eventos', 'Mozos y ayudantes de cocina', 'Adolfo Calle 1910, Guaymallén', '5492615998187', '', 'Catering propio con equipo de cocina y mozos. Contacto tomado de su sitio web elmarquezeventos.com.ar.'],
    ['La Lucía Catering', 'Mozos y ayudantes de cocina', 'Av. Sarmiento 658, Ciudad de Mendoza', '5492615415072', '', 'Catering con staff de cocina y servicio, parrillas en vivo. Consultas por WhatsApp según su sitio lalucia.ar.'],
    ['Newface Personal para Eventos', 'Mozos y ayudantes de cocina', 'Oficina en CABA; personal activo en Mendoza', '5491170500155', '', 'Mozos, bartenders, baristas y sommelier para eventos, con libreta sanitaria y ART. Presupuesto en 24 horas, según newface.com.ar.'],
  ]
  for (const [nombre, rubro, contacto, whatsapp, telefono, notas] of L) {
    q.correr('INSERT INTO proveedores (nombre, rubro, contacto, whatsapp, telefono, notas, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?)', nombre, rubro, contacto, whatsapp, telefono, notas, 'inicial')
  }
  q.correr("INSERT INTO claves VALUES ('proveedores_sembrados', '1')")
}
sembrarProveedores()
