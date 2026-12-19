import { jsPDF } from 'jspdf'
import { logo } from './fotos'
import { usd, ars, fecha } from './api'
import i18n from './i18n'

// Las fuentes del PDF solo cubren el alfabeto latino occidental: el resto sale en inglés
const CON_FUENTE = ['es', 'en', 'pt', 'fr', 'it', 'de', 'nl']

async function cargarLogo() {
  const img = new Image()
  img.src = logo
  await img.decode()
  const lienzo = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
  lienzo.getContext('2d').drawImage(img, 0, 0)
  return { datos: lienzo.toDataURL('image/png'), proporcion: img.height / img.width }
}

// Todos los PDF comparten encabezado y pie con la marca de Terranea
export async function documento(titulo, filas, notas = '') {
  const doc = new jsPDF()
  const marca = await cargarLogo()
  doc.addImage(marca.datos, 'PNG', 15, 10, 32, 32 * marca.proporcion)
  doc.setTextColor(42, 108, 115).setFont('times', 'normal').setFontSize(20).text(titulo, 195, 22, { align: 'right' })
  doc.setTextColor(102).setFont('helvetica', 'normal').setFontSize(9)
  // La dirección abre Google Maps al tocarla
  const direccion = 'Espejo 5683, Russell, Maipú, Mendoza'
  doc.setTextColor(42, 108, 115).textWithLink(direccion, 195 - doc.getTextWidth(direccion), 29, { url: 'https://www.google.com/maps/search/?api=1&query=-33.0178017,-68.7336303' })
  doc.setTextColor(102).text(['info@terraneacasarural.com', '+54 9 261 5708475'], 195, 34, { align: 'right' })
  doc.setDrawColor(71, 164, 173).setLineWidth(0.8).line(15, 45, 195, 45)
  let y = 55
  doc.setFontSize(10.5)
  for (const [a, b] of filas) {
    const izq = doc.splitTextToSize(String(a), 110)
    const der = doc.splitTextToSize(String(b ?? ''), 65)
    const alto = Math.max(izq.length, der.length) * 5 + 3
    if (y + alto > 275) { doc.addPage(); y = 20 }
    doc.setTextColor(51).text(izq, 15, y)
    doc.text(der, 195, y, { align: 'right' })
    doc.setDrawColor(225).setLineWidth(0.2).line(15, y + alto - 5, 195, y + alto - 5)
    y += alto
  }
  if (notas) doc.setTextColor(102).text(doc.splitTextToSize(notas, 180), 15, y + 6)
  doc.setFontSize(8).setTextColor(130).text('Terranea Casa Rural', 105, 290, { align: 'center' })
  return doc
}

export const comprobante = (r, idioma = 'es') => {
  const t = i18n.getFixedT(CON_FUENTE.includes(idioma) ? idioma : 'en')
  const p = (k) => t(`pdf.${k}`)
  return documento(`${p('reserva')} ${r.codigo}`, [
    [p('huesped'), r.nombre], [p('contacto'), `${r.email} ${r.telefono}`],
    [p('llegada'), fecha(r.entrada)], [p('salida'), fecha(r.salida)], [p('huespedes'), r.huespedes],
    [p('total'), usd(r.total_usd)], [p('sena'), `${usd(r.sena_usd)} (${ars(r.sena_usd * r.cotizacion)})`],
    [p('saldo'), usd(r.total_usd - r.sena_usd)], ...(r.estado ? [['Estado', r.estado]] : []),
  ])
}

export const presupuesto = (p) => documento(`Presupuesto ${p.id}`,
  [['Para', `${p.nombre} ${p.email || ''}`], ...p.items.map((i) => [i.detalle, usd(i.monto)]), ['Total', usd(p.total_usd)]],
  `${p.notas || ''}\nVálido hasta el ${fecha(p.valido_hasta)}.`)
