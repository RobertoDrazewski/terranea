import { useEffect, useState } from 'react'
import { Eye, Users, Share2, ChefHat, ExternalLink } from 'lucide-react'
import { api } from '../api'
import IconoInstagram from '../componentes/Icono'

const LUGARES = { pie: 'Pie de página', recorrido: 'Recorrido', sunsets: 'Sunsets', experiencias: 'Experiencias', eventos: 'Eventos', chef: 'Sección del chef', portada: 'Portada', web: 'Otras zonas' }
const ORIGENES = { directo: 'Directo', instagram: 'Instagram', google: 'Buscadores', whatsapp: 'WhatsApp', facebook: 'Facebook', otro: 'Otros sitios', 'sin dato': 'Sin dato' }
const N = (n) => Number(n || 0).toLocaleString('es-AR')

function Cifra({ icono: Icono, n, texto, nota }) {
  return (
    <div className="tarjeta cifra">
      <Icono size={28} />
      <div><strong>{N(n)}</strong><p>{texto}</p>{nota && <small>{nota}</small>}</div>
    </div>
  )
}

function Lista({ titulo, filas, nombres = {} }) {
  const max = Math.max(1, ...filas.map((f) => f.n))
  return (
    <section className="tarjeta visitas-lista">
      <h3>{titulo}</h3>
      {filas.length === 0 ? <p>Todavía no hay datos.</p> : (
        <ul>{filas.map((f) => (
          <li key={f.nombre}><span>{nombres[f.nombre] || f.nombre}</span><i style={{ width: `${(f.n / max) * 100}%` }} /><b>{N(f.n)}</b></li>
        ))}</ul>
      )}
    </section>
  )
}

export default function Visitas({ token, setError }) {
  const [dias, setDias] = useState(30)
  const [d, setD] = useState(null)
  useEffect(() => {
    setD(null)
    api(`/admin/metricas?dias=${dias}`, { token }).then(setD).catch((e) => setError(e.message))
  }, [dias, token, setError])
  if (!d) return <p>Cargando…</p>
  const max = Math.max(1, ...d.serie.map((s) => s.visitas))
  return (
    <>
      <h2 className="titulo-ajustes"><Eye size={30} />VISITAS</h2>
      <div className="periodo" role="group" aria-label="Período">
        {[[7, '7 días'], [30, '30 días'], [90, '90 días']].map(([n, t]) => <button key={n} className={`boton chico ${dias === n ? '' : 'borde'}`} onClick={() => setDias(n)}>{t}</button>)}
      </div>
      <p>Números reales de la web, sin cookies ni datos personales. {d.desde ? `Se cuentan desde el ${d.desde.split('-').reverse().join('/')}.` : 'Todavía no se registró ninguna visita.'}</p>
      <div className="cifras">
        <Cifra icono={Eye} n={d.visitas} texto="Visitas a la web" />
        <Cifra icono={Users} n={d.visitantes} texto="Personas distintas" nota="Cada persona se cuenta una vez por día" />
        <Cifra icono={IconoInstagram} n={d.instagram} texto="Clics en el Instagram de Terranea" />
        <Cifra icono={Share2} n={d.compartido} texto="Veces que se compartió el enlace" nota="Desde el botón de compartir de la web" />
        <Cifra icono={ChefHat} n={d.chefVisto} texto="Veces que se vio la sección del chef" />
        <Cifra icono={IconoInstagram} n={d.chefInstagram} texto="Clics en el Instagram del chef" />
        <Cifra icono={ExternalLink} n={d.chefWeb} texto="Clics en la web del chef" />
      </div>
      <section className="tarjeta">
        <h3>Visitas por día</h3>
        <div className="barras" role="img" aria-label="Visitas por día">
          {d.serie.map((s) => <div key={s.dia} className="barra" title={`${s.dia.split('-').reverse().join('/')}: ${s.visitas}`}><i style={{ height: `${(s.visitas / max) * 100}%` }} /></div>)}
        </div>
        <p className="barras-pie"><span>{d.serie[0].dia.split('-').reverse().join('/')}</span><span>Máximo en un día: {N(max)}</span><span>{d.serie.at(-1).dia.split('-').reverse().join('/')}</span></p>
      </section>
      <div className="visitas-grilla">
        <Lista titulo="Dónde tocaron el Instagram" filas={d.instagramLugares} nombres={LUGARES} />
        <Lista titulo="De dónde llegan" filas={d.origenes} nombres={ORIGENES} />
        <Lista titulo="Desde qué equipo" filas={d.equipos} nombres={{ celular: 'Celular', computadora: 'Computadora' }} />
        <Lista titulo="Idioma de la web" filas={d.idiomas} />
      </div>
    </>
  )
}
