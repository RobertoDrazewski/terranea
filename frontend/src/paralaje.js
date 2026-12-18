// Parallax liviano: los elementos con data-paralaje se desplazan a otra velocidad que el scroll.
// data-paralaje="0.2" mueve en vertical; data-deriva="0.15" las hace correr de costado (nubes).
export function iniciarParalaje() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  let espera = false
  const aplicar = () => {
    espera = false
    const alto = window.innerHeight
    document.querySelectorAll('[data-paralaje],[data-deriva]').forEach((el) => {
      const r = el.parentElement.getBoundingClientRect()
      if (r.bottom < -200 || r.top > alto + 200) return
      const centro = r.top + r.height / 2 - alto / 2
      const y = centro * (parseFloat(el.dataset.paralaje) || 0)
      const x = -centro * (parseFloat(el.dataset.deriva) || 0)
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    })
  }
  const pedir = () => { if (!espera) { espera = true; requestAnimationFrame(aplicar) } }
  aplicar()
  window.addEventListener('scroll', pedir, { passive: true })
  window.addEventListener('resize', pedir)
  return () => { window.removeEventListener('scroll', pedir); window.removeEventListener('resize', pedir) }
}
