import { api } from '../api'

const aBytes = (b64) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

export const hayAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function registro() {
  return navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(() => navigator.serviceWorker.ready)
}

// Estado: 'no-disponible' | 'bloqueado' | 'apagado' | 'activo'
export async function estadoAvisos() {
  if (!hayAvisos()) return 'no-disponible'
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await registro()
  return (await reg.pushManager.getSubscription()) && Notification.permission === 'granted' ? 'activo' : 'apagado'
}

export async function activarAvisos(token) {
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') return permiso === 'denied' ? 'bloqueado' : 'apagado'
  const reg = await registro()
  const { clave } = await api('/admin/push/clave', { token })
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) }))
  await api('/admin/push/suscribir', { metodo: 'POST', cuerpo: sub.toJSON(), token })
  return 'activo'
}

export async function apagarAvisos(token) {
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  if (sub) { await api('/admin/push/baja', { metodo: 'POST', cuerpo: { endpoint: sub.endpoint }, token }); await sub.unsubscribe() }
  return 'apagado'
}

// Número sobre el ícono de la app instalada
export const marcarIcono = (n) => {
  try { if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}) } catch { /* sin soporte */ }
}
