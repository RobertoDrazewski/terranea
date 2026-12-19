import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Share2 } from 'lucide-react'
import { registrar } from '../metricas'

// Compartir el enlace de la web: menú del celular si existe, o copia el enlace
export default function BotonCompartir() {
  const { t } = useTranslation()
  const [copiado, setCopiado] = useState(false)
  const compartir = async () => {
    const url = `${window.location.origin}${window.location.pathname}`
    try {
      if (navigator.share) { await navigator.share({ title: 'Terranea Casa Rural', url }); registrar('compartir', 'menu'); return }
      await navigator.clipboard.writeText(url)
      registrar('compartir', 'copiado'); setCopiado(true); setTimeout(() => setCopiado(false), 2500)
    } catch { /* la persona canceló */ }
  }
  return (
    <button type="button" className="compartir" onClick={compartir} aria-label={t('compartir.boton')} title={t('compartir.boton')}>
      {copiado ? <Check size={22} /> : <Share2 size={22} />}
      {copiado && <span role="status">{t('compartir.copiado')}</span>}
    </button>
  )
}
