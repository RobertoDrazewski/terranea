import { renderToString } from 'react-dom/server'
import i18n, { idiomas, rutaDe } from './i18n'
import App from './App'

export { idiomas, rutaDe }
export function pagina(idioma) {
  i18n.changeLanguage(idioma)
  const t = i18n.getFixedT(idioma)
  return { titulo: `${t('extra.titulo')} | ${t('portada.titulo')}`, descripcion: t('portada.texto'), cuerpo: renderToString(<App />) }
}
