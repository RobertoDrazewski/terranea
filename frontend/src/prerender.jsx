import { renderToString } from 'react-dom/server'
import i18n, { idiomas, rutaDe } from './i18n'
import App from './App'

export { idiomas, rutaDe }
export function pagina(idioma) {
  i18n.changeLanguage(idioma)
  const t = i18n.getFixedT(idioma)
  const en = i18n.getFixedT('en')
  return { titulo: `${en('extra.titulo')} | ${en('portada.titulo')}`, descripcion: en('portada.texto'), tituloLocal: `${t('extra.titulo')} | ${t('portada.titulo')}`, descripcionLocal: t('portada.texto'), cuerpo: renderToString(<App />) }
}
