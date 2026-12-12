import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Send } from 'lucide-react'
import { api } from '../api'

export default function Contacto() {
  const { t } = useTranslation()
  const [estado, setEstado] = useState('')

  const enviar = async (e) => {
    e.preventDefault()
    const form = e.target
    try {
      await api('/contacto', { metodo: 'POST', cuerpo: Object.fromEntries(new FormData(form)) })
      form.reset()
      setEstado('enviado')
    } catch {
      setEstado('fallo')
    }
  }

  return (
    <section id="contacto" className="bloque contacto">
      <h2>{t('contacto.titulo')}</h2>
      <p>{t('contacto.texto')}</p>
      <form onSubmit={enviar}>
        <label>{t('formulario.nombre')}<input name="nombre" required /></label>
        <label>{t('formulario.email')}<input name="email" type="email" required /></label>
        <label>{t('formulario.telefono')}<input name="telefono" type="tel" /></label>
        <label className="ancho">{t('formulario.mensaje')}<textarea name="texto" rows="4" required /></label>
        <button className="boton" type="submit"><Send size={20} />{t('contacto.boton')}</button>
      </form>
      {estado && <p role="status" className={estado === 'fallo' ? 'error' : ''}>{t(`contacto.${estado}`)}</p>}
    </section>
  )
}
