import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Eye, EyeOff, Languages, Megaphone, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { foto } from '../fotos'
import { fecha } from '../api'
import { SOLO_WEB } from '../promos'
import { IDIOMAS, OCASIONES, proximas } from './ocasiones'

const FORMATOS = [['web', 'Web', 1200, 500], ['post', 'Instagram', 1080, 1080], ['historia', 'Historia', 1080, 1920]]
const PREFERIDAS = ['vinedo', 'olivar', 'vino', 'aceite-1', 'laguna', 'sunset', 'casa', 'uvas', 'chef', 'espejo', 'porton', 'proc-vendimia', 'desayuno', 'q-vinedo', 'v-vinedo-cielo', 'v-olivar-sendero', 'v-laguna-orilla', 'v-parra-uvas', 'v-pradera-laguna']
const nombreIdioma = (l) => { try { const n = new Intl.DisplayNames(['es'], { type: 'language' }).of(l); return n[0].toUpperCase() + n.slice(1) } catch { return l } }
const cjk = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/

const cargarImagen = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src })
const grande = (n) => foto(`h-${n}`) || foto(n)

// Números repetibles para que la decoración no cambie en cada dibujo
const azar = (semilla) => { let s = semilla; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 } }

function decorar(c, w, h, tipo) {
  const r = azar(7)
  const lienzo = c
  if (tipo === 'nieve') {
    lienzo.fillStyle = 'rgba(255,255,255,.85)'
    for (let i = 0; i < 90; i++) { lienzo.beginPath(); lienzo.arc(r() * w, r() * h, 2 + r() * 5, 0, 7); lienzo.fill() }
  } else if (tipo === 'confeti') {
    const col = ['#f2c14e', '#e4572e', '#5fa8d3', '#7bb274', '#ffffff', '#c06c84']
    for (let i = 0; i < 70; i++) { lienzo.save(); lienzo.translate(r() * w, r() * h); lienzo.rotate(r() * 6); lienzo.fillStyle = col[i % col.length]; lienzo.fillRect(0, 0, 8 + r() * 10, 4 + r() * 5); lienzo.restore() }
  } else if (tipo === 'corazones') {
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, s = 10 + r() * 22
      lienzo.save(); lienzo.translate(x, y); lienzo.rotate((r() - .5) * .8); lienzo.fillStyle = `rgba(${200 + r() * 40 | 0},50,80,.8)`
      lienzo.beginPath(); lienzo.moveTo(0, s * .3); lienzo.bezierCurveTo(-s, -s * .5, -s * .3, -s, 0, -s * .35); lienzo.bezierCurveTo(s * .3, -s, s, -s * .5, 0, s * .3); lienzo.fill(); lienzo.restore()
    }
  } else if (tipo === 'flores') {
    const col = ['#f4a6c0', '#ffffff', '#c9a7e8', '#f7d774']
    for (let i = 0; i < 28; i++) {
      const x = r() * w, y = h * (.45 + r() * .55), s = 8 + r() * 14
      lienzo.fillStyle = col[i % col.length]
      for (let p = 0; p < 6; p++) { lienzo.beginPath(); lienzo.ellipse(x + Math.cos(p * 1.047) * s, y + Math.sin(p * 1.047) * s, s * .8, s * .55, p * 1.047, 0, 7); lienzo.fill() }
      lienzo.fillStyle = '#f7b538'; lienzo.beginPath(); lienzo.arc(x, y, s * .5, 0, 7); lienzo.fill()
    }
  } else if (tipo === 'huevos') {
    const col = ['#f7c8d9', '#bfe3c0', '#fbe29a', '#b9d6f2', '#d9c2ee']
    for (let i = 0; i < 9; i++) {
      const x = w * (.05 + r() * .9), y = h * (.78 + r() * .2), s = 16 + r() * 14
      lienzo.fillStyle = col[i % col.length]; lienzo.beginPath(); lienzo.ellipse(x, y, s * .75, s, 0, 0, 7); lienzo.fill()
      lienzo.strokeStyle = 'rgba(255,255,255,.8)'; lienzo.lineWidth = 3; lienzo.beginPath(); lienzo.moveTo(x - s * .7, y); lienzo.quadraticCurveTo(x, y + s * .25, x + s * .7, y); lienzo.stroke()
    }
  } else if (tipo === 'luces') {
    const col = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2']
    lienzo.strokeStyle = 'rgba(0,0,0,.55)'; lienzo.lineWidth = 2; lienzo.beginPath()
    for (let x = 0; x <= w; x += 8) lienzo[x ? 'lineTo' : 'moveTo'](x, 18 + Math.sin(x / w * Math.PI * 4) * 14)
    lienzo.stroke()
    for (let x = 30, i = 0; x < w; x += 54, i++) {
      const y = 18 + Math.sin(x / w * Math.PI * 4) * 14 + 12
      const g = lienzo.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, col[i % 4]); g.addColorStop(1, 'rgba(255,255,255,0)')
      lienzo.fillStyle = g; lienzo.beginPath(); lienzo.arc(x, y, 26, 0, 7); lienzo.fill()
      lienzo.fillStyle = col[i % 4]; lienzo.beginPath(); lienzo.arc(x, y, 7, 0, 7); lienzo.fill()
    }
  } else if (tipo === 'uvas') {
    for (let i = 0; i < 40; i++) { const x = w * (.02 + r() * .2) + (i % 2) * 8, y = h * .04 + (i / 40) * h * .22; lienzo.fillStyle = `rgba(${70 + r() * 30 | 0},30,${110 + r() * 40 | 0},.9)`; lienzo.beginPath(); lienzo.arc(x, y + r() * 10, 9 + r() * 4, 0, 7); lienzo.fill() }
  } else if (tipo === 'patrio') {
    const f = Math.max(8, h * .035)
    lienzo.fillStyle = '#74acdf'; lienzo.fillRect(0, 0, w, f)
    lienzo.fillStyle = '#ffffff'; lienzo.fillRect(0, f, w, f)
    lienzo.fillStyle = '#74acdf'; lienzo.fillRect(0, f * 2, w, f)
    lienzo.fillStyle = '#f6b40e'; lienzo.beginPath(); lienzo.arc(w / 2, f * 1.5, f * .45, 0, 7); lienzo.fill()
  }
}

function envolver(c, texto, x, y, ancho, alto) {
  const unidades = cjk.test(texto) ? [...texto] : texto.split(/(\s+)/)
  const lineas = []
  let linea = ''
  for (const u of unidades) {
    if (c.measureText(linea + u).width > ancho && linea.trim()) { lineas.push(linea.trim()); linea = u.trimStart() } else linea += u
  }
  if (linea.trim()) lineas.push(linea.trim())
  lineas.forEach((l, i) => c.fillText(l, x, y + i * alto))
  return lineas.length
}

function dibujar(canvas, img, { w, h, titulo, texto, pct, deco, sinTexto, lang }) {
  canvas.width = w; canvas.height = h
  const c = canvas.getContext('2d')
  c.fillStyle = '#3d3d32'; c.fillRect(0, 0, w, h)
  if (img) {
    const k = Math.max(w / img.width, h / img.height)
    c.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k)
  }
  if (deco && deco !== 'sobrio') decorar(c, w, h, deco)
  if (sinTexto) return
  const g = c.createLinearGradient(0, h * (w > h ? .35 : .5), 0, h)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)')
  c.fillStyle = g; c.fillRect(0, 0, w, h)
  const fam = getComputedStyle(document.body).getPropertyValue('--titulo').trim() || 'Georgia, serif'
  const sans = getComputedStyle(document.body).getPropertyValue('--texto').trim() || 'sans-serif'
  const u = Math.min(w, h * (w > h ? 1.9 : 1))
  const margen = u * .06, ancho = w - margen * 2 - (w > h ? w * .28 : 0)
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = u * .012
  const tam = u * (w > h ? .075 : .085), tam2 = u * .034
  c.font = `300 ${tam}px ${fam}, 'Noto Sans CJK JP', sans-serif`
  const lt = Math.max(1, Math.min(3, envolverCuenta(c, titulo, ancho)))
  const altoTexto = (texto ? Math.min(3, envolverCuenta((c.font = `400 ${tam2}px ${sans}, 'Noto Sans CJK JP', sans-serif`, c), texto, ancho)) : 0) * tam2 * 1.35
  let y = h - margen - altoTexto - (texto ? tam2 * .6 : 0) - (lt - 1) * tam * 1.12
  c.font = `300 ${tam}px ${fam}, 'Noto Sans CJK JP', sans-serif`
  envolver(c, titulo, margen, y, ancho, tam * 1.12)
  if (texto) { c.font = `400 ${tam2}px ${sans}, 'Noto Sans CJK JP', sans-serif`; envolver(c, texto, margen, y + (lt - 1) * tam * 1.12 + tam2 * 1.7, ancho, tam2 * 1.35) }
  c.shadowBlur = 0
  c.font = `500 ${u * .026}px ${sans}, 'Noto Sans CJK JP', sans-serif`; c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.9)'
  c.fillText('Terranea Casa Rural · Maipú, Mendoza', w - margen, h - margen * .6)
  c.textAlign = 'left'
  if (pct > 0) {
    const r = u * .115, cx = w - margen - r, cy = margen + r + (deco === 'patrio' ? h * .06 : 0)
    c.fillStyle = '#5f5f4e'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill()
    c.strokeStyle = '#fff'; c.lineWidth = u * .004; c.beginPath(); c.arc(cx, cy, r * .9, 0, 7); c.stroke()
    c.fillStyle = '#fff'; c.textAlign = 'center'
    c.font = `600 ${r * .72}px ${sans}, sans-serif`; c.fillText(`-${pct}%`, cx, cy + r * .12)
    c.font = `500 ${r * .24}px ${sans}, 'Noto Sans CJK JP', sans-serif`; c.fillText(SOLO_WEB[lang] || SOLO_WEB.es, cx, cy + r * .5, r * 1.6)
    c.textAlign = 'left'
  }
}
function envolverCuenta(c, texto, ancho) {
  const unidades = cjk.test(texto) ? [...texto] : texto.split(/(\s+)/)
  let n = 1, linea = ''
  for (const u of unidades) { if (c.measureText(linea + u).width > ancho && linea.trim()) { n++; linea = u.trimStart() } else linea += u }
  return n
}

const hoyAr = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' })
const vacio = () => Object.fromEntries(IDIOMAS.map((l) => [l, { titulo: '', texto: '' }]))

export default function Banners({ datos, pedir, token, api, setError }) {
  const hoy = hoyAr()
  const lista = useMemo(() => proximas(hoy), [hoy])
  const [ocasion, setOcasion] = useState('')
  const [fotoId, setFotoId] = useState('vinedo')
  const [editada, setEditada] = useState(null)
  const [pct, setPct] = useState(0)
  const [desde, setDesde] = useState(hoy)
  const [hasta, setHasta] = useState(hoy)
  const [textos, setTextos] = useState(vacio)
  const [lang, setLang] = useState('es')
  const [deco, setDeco] = useState(true)
  const [pedidoIA, setPedidoIA] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [aviso, setAviso] = useState('')
  const lienzo = useRef(null)
  const fotos = useMemo(() => PREFERIDAS.filter((n) => foto(n)), [])
  const oc = OCASIONES.find((o) => o.id === ocasion)
  const t = textos[lang] || { titulo: '', texto: '' }
  const tipoDeco = deco && oc ? oc.deco : null

  const elegirOcasion = (id) => {
    setOcasion(id); setEditada(null); setAviso('')
    const o = OCASIONES.find((x) => x.id === id)
    if (!o) return
    const p = lista.find((x) => x.id === id)
    setHasta(p.proxima); setDesde(hoy > p.proxima ? p.proxima : hoy)
    setPedidoIA(o.ia)
    setTextos((prev) => Object.fromEntries(IDIOMAS.map((l) => [l, { titulo: o.saludos[l], texto: prev[l]?.texto && !prev[l].auto ? prev[l].texto : '' }])))
  }

  const imagenBase = useCallback(() => cargarImagen(editada || grande(fotoId)), [editada, fotoId])
  useEffect(() => {
    let vivo = true
    ;(async () => {
      await document.fonts?.ready
      const img = await imagenBase().catch(() => null)
      if (vivo && lienzo.current) dibujar(lienzo.current, img, { w: 1200, h: 500, titulo: t.titulo || '…', texto: t.texto, pct: Number(pct) || 0, deco: tipoDeco, lang })
    })()
    return () => { vivo = false }
  }, [imagenBase, t.titulo, t.texto, pct, tipoDeco, lang])

  const campoTexto = (l, k, v) => setTextos((p) => ({ ...p, [l]: { ...p[l], [k]: v } }))

  const sugerir = async () => {
    setError(''); setOcupado('texto')
    try {
      const r = await api('/admin/banners/sugerir', { metodo: 'POST', token, cuerpo: { idea: oc?.nombre || '', ocasion: oc?.nombre, titulo: textos.es.titulo, texto: textos.es.texto, descuento: pct, desde, hasta } })
      setTextos((p) => Object.fromEntries(IDIOMAS.map((l) => [l, r[l] ? { titulo: r[l].titulo, texto: r[l].texto } : p[l]])))
      setAviso('Listo: el texto está escrito y traducido a los 12 idiomas.')
    } catch (e) { setError(e.message) }
    setOcupado('')
  }

  const ambientar = async () => {
    if (!window.confirm('Editar la foto con IA usa crédito de OpenAI (unos centavos de dólar por foto). ¿Seguimos?')) return
    setError(''); setOcupado('foto')
    try {
      const base = document.createElement('canvas')
      const img = await cargarImagen(editada || grande(fotoId))
      const k = Math.min(1, 1536 / img.width)
      base.width = img.width * k; base.height = img.height * k
      base.getContext('2d').drawImage(img, 0, 0, base.width, base.height)
      const r = await api('/admin/banners/foto', { metodo: 'POST', token, cuerpo: { imagen: base.toDataURL('image/jpeg', 0.85), pedido: pedidoIA } })
      setEditada(r.imagen); setDeco(false)
      setAviso('La foto quedó ambientada con IA.')
    } catch (e) { setError(e.message) }
    setOcupado('')
  }

  const descargar = async ([id, , w, h]) => {
    const c = document.createElement('canvas')
    dibujar(c, await imagenBase(), { w, h, titulo: t.titulo, texto: t.texto, pct: Number(pct) || 0, deco: tipoDeco, lang })
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png'); a.download = `terranea-${ocasion || 'banner'}-${lang}-${id}.png`; a.click()
  }

  const publicar = async (e) => {
    e.preventDefault()
    setError(''); setAviso('')
    if (!textos.es.titulo.trim() || !textos.es.texto.trim()) return setError('Escribí el título y el texto en español.')
    const c = document.createElement('canvas')
    dibujar(c, await imagenBase(), { w: 1200, h: 500, deco: tipoDeco, sinTexto: true })
    let imagen = c.toDataURL('image/jpeg', 0.8)
    if (imagen.length > 650_000) imagen = c.toDataURL('image/jpeg', 0.6)
    const ok = await pedir('/admin/promos', 'POST', {
      titulo: textos.es.titulo, texto: textos.es.texto, descuento_pct: Number(pct) || 0, desde, hasta, activa: 1, imagen,
      textos: Object.fromEntries(IDIOMAS.filter((l) => textos[l].titulo.trim()).map((l) => [l, textos[l]])),
    })
    if (ok) setAviso('Banner publicado en la web. Cambia solo según el idioma que elija cada visitante.')
  }

  const estado = (p) => (p.hasta < hoy ? 'Vencido' : p.activa ? 'Publicado' : 'Pausado')
  return (
    <div className="pantalla banners">
      <div className="pantalla-cabeza">
        <h2>BANNERS</h2>
        <div className="chips-ocasion" role="list">
          {lista.slice(0, 8).map((o) => <button key={o.id} role="listitem" type="button" className={ocasion === o.id ? 'activo' : ''} onClick={() => elegirOcasion(o.id)}>{o.nombre}<small>{fecha(o.proxima).slice(0, 5)}</small></button>)}
        </div>
      </div>
      {aviso && <p className="bienvenida" role="status">{aviso}</p>}
      <div className="banners-cuerpo">
        <form className="tarjeta banners-form" onSubmit={publicar}>
          <label>Ocasión
            <select value={ocasion} onChange={(e) => elegirOcasion(e.target.value)}>
              <option value="">Sin ocasión</option>
              {lista.map((o) => <option key={o.id} value={o.id}>{o.nombre} · {fecha(o.proxima)}</option>)}
            </select>
          </label>
          <div className="dos">
            <label>Descuento solo web (%)<input type="number" min="0" max="90" step="1" inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} /></label>
            <label>Idioma que ves<select value={lang} onChange={(e) => setLang(e.target.value)}>{IDIOMAS.map((l) => <option key={l} value={l}>{nombreIdioma(l)}</option>)}</select></label>
          </div>
          <div className="dos">
            <label>Estadías desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} required /></label>
            <label>Estadías hasta<input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} required /></label>
          </div>
          <label>Título ({nombreIdioma(lang)})<input value={t.titulo} onChange={(e) => campoTexto(lang, 'titulo', e.target.value)} maxLength={80} required={lang === 'es'} /></label>
          <label>Texto ({nombreIdioma(lang)})<input value={t.texto} onChange={(e) => campoTexto(lang, 'texto', e.target.value)} maxLength={160} required={lang === 'es'} /></label>
          <button type="button" className="boton borde" onClick={sugerir} disabled={!!ocupado}><Languages size={20} />{ocupado === 'texto' ? 'Escribiendo…' : 'Escribir y traducir con IA'}</button>
          <button className="boton grande"><Megaphone size={22} />Publicar en la web</button>
        </form>

        <div className="banners-centro">
          <canvas ref={lienzo} className="banner-prev" role="img" aria-label="Vista previa del banner" />
          <div className="tira-fotos" role="list">
            {fotos.map((n) => <button key={n} role="listitem" type="button" className={!editada && fotoId === n ? 'activo' : ''} onClick={() => { setFotoId(n); setEditada(null) }}><img src={foto(n)} alt="" loading="lazy" /></button>)}
          </div>
          <div className="ia-foto">
            <label>Qué agregarle a la foto (en inglés, para la IA)<input value={pedidoIA} onChange={(e) => setPedidoIA(e.target.value)} placeholder="Elegí una ocasión o escribí lo que querés agregar" /></label>
            <button type="button" className="boton borde" onClick={ambientar} disabled={!!ocupado || !pedidoIA.trim()}><Wand2 size={20} />{ocupado === 'foto' ? 'Editando…' : 'Ambientar foto con IA'}</button>
            {editada && <button type="button" className="enlace" onClick={() => setEditada(null)}>Volver a la foto original</button>}
            {oc && oc.deco !== 'sobrio' && <label className="check"><input type="checkbox" checked={deco} onChange={(e) => setDeco(e.target.checked)} />Decoración de la ocasión (sin costo)</label>}
          </div>
          <div className="descargas">
            {FORMATOS.map((f) => <button key={f[0]} type="button" className="boton borde chico" onClick={() => descargar(f)}><Download size={18} />{f[1]}</button>)}
          </div>
        </div>

        <aside className="banners-lista">
          <h3>Publicados</h3>
          {datos.promos.length === 0 && <p className="vacio">Todavía no hay banners.</p>}
          <ul className="reservas">
            {datos.promos.map((p) => (
              <li key={p.id} className="tarjeta promo-item">
                {p.imagen ? <img src={p.imagen} alt="" /> : <Sparkles size={28} />}
                <div>
                  <strong>{p.titulo}</strong>
                  <p>{p.descuento_pct > 0 ? `${p.descuento_pct}% solo web · ` : ''}{fecha(p.desde)} al {fecha(p.hasta)}</p>
                  <p><b>{estado(p)}</b></p>
                  <div className="acciones-reserva">
                    {p.hasta >= hoy && <button className="enlace" onClick={() => pedir(`/admin/promos/${p.id}`, 'PUT', { activa: !p.activa })}>{p.activa ? <><EyeOff size={18} />Pausar</> : <><Eye size={18} />Publicar</>}</button>}
                    <button className="enlace" onClick={() => window.confirm('¿Borrar este banner?') && pedir(`/admin/promos/${p.id}`, 'DELETE')}><Trash2 size={18} />Borrar</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}
