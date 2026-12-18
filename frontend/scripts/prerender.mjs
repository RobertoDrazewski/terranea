// Arma un HTML por idioma, con su contenido y sus etiquetas para buscadores
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { idiomas, rutaDe, pagina } from '../.ssr/prerender.js'

const sitio = (process.env.URL_PUBLICA || 'https://terraneacasarural.com.ar').replace(/\/$/, '')
const dist = new URL('../dist/', import.meta.url)
const base = readFileSync(new URL('index.html', dist), 'utf8')
const seguro = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

const alternativas = [...idiomas.map((l) => [l, rutaDe(l)]), ['x-default', '/en']]
const enlaces = alternativas.map(([l, r]) => `<link rel="alternate" hreflang="${l}" href="${sitio}${r}" />`).join('\n    ')

const hoy = new Date().toISOString().slice(0, 10)
const LOCALES = { es: 'es_AR', en: 'en_US', pt: 'pt_BR', fr: 'fr_FR', it: 'it_IT', de: 'de_DE', nl: 'nl_NL', pl: 'pl_PL', zh: 'zh_CN', ja: 'ja_JP', ko: 'ko_KR', ru: 'ru_RU' }
const ALT_IMG = 'Breakfast on the terrace of Terranea Casa Rural, among lavender and the Andes'

const negocio = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'LodgingBusiness',
  name: 'Terranea Casa Rural',
  url: sitio,
  image: `${sitio}/og.jpg`,
  email: 'info@terraneacasarural.com',
  telephone: '+54 9 261 5708475',
  address: { '@type': 'PostalAddress', streetAddress: 'Espejo 5683, Russell', addressLocality: 'Maipú', addressRegion: 'Mendoza', addressCountry: 'AR' },
  geo: { '@type': 'GeoCoordinates', latitude: -33.0178017, longitude: -68.7336303 },
  sameAs: ['https://www.instagram.com/terraneacasarural/'],
})

writeFileSync(new URL('panel.html', dist), base.replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>'))

for (const l of idiomas) {
  const { titulo, descripcion, cuerpo } = pagina(l)
  const url = sitio + rutaDe(l)
  const html = base
    .replace('<html lang="es">', `<html lang="${l}">`)
    .replace(/<title>.*<\/title>/, () => `<title>${seguro(titulo)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${seguro(descripcion)}" />`)
    .replace('</head>', () => `  <link rel="canonical" href="${url}" />
    ${enlaces}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Terranea Casa Rural" />
    <meta property="og:locale" content="${LOCALES[l]}" />
    ${idiomas.filter((x) => x !== l).map((x) => `<meta property="og:locale:alternate" content="${LOCALES[x]}" />`).join('\n    ')}
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${seguro(titulo)}" />
    <meta property="og:description" content="${seguro(descripcion)}" />
    <meta property="og:image" content="${sitio}/og.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${ALT_IMG}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${seguro(titulo)}" />
    <meta name="twitter:description" content="${seguro(descripcion)}" />
    <meta name="twitter:image" content="${sitio}/og.jpg" />
    <script type="application/ld+json">${negocio}</script>
  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${cuerpo}</div>`)
  writeFileSync(new URL(l === 'es' ? 'index.html' : `${l}.html`, dist), html)
}

const entradas = idiomas.map((l) => `  <url>
    <loc>${sitio}${rutaDe(l)}</loc>
    <lastmod>${hoy}</lastmod>
${alternativas.map(([h, r]) => `    <xhtml:link rel="alternate" hreflang="${h}" href="${sitio}${r}" />`).join('\n')}
  </url>`).join('\n')
writeFileSync(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entradas}
</urlset>
`)
writeFileSync(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${sitio}/sitemap.xml\n`)
rmSync(new URL('../.ssr', import.meta.url), { recursive: true, force: true })
console.log(`${idiomas.length} idiomas en ${sitio}`)
