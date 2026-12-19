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
const Pagar = lazy(() => import('./componentes/Pagar'))
const ruta = window.location.pathname
const pantalla = ruta.startsWith('/panel') ? <Panel /> : ruta.startsWith('/pagar') ? <Pagar /> : null

createRoot(document.getElementById('root')).render(pantalla ? <Suspense>{pantalla}</Suspense> : <App />)
