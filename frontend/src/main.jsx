import { createRoot } from 'react-dom/client'
import '@fontsource/playfair-display/400.css'
import '@fontsource/playfair-display-sc/400.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import './i18n'
import { lazy, Suspense } from 'react'
import App from './App'
import './estilos.css'

const Panel = lazy(() => import('./panel/Panel'))
const enPanel = window.location.pathname.startsWith('/panel')

createRoot(document.getElementById('root')).render(enPanel ? <Suspense><Panel /></Suspense> : <App />)
