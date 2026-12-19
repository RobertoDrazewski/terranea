// Estadísticas propias de la web: sin cookies ni datos personales
const enviar = (e, l, extra = {}) => {
  try {
    const cuerpo = JSON.stringify({ e, l, i: document.documentElement.lang?.slice(0, 2), ...extra })
    if (!navigator.sendBeacon?.('/api/m', new Blob([cuerpo], { type: 'application/json' }))) fetch('/api/m', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {})
  } catch { /* sin estadísticas */ }
}
export const registrar = enviar

const origenDe = () => {
  const r = document.referrer
  const u = new URLSearchParams(window.location.search).get('utm_source') || ''
  const t = `${r} ${u}`.toLowerCase()
  if (!r && !u) return 'directo'
  if (/instagram|l\.instagram/.test(t)) return 'instagram'
  if (/google|bing|duckduckgo/.test(t)) return 'google'
  if (/whatsapp|wa\.me/.test(t)) return 'whatsapp'
  if (/facebook|fb\.com/.test(t)) return 'facebook'
  try { if (r && new URL(r).host === window.location.host) return 'directo' } catch { /* sigue */ }
  return 'otro'
}

export function iniciarMetricas() {
  if (window.__metricas) return
  window.__metricas = true
  const ruta = window.location.pathname
  if (ruta.startsWith('/panel') || ruta.startsWith('/pagar')) return
  enviar('visita', null, { o: origenDe() })
  // Clics en Instagram y en la web del chef, con la sección donde se tocaron
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest?.('a[href]')
    if (!a) return
    const href = a.getAttribute('href') || ''
    const lugar = a.closest('[id]')?.id || (a.closest('footer') ? 'pie' : 'web')
    if (href.includes('instagram.com/terraneacasarural')) enviar('instagram', lugar)
    else if (href.includes('instagram.com/privatechefmendoza')) enviar('chef_instagram', lugar)
    else if (href.includes('privatechefmendoza.com.ar')) enviar('chef_web', lugar)
  }, true)
  // El chef cuenta como visto cuando al menos la mitad de la sección estuvo en pantalla
  const buscar = setInterval(() => {
    const el = document.getElementById('chef')
    if (!el) return
    clearInterval(buscar)
    const ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) { enviar('chef_visto'); ojo.disconnect() } }, { threshold: 0.5 })
    ojo.observe(el)
  }, 1000)
  setTimeout(() => clearInterval(buscar), 120_000)
}
