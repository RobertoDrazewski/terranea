import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createPortal } from 'react-dom'
import { Volume2, VolumeX } from 'lucide-react'

const VOLUMEN = 0.4

// Guitarras instrumentales de fondo. Arranca apagado: el sonido se enciende con un clic.
export default function Sonido() {
  const { t } = useTranslation()
  const audio = useRef(null)
  const fade = useRef(0)
  const [suena, setSuena] = useState(false)
  const [hero, setHero] = useState(null)
  useEffect(() => { setHero(document.querySelector('.portada')) }, [])
  const suenaRef = useRef(false)
  suenaRef.current = suena

  const llevarA = (destino, alTerminar) => {
    const a = audio.current
    clearInterval(fade.current)
    let vueltas = 0
    fade.current = setInterval(() => {
      if (++vueltas > 40) { clearInterval(fade.current); alTerminar?.(); return }
      const v = a.volume + (destino > a.volume ? 0.04 : -0.04)
      a.volume = Math.min(1, Math.max(0, v))
      if (Math.abs(a.volume - destino) < 0.045) { a.volume = destino; clearInterval(fade.current); alTerminar?.() }
    }, 60)
  }

  // En iPhone y varios Android el volumen del <audio> es de solo lectura: el fundido nunca termina y la pausa no llegaba.
  const volumenEditable = (a) => { const v = a.volume; a.volume = v > 0.5 ? 0.3 : 0.7; const ok = Math.abs(a.volume - v) > 0.05; a.volume = v; return ok }

  const alternar = async () => {
    const a = audio.current
    if (!a) return
    if (suena) {
      setSuena(false)
      clearInterval(fade.current)
      if (volumenEditable(a)) { llevarA(0, () => a.pause()); setTimeout(() => { if (!suenaRef.current) a.pause() }, 1200) }
      else a.pause()
      return
    }
    try { clearInterval(fade.current); a.volume = 0; await a.play(); setSuena(true); llevarA(VOLUMEN) } catch { setSuena(false) }
  }

  useEffect(() => {
    const a = audio.current
    const oculta = () => { if (document.hidden) a.pause(); else if (suenaRef.current) a.play().catch(() => {}) }
    document.addEventListener('visibilitychange', oculta)
    return () => { document.removeEventListener('visibilitychange', oculta); clearInterval(fade.current) }
  }, [])

  return (
    <>
      <audio ref={audio} src="/musica.mp3" loop preload="none" />
      {hero && createPortal(
      <button type="button" className={`sonido${suena ? ' activo' : ''}`} onClick={alternar} aria-pressed={suena} aria-label={t('nav.sonido')} title={t('nav.sonido')}>
        {suena ? <Volume2 size={22} strokeWidth={1.5} aria-hidden="true" /> : <VolumeX size={22} strokeWidth={1.5} aria-hidden="true" />}
      </button>, hero)}
    </>
  )
}
