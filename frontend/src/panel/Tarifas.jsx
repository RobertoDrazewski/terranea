import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, DollarSign } from 'lucide-react'
import { ars } from '../api'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export default function Tarifas({ datos, pedir }) {
  const a = datos.ajustes
  const cot = Number(a.cotizacion)
  const actual = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Mendoza' }).slice(0, 4))
  const [anio, setAnio] = useState(actual)
  // Un año sin cargar arranca con los valores del último año cargado para ese mes
  const meses = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1
    const t = datos.tarifas.find((x) => x.anio === anio && x.mes === mes)
      || datos.tarifas.filter((x) => x.mes === mes && x.anio < anio).sort((x, y) => y.anio - x.anio)[0]
    return { anio, mes, precio_usd: t?.precio_usd ?? Number(a.precio_base_usd), min_noches: t?.min_noches ?? Number(a.min_noches) }
  }), [datos.tarifas, anio, a.precio_base_usd, a.min_noches])
  const [filas, setFilas] = useState(meses)
  const [extras, setExtras] = useState({ limpieza_usd: a.limpieza_usd, sena_pct: a.sena_pct })
  const [guardado, setGuardado] = useState(false)
  useEffect(() => setFilas(meses), [meses])
  const cambiar = (i, k, v) => { setGuardado(false); setFilas((f) => f.map((x, j) => (j === i ? { ...x, [k]: v } : x))) }
  const guardar = async (e) => {
    e.preventDefault()
    const ok = await pedir('/admin/tarifas', 'PUT', filas.map((f) => ({ ...f, precio_usd: Number(f.precio_usd), min_noches: Number(f.min_noches) })))
    if (ok) setGuardado(!!(await pedir('/admin/ajustes', 'PUT', extras)))
  }
  const dias = a.cotizacion_fecha ? (Date.now() - Date.parse(a.cotizacion_fecha)) / 86_400_000 : null
  return (
    <form className="pantalla tarifas" onSubmit={guardar}>
      <div className="pantalla-cabeza">
        <h2>TARIFAS</h2>
        <div className="cal-nav">
          <button type="button" className="redondo" onClick={() => { setGuardado(false); setAnio(anio - 1) }} disabled={anio <= actual} aria-label="Año anterior"><ChevronLeft /></button>
          <select className="anio" value={anio} onChange={(e) => { setGuardado(false); setAnio(Number(e.target.value)) }} aria-label="Año">
            {Array.from({ length: 51 }, (_, i) => actual + i).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="button" className="redondo" onClick={() => { setGuardado(false); setAnio(anio + 1) }} disabled={anio >= actual + 50} aria-label="Año siguiente"><ChevronRight /></button>
        </div>
        <p className="dolar-chip">
          <DollarSign size={22} />
          <span><strong>Dólar hoy: {ars(cot)}</strong>{' '}
            {a.cotizacion_fecha ? `· MEP del ${new Date(a.cotizacion_fecha).toLocaleString('es-AR', { timeZone: 'America/Argentina/Mendoza', dateStyle: 'short', timeStyle: 'short' })}` : '· todavía no se pudo consultar'}
            {dias > 1.5 && ' · se usa el último valor conocido'}
          </span>
        </p>
      </div>
      <p className="nota">Todos los precios van en dólares y valen para las reservas nuevas. Un año que no cargó repite los precios del último año cargado, así siempre hay tarifa.</p>
      <div className="meses">
        {filas.map((f, i) => (
          <div key={`${f.anio}-${f.mes}`} className="tarjeta mes">
            <strong>{MESES[f.mes - 1]}</strong>
            <label>USD por noche<input type="number" min="1" step="1" inputMode="numeric" value={f.precio_usd} onChange={(e) => cambiar(i, 'precio_usd', e.target.value)} required /></label>
            <label>Mín. noches<input type="number" min="1" step="1" inputMode="numeric" value={f.min_noches} onChange={(e) => cambiar(i, 'min_noches', e.target.value)} required /></label>
            <p className="aprox">{ars(f.precio_usd * cot)} por noche</p>
          </div>
        ))}
      </div>
      <div className="tarjeta barra-guardar">
        <label>Limpieza (USD)<input type="number" min="0" step="1" inputMode="numeric" value={extras.limpieza_usd} onChange={(e) => { setGuardado(false); setExtras({ ...extras, limpieza_usd: e.target.value }) }} required /></label>
        <label>Seña (% del total)<input type="number" min="1" max="100" step="1" inputMode="numeric" value={extras.sena_pct} onChange={(e) => { setGuardado(false); setExtras({ ...extras, sena_pct: e.target.value }) }} required /></label>
        <button className="boton grande">{guardado ? 'Tarifas guardadas' : 'Guardar tarifas'}</button>
      </div>
    </form>
  )
}
