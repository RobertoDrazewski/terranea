import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageCircle, Send, X } from 'lucide-react'
import { api } from '../api'

export default function Chat() {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [esperando, setEsperando] = useState(false)
  const fin = useRef(null)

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
    return <button className="chat-boton" onClick={() => setAbierto(true)} aria-label={t('chat.titulo')}><MessageCircle size={26} /></button>
  }
  return (
    <aside className="chat" aria-label={t('chat.titulo')} onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)}>
      <header><strong>{t('chat.titulo')}</strong><button onClick={() => setAbierto(false)} aria-label={t('chat.cerrar')}><X size={20} /></button></header>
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
