import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const archivos = import.meta.glob('./*.json', { eager: true, import: 'default' })
const resources = Object.fromEntries(
  Object.entries(archivos).map(([ruta, datos]) => [ruta.slice(2, -5), { translation: datos }]),
)

// Solo se ofrecen los idiomas que ya tienen textos cargados
export const idiomas = Object.keys(resources)
  .filter((codigo) => Object.keys(resources[codigo].translation).length > 0)
  .sort((a) => (a === 'es' ? -1 : 1))

// Cada idioma tiene su dirección: español en "/", el resto en "/en", "/pt", etc.
export const rutaDe = (l) => (l === 'es' ? '/' : `/${l}`)
const enNavegador = typeof window !== 'undefined'
const deRuta = enNavegador ? window.location.pathname.split('/')[1] : ''
// El archivo de vista previa no tiene direcciones: usa el idioma del navegador
const preferido = enNavegador && window.location.protocol === 'file:' ? navigator.language?.slice(0, 2) : 'es'
i18n.use(initReactI18next).init({
  resources,
  lng: [deRuta, preferido].find((l) => idiomas.includes(l)) || 'es',
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
})
if (enNavegador) {
  i18n.on('languageChanged', (l) => { document.documentElement.lang = l })
  document.documentElement.lang = i18n.language
}

export default i18n
