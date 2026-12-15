import { createRoot } from 'react-dom/client'
import '@fontsource/fraunces/300.css'
import '@fontsource/fraunces/300-italic.css'
import '@fontsource/fraunces/500.css'
import '@fontsource/hanken-grotesk/400.css'
import '@fontsource/hanken-grotesk/600.css'
import './i18n'
import { lazy, Suspense } from 'react'
import App from './App'
import './estilos.css'

const Panel = lazy(() => import('./panel/Panel'))
const enPanel = window.location.pathname.startsWith('/panel')

createRoot(document.getElementById('root')).render(enPanel ? <Suspense><Panel /></Suspense> : <App />)
