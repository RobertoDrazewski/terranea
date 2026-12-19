import { createRoot } from 'react-dom/client'
import '@fontsource/montserrat/300.css'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'
import './i18n'
import { lazy, Suspense } from 'react'
import App from './App'
import './estilos.css'
import { iniciarMetricas } from './metricas'

const Panel = lazy(() => import('./panel/Panel'))
const Pagar = lazy(() => import('./componentes/Pagar'))
// Guarda el aviso de instalación del navegador para el botón de Ajustes
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__instalar = e })
const ruta = window.location.pathname
const pantalla = ruta.startsWith('/panel') ? <Panel /> : ruta.startsWith('/pagar') ? <Pagar /> : null

createRoot(document.getElementById('root')).render(pantalla ? <Suspense>{pantalla}</Suspense> : <App />)
iniciarMetricas()
