export const SOLO_WEB = { es: 'Solo en la web', en: 'Web only', pt: 'Só no site', fr: 'Sur le site', it: 'Solo sul sito', de: 'Nur online', nl: 'Alleen online', pl: 'Tylko online', zh: '仅限官网', ja: '公式サイト限定', ko: '공식 웹사이트 전용', ru: 'Только на сайте' }

// El banner cambia con el idioma que elige el visitante; si falta, cae al inglés y después al español
export function textoPromo(p, idioma) {
  const l = String(idioma || 'es').slice(0, 2)
  const t = p.textos?.[l] || p.textos?.en || (l === 'en' && p.titulo_en ? { titulo: p.titulo_en, texto: p.texto_en } : null) || { titulo: p.titulo, texto: p.texto }
  return { titulo: t.titulo, texto: t.texto || p.textos?.en?.texto || p.texto, etiqueta: SOLO_WEB[l] || SOLO_WEB.es }
}
