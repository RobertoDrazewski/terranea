import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { BatteryMedium, CloudSun, Droplets, Gauge, MapPin, Radio, Save, Sprout, Thermometer, Trash2, Undo2 } from 'lucide-react'
import { fecha } from '../api'

const CENTRO = [-33.0178017, -68.7336303]
const COLORES = { 'Viñedo': '#8e3b63', Olivar: '#6d7f2c', Frutales: '#d77a22', Huerta: '#3f8f4f', Laguna: '#2f7fb8', Casa: '#e8590c', Platea: '#666666', Finca: '#22d3ee' }
const COLOR_MAIPU = '#f59f00'

export default function Finca({ datos, pedir, token, api }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const capas = useRef(null)
  const [puntos, setPuntos] = useState([])
  const [tipo, setTipo] = useState('Viñedo')
  const [nombre, setNombre] = useState('')
  const [clima, setClima] = useState(null)
  const [nodos, setNodos] = useState([])
  const [errorNodos, setErrorNodos] = useState('')
  const capaMaipu = useRef(null)
  const puma = datos.rol === 'puma'

  useEffect(() => {
    const m = L.map(caja.current).setView(CENTRO, 17)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics' }).addTo(m)
    capas.current = L.layerGroup().addTo(m)
    capaMaipu.current = L.layerGroup()
    if (puma) {
      capaMaipu.current.addTo(m)
      L.control.layers(null, { 'Finca Terranea': capas.current, 'Zona Maipú y nodo': capaMaipu.current }, { collapsed: false }).addTo(m)
    }
    m.on('click', (e) => setPuntos((p) => [...p, [e.latlng.lat, e.latlng.lng]]))
    mapa.current = m
    api('/admin/clima', { token }).then(setClima).catch(() => setClima([]))
    return () => m.remove()
  }, [api, token, puma])

  useEffect(() => {
    if (!puma) return
    const traer = () => api('/admin/nodos', { token }).then((n) => { setNodos(n); setErrorNodos('') }).catch((e) => setErrorNodos(e.message))
    traer()
    const cada = setInterval(traer, 20000)
    return () => clearInterval(cada)
  }, [api, token, puma])

  useEffect(() => {
    capaMaipu.current.clearLayers()
    for (const n of nodos) {
      if (n.geocerca.length) L.polygon(n.geocerca, { color: COLOR_MAIPU, fillOpacity: 0.08, interactive: false }).addTo(capaMaipu.current)
      if (n.lat) L.circleMarker([n.lat, n.lon], { radius: 8, color: '#fff', fillColor: COLOR_MAIPU, fillOpacity: 1 }).bindTooltip(n.nombre || n.id).addTo(capaMaipu.current)
    }
  }, [nodos])

  useEffect(() => {
    capas.current.clearLayers()
    L.circleMarker(CENTRO, { radius: 7, color: '#fff', fillColor: '#47a4ad', fillOpacity: 1 }).bindTooltip('Terranea').addTo(capas.current)
    for (const z of datos.zonas) L.polygon(z.puntos, { color: COLORES[z.tipo] }).bindTooltip(z.nombre).addTo(capas.current)
    if (puntos.length) L.polygon(puntos, { color: '#fff', dashArray: '6' }).addTo(capas.current)
    for (const p of puntos) L.circleMarker(p, { radius: 4, color: '#fff' }).addTo(capas.current)
  }, [datos.zonas, puntos])

  const hectareas = (p) => {
    const xy = p.map(([la, ln]) => [ln * 111320 * Math.cos((la * Math.PI) / 180), la * 110540])
    return Math.abs(xy.reduce((s, [x, y], i) => { const [x2, y2] = xy[(i + 1) % xy.length]; return s + x * y2 - x2 * y }, 0) / 20000).toFixed(2)
  }
  const guardar = async () => {
    await pedir('/admin/zonas', 'POST', { tipo, nombre: nombre || tipo, puntos })
    setPuntos([])
    setNombre('')
  }

  const ultima = datos.lecturas[0]
  const sensores = [['temp_aire', 'Temperatura del aire', '°C', Thermometer], ['humedad_aire', 'Humedad del aire', '%', Droplets],
    ['humedad_suelo', 'Humedad del suelo', '%', Sprout], ['presion_atm', 'Presión', 'hPa', Gauge], ['bateria_v', 'Batería del nodo', 'V', BatteryMedium]]

  return (
    <>
      <h2>Finca</h2>
      <p>Tocá el mapa para marcar los vértices de un sector y guardalo.</p>
      <div className="barra">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de sector">{Object.keys(COLORES).map((c) => <option key={c}>{c}</option>)}</select>
        <input placeholder="Nombre del sector" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button className="boton" disabled={puntos.length < 3} onClick={guardar}><Save size={18} />Guardar</button>
        <button className="boton borde" disabled={!puntos.length} onClick={() => setPuntos(puntos.slice(0, -1))}><Undo2 size={18} />Deshacer</button>
      </div>
      <div ref={caja} className="mapa" />
      {puma && <button className="boton borde" onClick={() => {
        const todo = L.latLngBounds([CENTRO, ...nodos.flatMap((n) => n.geocerca)])
        mapa.current.fitBounds(todo)
      }}>Ver todo Maipú</button>}
      <ul className="fichas">
        {datos.zonas.map((z) => (
          <li key={z.id}><MapPin style={{ color: COLORES[z.tipo] }} /><div><strong>{z.nombre}</strong><p>{z.tipo}, {hectareas(z.puntos)} ha</p>
            <button className="enlace" onClick={() => pedir(`/admin/zonas/${z.id}`, 'DELETE')}><Trash2 size={16} />Borrar</button></div></li>
        ))}
      </ul>

      {puma && (
        <>
          <h3>Mi nodo en AgroTech</h3>
          {errorNodos && <p className="error">No se pudo leer AgroTech: {errorNodos}</p>}
          <ul className="fichas">
            {nodos.map((n) => (
              <li key={n.id}><Radio style={{ color: COLOR_MAIPU }} /><div><strong>{n.nombre || n.id}</strong>
                <p>{n.lectura ? `${n.lectura.temp_aire} °C, humedad ${n.lectura.humedad_aire}%, ${n.lectura.presion_atm} hPa` : 'Sin lecturas'}</p>
                {n.lectura && <p>{new Date(n.lectura.timestamp + 'Z').toLocaleString('es-AR')}</p>}</div></li>
            ))}
          </ul>
        </>
      )}

      <h3>Nodo de la finca</h3>
      <p>{ultima ? `Última lectura de ${ultima.node_id || ultima.vinedo_id}: ${new Date(ultima.leido_en + 'Z').toLocaleString('es-AR')}` : 'Todavía no llegó ninguna lectura del nodo. Los valores aparecen cuando se conecte.'}</p>
      <ul className="fichas">
        {sensores.map(([c, n, u, Icono]) => (
          <li key={c}><Icono /><div><strong>{ultima?.[c] != null ? `${ultima[c]} ${u}` : 'Sin dato'}</strong><p>{n}</p></div></li>
        ))}
      </ul>

      <h3>Riego</h3>
      <ul className="fichas">
        {datos.riego.map((r) => (
          <li key={r.sector}><Radio /><div><strong>{r.sector}</strong><p>{r.abierta ? 'Orden: abrir' : 'Orden: cerrado'}</p>
            <button className="boton borde" onClick={() => pedir('/admin/riego', 'PUT', { sector: r.sector, abierta: !r.abierta })}>{r.abierta ? 'Cerrar' : 'Abrir'}</button></div></li>
        ))}
      </ul>

      <h3>Pronóstico</h3>
      {clima?.length === 0 && <p>No se pudo obtener el pronóstico.</p>}
      <ul className="fichas">
        {clima?.map((d) => (
          <li key={d.dia}><CloudSun /><div><strong>{fecha(d.dia)}</strong><p>{Math.round(d.min)}° / {Math.round(d.max)}°. Lluvia {d.lluvia} mm. Viento {d.viento} km/h</p>
            {d.min <= 2 && <p className="error">Riesgo de helada</p>}</div></li>
        ))}
      </ul>
      <p className="fuente">Pronóstico de MET Norway.</p>
    </>
  )
}
