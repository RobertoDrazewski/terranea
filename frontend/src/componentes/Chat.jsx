import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Send, X } from 'lucide-react'
import { api } from '../api'
import { logo } from '../fotos'

const MARGEN = 8
const limitar = (v, max) => Math.min(Math.max(v, MARGEN), Math.max(MARGEN, max))
const dentro = (el, { derecha, abajo }) => ({
  derecha: limitar(derecha, document.documentElement.clientWidth - el.offsetWidth - MARGEN),
  abajo: limitar(abajo, window.innerHeight - el.offsetHeight - MARGEN),
})

export default function Chat() {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [esperando, setEsperando] = useState(false)
  const fin = useRef(null)
  const caja = useRef(null)
  const arrastre = useRef(null)
  const [lugar, setLugar] = useState(null)

  useLayoutEffect(() => {
    if (!lugar) return
    const acomodar = () => {
      const p = dentro(caja.current, lugar)
      caja.current.style.right = `${p.derecha}px`
      caja.current.style.bottom = `${p.abajo}px`
    }
    acomodar()
    window.addEventListener('resize', acomodar)
    return () => window.removeEventListener('resize', acomodar)
  }, [lugar, abierto])

  const mover = {
    onPointerDown: (e) => {
      arrastre.current = null
      const boton = e.target.closest('button')
      if (e.button !== 0 || (boton && boton !== e.currentTarget)) return
      const r = caja.current.getBoundingClientRect()
      arrastre.current = { x: e.clientX, y: e.clientY, derecha: document.documentElement.clientWidth - r.right, abajo: window.innerHeight - r.bottom, movido: false }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e) => {
      const a = arrastre.current
      if (!a || !e.currentTarget.hasPointerCapture(e.pointerId)) return
      const dx = e.clientX - a.x
      const dy = e.clientY - a.y
      if (!a.movido && Math.hypot(dx, dy) < 6) return
      a.movido = true
      setLugar(dentro(caja.current, { derecha: a.derecha - dx, abajo: a.abajo - dy }))
    },
  }

  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }) }, [mensajes, esperando])

  const actuar = ({ ir, fechas }) => {
    if (fechas) window.dispatchEvent(new CustomEvent('terranea:fechas', { detail: fechas }))
    const destino = fechas ? 'reservar' : ir
    if (!destino) return
    if (window.innerWidth < 700) setAbierto(false)
    document.getElementById(destino)?.scrollIntoView({ behavior: 'smooth' })
  }

  const enviar = async (pregunta) => {
    if (!pregunta.trim() || esperando) return
    const historial = [...mensajes, { rol: 'visitante', texto: pregunta.trim() }]
    setMensajes(historial)
    setTexto('')
    setEsperando(true)
    try {
      const r = await api('/chat', { metodo: 'POST', cuerpo: { mensajes: historial.filter((m) => !m.fallo).slice(-10) } })
      setMensajes([...historial, { rol: 'asistente', texto: r.texto }])
      actuar(r)
    } catch {
      setMensajes([...historial, { rol: 'asistente', texto: t('chat.fallo'), fallo: true }])
    } finally {
      setEsperando(false)
    }
  }

  if (!abierto) {
    const abrir = () => {
      if (!arrastre.current?.movido) setAbierto(true)
      arrastre.current = null
    }
    return (
      <button ref={caja} className="chat-boton" {...mover} onClick={abrir} aria-label={t('chat.titulo')}>
        <img src={logo} alt="" draggable={false} />
      </button>
    )
  }
  return (
    <aside ref={caja} className="chat" aria-label={t('chat.titulo')} onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)}>
      <header {...mover}><img src={logo} alt="" draggable={false} /><strong>{t('chat.titulo')}</strong><button onClick={() => setAbierto(false)} aria-label={t('chat.cerrar')}><X size={20} /></button></header>
      <div className="chat-mensajes" aria-live="polite">
        <p className="asistente">{t('chat.saludo')}</p>
        {mensajes.map((m, i) => <p key={i} className={m.rol}>{m.texto}</p>)}
        {esperando && <p className="asistente">…</p>}
        {!mensajes.length && ['s1', 's2', 's3'].map((k) => <button key={k} onClick={() => enviar(t(`chat.${k}`))}>{t(`chat.${k}`)}</button>)}
        <span ref={fin} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
        <input autoFocus maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t('chat.escribir')} aria-label={t('chat.escribir')} />
        <button type="submit" aria-label={t('chat.enviar')} disabled={esperando}><Send size={20} /></button>
      </form>
    </aside>
  )
}
