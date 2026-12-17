import { useTranslation } from 'react-i18next'
import { CircleParking, Toilet, Wine, Disc3, Sunset } from 'lucide-react'
import { foto } from '../fotos'
import IconoInstagram from './Icono'

const INSTAGRAM = 'https://www.instagram.com/terraneacasarural/'
const items = [
  [CircleParking, 'estacionamiento'],
  [Toilet, 'banos'],
  [Wine, 'degustacion'],
  [Disc3, 'dj'],
]

export default function SunsetsPromo() {
  const { t } = useTranslation()
  return (
    <article id="sunsets" className="duo-tarjeta">
      <figure className="duo-foto">
        <img src={foto('sunset')} alt={t('sunsets.alt')} width="1152" height="864" loading="lazy" />
        <figcaption className="lanza-cartel">{t('sunsets.proximamente')}</figcaption>
        <span className="ilustrativa">{t('extra.ilustrativa')}</span>
      </figure>
      <div className="duo-cuerpo">
        <div className="duo-titulo">
          <Sunset size={30} strokeWidth={1.3} aria-hidden="true" />
          <h2>{t('sunsets.titulo')}</h2>
        </div>
        <p>{t('sunsets.texto')}</p>
        <ul className="duo-lista">
          {items.map(([Icono, clave]) => (
            <li key={clave}><Icono size={22} strokeWidth={1.4} aria-hidden="true" /><p>{t(`sunsets.${clave}`)}</p></li>
          ))}
        </ul>
        <p className="duo-nota">{t('sunsets.organizando')}</p>
        <a className="boton claro" href={INSTAGRAM} target="_blank" rel="noreferrer"><IconoInstagram size={20} />{t('sunsets.instagram')}</a>
      </div>
    </article>
  )
}
