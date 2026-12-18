const archivos = import.meta.glob('./assets/fotos/*', { eager: true, import: 'default' })
export const foto = (nombre) => archivos[`./assets/fotos/${nombre}.webp`]
export const logo = archivos['./assets/fotos/logo.png']
