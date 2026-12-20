import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChefHat } from 'lucide-react'
import { api } from '../api'

// Idiomas que tiene la web del chef; el resto abre en inglés
const IDIOMAS_CHEF = ['es', 'en', 'it', 'pt', 'de', 'ca', 'ru', 'pl', 'sv', 'no', 'ja', 'zh']
const sumar = (f, n) => { const d = new Date(`${f}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE') }
const corto = (f, idioma) => new Date(`${f}T12:00:00`).toLocaleDateString(idioma, { weekday: 'short', day: 'numeric', month: 'short' })

// Durante la estadía del huésped: qué días tiene libres el chef (lee su calendario) y a dónde ir a reservarlo
export default function ChefEstadia({ entrada, salida }) {
  const { t, i18n } = useTranslation()
  const [d, setD] = useState(null)
  useEffect(() => {
    setD(null)
    let vigente = true
    api(`/chef/disponibilidad?entrada=${entrada}&salida=${salida}`).then((r) => vigente && setD(r)).catch(() => vigente && setD({ disponible: false }))
    return () => { vigente = false }
  }, [entrada, salida])
  if (!d?.disponible) return null

  const dias = []
  for (let f = entrada; f < salida; f = sumar(f, 1)) dias.push([f, d.dias[f] || 'fuera'])
  const libres = dias.filter(([, e]) => e === 'libre').length
  const ocupados = dias.filter(([, e]) => e === 'ocupado').length
  const l = IDIOMAS_CHEF.includes(i18n.language) ? i18n.language : 'en'
  const destino = `${d.url}${l === 'es' ? '' : `/${l}`}/reservar?utm_source=terraneacasarural`

  return (
    <div className="chef-estadia" aria-live="polite">
      <ChefHat size={30} />
      <div>
        <strong>{t('chefEstadia.titulo')}</strong>
        <p>{libres === 0 ? t('chefEstadia.sinLibres') : ocupados > 0 ? t('chefEstadia.algunosOcupados') : t('chefEstadia.texto')}</p>
        <ul className="chef-dias">
          {dias.map(([f, e]) => (
            <li key={f} className={e} title={e === 'libre' ? t('chefEstadia.libre') : e === 'ocupado' ? t('chefEstadia.ocupado') : t('chefEstadia.aviso')}>
              {corto(f, i18n.language)}<small>{e === 'libre' ? t('chefEstadia.libre') : e === 'ocupado' ? t('chefEstadia.ocupado') : t('chefEstadia.aviso')}</small>
            </li>
          ))}
        </ul>
        {libres > 0 && <a className="boton borde chico" href={destino} target="_blank" rel="noopener noreferrer">{t('chefEstadia.cta')}</a>}
      </div>
    </div>
  )
}
