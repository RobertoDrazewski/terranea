// Avisos del panel: recibe las notificaciones y marca el ícono de la app con la cantidad pendiente
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { titulo: 'Terranea', cuerpo: e.data ? e.data.text() : '' } }
  const n = Number(d.pendientes) || 0
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.titulo || 'Terranea', {
      body: d.cuerpo || '',
      icon: '/icono-192.png',
      badge: '/icono-192.png',
      tag: 'terranea-aviso',
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: d.url || '/panel' },
    }),
    n && self.navigator.setAppBadge ? self.navigator.setAppBadge(n).catch(() => {}) : Promise.resolve(),
  ]))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const destino = e.notification.data?.url || '/panel'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
    const abierta = ventanas.find((v) => v.url.includes('/panel'))
    return abierta ? abierta.focus() : self.clients.openWindow(destino)
  }))
})
