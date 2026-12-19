import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Compass, Droplets, Moon, Snowflake, Sun, Wind } from 'lucide-react'
import { api } from '../api'

export function IconoClima({ cond, noche, size = 28, ...resto }) {
  const I = { sol: noche ? Moon : Sun, parcial: noche ? CloudMoon : CloudSun, nublado: Cloud, lluvia: CloudRain, tormenta: CloudLightning, nieve: Snowflake, niebla: CloudFog }[cond] || Sun
  return <I size={size} strokeWidth={1.5} aria-hidden="true" {...resto} />
}

// Números repetibles para que el cielo sea igual en cada carga
const azar = (n) => { let s = 12345; return Array.from({ length: n }, () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }) }
const NUBES = { sol: 1, parcial: 4, nublado: 7, lluvia: 7, tormenta: 7, nieve: 5, niebla: 5 }
const GOTAS = azar(180)

function Cielo({ cond, noche }) {
  const nubes = useMemo(() => Array.from({ length: NUBES[cond] ?? 3 }, (_, i) => {
    const r = azar(6 * (i + 3)).slice(-6)
    return { top: `${4 + r[0] * 38}%`, esc: 0.8 + r[1] * 1.1, dur: `${70 + r[2] * 80}s`, ret: `${-r[3] * 120}s`, op: cond === 'sol' ? 0.55 : 0.5 + r[4] * 0.4 }
  }), [cond])
  const lluvia = cond === 'lluvia' || cond === 'tormenta'
  const gotas = lluvia ? 70 : cond === 'nieve' ? 46 : 0
  return (
    <div className={`cielo cielo-${cond}${noche ? ' noche' : ''}`} aria-hidden="true">
      {noche && <><i className="estrellas" /><i className="luna-cielo" /></>}
      {!noche && (cond === 'sol' || cond === 'parcial') && <i className="sol-cielo" />}
      {nubes.map((n, i) => <i key={i} className="nube" style={{ top: n.top, '--esc': n.esc, '--dur': n.dur, '--ret': n.ret, '--op': n.op }} />)}
      {Array.from({ length: gotas }, (_, i) => (
        <i key={i} className={cond === 'nieve' ? 'copo' : 'gota'} style={{ left: `${GOTAS[i * 3] * 100}%`, '--dur': `${(cond === 'nieve' ? 6 : 0.7) + GOTAS[i * 3 + 1] * (cond === 'nieve' ? 6 : 0.6)}s`, '--ret': `${-GOTAS[i * 3 + 2] * 8}s`, '--tam': `${0.6 + GOTAS[(i * 3 + 7) % 180] * 0.9}` }} />
      ))}
      {cond === 'tormenta' && <i className="rayo" />}
    </div>
  )
}

const claveActividad = (d) => {
  const llueve = d.cond === 'lluvia' || d.cond === 'tormenta'
  if (d.max <= 15 || d.cond === 'nieve') return llueve ? 'a_lluvia_frio' : 'a_frio'
  if (llueve) return 'a_lluvia'
  if (d.max >= 33) return 'a_calor'
  if (d.cond === 'sol') return 'a_sol'
  if (d.cond === 'parcial') return 'a_parcial'
  return 'a_nublado'
}
const nombreCond = (c) => (c === 'lluvia' ? 'llueve' : c)

export default function Clima() {
  const { t, i18n } = useTranslation()
  const [datos, setDatos] = useState(null)
  const [sel, setSel] = useState(0)
  const [hora, setHora] = useState('')
  useEffect(() => { api('/clima').then(setDatos).catch(() => {}) }, [])
  // Hora de Mendoza, siempre a la vista junto al clima de ahora
  useEffect(() => {
    const poner = () => setHora(new Date().toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Mendoza', hour: '2-digit', minute: '2-digit', hour12: false }))
    poner(); const id = setInterval(poner, 20_000); return () => clearInterval(id)
  }, [])
  if (!datos?.dias?.length) return null
  const d = datos.dias[sel]
  const hoy = sel === 0
  const cond = hoy ? datos.ahora.cond : d.cond
  const noche = hoy && datos.ahora.noche
  const fecha = (f, o) => new Date(`${f}T12:00:00`).toLocaleDateString(i18n.language, o)
  return (
    <section id="clima" className="clima" aria-labelledby="clima-titulo">
      <Cielo cond={cond} noche={noche} />
      <div className="clima-cuerpo">
        <header>
          <h2 id="clima-titulo">{t('clima.titulo')}</h2>
          <p>{t('clima.subtitulo')}</p>
        </header>
        <div className="clima-principal" aria-live="polite">
          <IconoClima cond={cond} noche={noche} size={84} className="clima-icono" />
          <p className="clima-temp">{hoy ? datos.ahora.temp : Math.round(d.max)}°</p>
          <div className="clima-detalle">
            <p className="clima-lugar">{hoy ? `${t('clima.ahora')} · ${hora}` : fecha(d.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <strong>{t(`clima.${nombreCond(cond)}`)}</strong>
            <p><span>{Math.round(d.min)}° / {Math.round(d.max)}°</span><span><Wind size={16} aria-hidden="true" />{t('clima.viento')} {hoy ? datos.ahora.viento : d.viento} km/h</span><span><Droplets size={16} aria-hidden="true" />{t('clima.lluvia')} {d.lluvia} mm</span></p>
          </div>
        </div>
        <ul className="clima-dias">
          {datos.dias.map((x, i) => (
            <li key={x.dia}>
              <button type="button" className={i === sel ? 'activo' : ''} aria-pressed={i === sel} onClick={() => setSel(i)}>
                <span className="dia-nombre">{i === 0 ? t('clima.hoy') : fecha(x.dia, { weekday: 'short' })}</span>
                <span className="dia-fecha">{fecha(x.dia, { day: 'numeric', month: 'short' })}</span>
                <IconoClima cond={i === 0 ? datos.ahora.cond : x.cond} noche={i === 0 && datos.ahora.noche} size={30} />
                <b>{Math.round(x.max)}°</b>
                <span className="dia-min">{Math.round(x.min)}°</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="clima-plan">
          <Compass size={30} strokeWidth={1.4} aria-hidden="true" />
          <div><strong>{t('clima.plan')}</strong><p>{t(`clima.${claveActividad({ cond, max: d.max })}`)}</p></div>
        </div>
        <small className="clima-fuente">{t('clima.fuente')}</small>
      </div>
    </section>
  )
}
