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
    <section id="sunsets" className="lanza">
      <div className="lanza-cabeza">
        <Sunset size={44} strokeWidth={1.2} aria-hidden="true" />
        <div>
          <h2>{t('sunsets.titulo')}</h2>
          <p>{t('sunsets.texto')}</p>
        </div>
      </div>
      <figure className="lanza-foto">
        <img src={foto('sunset')} alt={t('sunsets.alt')} width="1344" height="756" loading="lazy" />
        <figcaption className="lanza-cartel">{t('sunsets.proximamente')}</figcaption>
      </figure>
      <ul className="lanza-datos">
        {items.map(([Icono, clave]) => (
          <li key={clave}><Icono size={28} strokeWidth={1.3} aria-hidden="true" /><p>{t(`sunsets.${clave}`)}</p></li>
        ))}
      </ul>
      <div className="lanza-cierre">
        <p>{t('sunsets.organizando')}</p>
        <a className="boton claro" href={INSTAGRAM} target="_blank" rel="noreferrer"><IconoInstagram size={20} />{t('sunsets.instagram')}</a>
      </div>
    </section>
  )
}
