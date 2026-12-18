export async function api(ruta, { metodo = 'GET', cuerpo, token } = {}) {
  const r = await fetch(`/api${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  const datos = await r.json()
  if (!r.ok) throw Object.assign(new Error(datos.error), { datos, estado: r.status })
  return datos
}
export const usd = (n) => `USD ${Number(n || 0).toLocaleString('es-AR')}`
export const ars = (n) => `$ ${Math.round(n || 0).toLocaleString('es-AR')}`
export const fecha = (f) => (f ? f.split('-').reverse().join('/') : '')
