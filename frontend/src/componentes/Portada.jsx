import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sun } from 'lucide-react'
import { foto } from '../fotos'
import { avance, hora, luz, tramos } from '../sol'

// La luz de la portada sigue al sol de la finca: arranca en la hora real y se puede mover
export default function Portada({ Enlace }) {
  const { t, i18n } = useTranslation()
  const dia = tramos()
  const [f, setF] = useState(() => avance(new Date(), dia))
  const { calor, brillo, altura } = luz(f)
  const u = Math.min(f, 1)
  const sx = (1 - u) ** 2 * 10 + 2 * (1 - u) * u * 100 + u ** 2 * 190
  const sy = (1 - u) ** 2 * 62 + 2 * (1 - u) * u * -30 + u ** 2 * 62
  const estilo = { '--calor': calor.toFixed(3), '--brillo': brillo.toFixed(3), '--sx': `${10 + (sx / 200) * 80}%`, '--sy': `${62 - altura * 24}%` }
  const minutos = Math.round(dia.sale.getTime() + f * (dia.pone - dia.sale))
  const reloj = hora(new Date(minutos), i18n.language)

  return (
    <section className="portada" style={estilo}>
      <picture>
        <source media="(max-width: 700px)" srcSet={foto('hero-m')} />
        <img src={foto('hero')} alt="" />
      </picture>
      <div className="velo" aria-hidden="true" />
      <div className="portada-texto">
        <h1>{t('portada.titulo')}</h1>
        <p>{t('portada.texto')}</p>
        <div className="acciones">
          <Enlace a="recorrido" className="boton claro">{t('portada.entrar')}</Enlace>
          <Enlace a="reservar" className="boton">{t('portada.reservar')}</Enlace>
        </div>
      </div>
      <div className="sol">
        <svg viewBox="0 0 200 70" aria-hidden="true">
          <path d="M10 62 Q100 -30 190 62" className="arco-sol" />
          <line x1="0" y1="62" x2="200" y2="62" className="horizonte" />
          <circle cx={sx} cy={Math.min(sy, 62)} r="7" className="astro" />
        </svg>
        <label>
          <span>{t('sol.mover')}</span>
          <input type="range" min="2" max="106" value={Math.round(f * 100)} onChange={(e) => setF(Number(e.target.value) / 100)} aria-label={t('sol.hora')} aria-valuetext={reloj} />
        </label>
        <p><Sun size={18} aria-hidden="true" />{t('sol.ocaso', { hora: hora(dia.pone, i18n.language) })}</p>
      </div>
    </section>
  )
}
