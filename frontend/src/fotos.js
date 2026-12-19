const archivos = import.meta.glob('./assets/fotos/*', { eager: true, import: 'default' })
export const foto = (nombre) => archivos[`./assets/fotos/${nombre}.webp`]
export const logo = archivos['./assets/fotos/logo.png']
export const nombresFotos = Object.keys(archivos).map((r) => r.match(/fotos\/(.+)\.webp$/)?.[1]).filter(Boolean)
