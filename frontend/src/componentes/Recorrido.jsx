import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { foto, logo } from '../fotos'

const escenas = ['porton', 'casa', 'estar', 'chimenea', 'cocina', 'comedor', 'bodega', 'dormitorio',
  'bano', 'desayuno', 'noche', 'olivar', 'vinedo', 'uvas', 'laguna', 'espejo']
const pasos = escenas.length + 1 // el último muestra la casa entera, con su techo

// Lugar de cada foto: la casa se levanta desde abajo, de a cuatro por piso
const lugar = (i) => ({ left: `${(i % 4) * 25}%`, top: `${23.08 + (3 - Math.floor(i / 4)) * 19.23}%`, width: '25%', height: '19.23%' })
const grande = { left: '8%', top: '29%', width: '84%', height: '64.6%' }

export default function Recorrido() {
  const { t } = useTranslation()
  const seccion = useRef(null)
  const [actual, setActual] = useState(0)
  const largo = () => seccion.current.offsetHeight - window.innerHeight

  useEffect(() => {
    let pedido = 0
    const medir = () => {
      pedido = 0
      const avance = Math.min(0.999, Math.max(0, -seccion.current.getBoundingClientRect().top / largo()))
      setActual(Math.floor(avance * pasos))
    }
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(medir) }
    medir()
    window.addEventListener('scroll', pedir, { passive: true })
    window.addEventListener('resize', pedir)
    return () => {
      cancelAnimationFrame(pedido)
      window.removeEventListener('scroll', pedir)
      window.removeEventListener('resize', pedir)
    }
  }, [])

  const ir = (i) => window.scrollTo({ top: seccion.current.offsetTop + (largo() * (i + 0.5)) / pasos, behavior: 'smooth' })

  const completa = actual === escenas.length
  const id = completa ? 'completa' : escenas[actual]
  return (
    <section id="recorrido" ref={seccion} className="recorrido" style={{ height: `${pasos * 60}vh` }}>
      <div className="visor">
        <div className={completa ? 'obra completa' : 'obra'}>
          <svg className="techo" viewBox="0 0 400 80" aria-hidden="true">
            <path pathLength="1" d="M2 79 L200 3 L398 79" />
            <path pathLength="1" d="M22 79 L200 11 L378 79" />
          </svg>
          <img className="emblema" src={logo} alt="" />
          {escenas.map((e, i) => (
            <span key={e} className="hueco" style={lugar(i)} />
          ))}
          {escenas.map((e, i) => (
            <button key={e} className={i === actual ? 'pieza activa' : i < actual ? 'pieza puesta' : 'pieza'}
              style={i === actual ? grande : lugar(i)} onClick={() => ir(i)}
              tabIndex={i <= actual ? 0 : -1} aria-label={t(`recorrido.${e}.nombre`)}>
              <img src={foto(e)} loading="lazy" alt="" />
            </button>
          ))}
        </div>
        <div className="relato" key={id}>
          <h2>{t(`recorrido.${id}.nombre`)}</h2>
          <p>{t(`recorrido.${id}.texto`)}</p>
        </div>
      </div>
    </section>
  )
}
