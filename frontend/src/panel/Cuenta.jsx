import { useRef, useState } from 'react'
import { Camera, Copy, Mail, Trash2, UserPlus } from 'lucide-react'

export const iniciales = (n = '') => (n.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('') || '?').toUpperCase()
export const Avatar = ({ u, tam = 44 }) => (
  u?.foto ? <img className="avatar" src={u.foto} alt="" style={{ width: tam, height: tam }} /> : <span className="avatar" style={{ width: tam, height: tam, fontSize: tam * 0.4 }}>{iniciales(u?.nombre || u?.email)}</span>
)

// Foto de perfil: se achica en el navegador para que pese poco
async function reducir(archivo) {
  const url = URL.createObjectURL(archivo)
  const img = new Image()
  img.src = url
  await img.decode()
  const lado = 256
  const lienzo = Object.assign(document.createElement('canvas'), { width: lado, height: lado })
  const corte = Math.min(img.width, img.height)
  lienzo.getContext('2d').drawImage(img, (img.width - corte) / 2, (img.height - corte) / 2, corte, corte, 0, 0, lado, lado)
  URL.revokeObjectURL(url)
  return lienzo.toDataURL('image/jpeg', 0.85)
}

export function Perfil({ datos, pedir }) {
  const yo = datos.yo
  const [msg, setMsg] = useState('')
  const entrada = useRef(null)
  const guardar = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const cuerpo = { nombre: f.nombre }
    if (f.clave_nueva) Object.assign(cuerpo, { clave_actual: f.clave_actual, clave_nueva: f.clave_nueva })
    if (await pedir('/admin/perfil', 'PUT', cuerpo)) { setMsg('Guardado'); e.target.clave_actual.value = ''; e.target.clave_nueva.value = '' }
  }
  const foto = async (e) => {
    const a = e.target.files[0]
    if (!a) return
    try { if (await pedir('/admin/perfil', 'PUT', { foto: await reducir(a) })) setMsg('Foto actualizada') } catch { setMsg('No se pudo leer esa foto.') }
  }
  return (
    <>
      <h2>Mi perfil</h2>
      <form className="tarjeta formulario" onSubmit={guardar}>
        <div className="perfil-foto">
          <Avatar u={yo} tam={96} />
          <div className="acciones-reserva">
            <button type="button" className="boton borde" onClick={() => entrada.current.click()}><Camera size={20} />Cambiar foto</button>
            {yo.foto && <button type="button" className="enlace" onClick={() => pedir('/admin/perfil', 'PUT', { foto: '' })}>Quitar foto</button>}
          </div>
          <input ref={entrada} type="file" accept="image/*" hidden onChange={foto} />
        </div>
        <label>Nombre<input name="nombre" defaultValue={yo.nombre} required /></label>
        <label>Email<input value={yo.email} disabled /></label>
        <h3>Cambiar contraseña</h3>
        <label>Contraseña actual<input name="clave_actual" type="password" autoComplete="current-password" /></label>
        <label>Contraseña nueva (10 caracteres o más)<input name="clave_nueva" type="password" minLength="10" autoComplete="new-password" /></label>
        {msg && <p role="status"><strong>{msg}</strong></p>}
        <button className="boton grande">Guardar</button>
      </form>
    </>
  )
}

export function Usuarios({ datos, pedir }) {
  const [nuevo, setNuevo] = useState(null)
  const puede = ['propietario', 'puma'].includes(datos.yo.rol)
  const invitar = async (e) => {
    e.preventDefault()
    const f = e.target
    const r = await pedir('/admin/usuarios', 'POST', Object.fromEntries(new FormData(f)))
    if (r) { setNuevo(r); f.reset() }
  }
  return (
    <>
      <h2>Personas con acceso</h2>
      {puede && (
        <form className="tarjeta formulario" onSubmit={invitar}>
          <label>Nombre<input name="nombre" required /></label>
          <label>Email<input name="email" type="email" required /></label>
          <button className="boton grande"><UserPlus size={20} />Dar acceso</button>
          {nuevo && (
            <div role="status">
              {nuevo.enviado
                ? <p><Mail size={18} /> <strong>Le enviamos el acceso por mail.</strong></p>
                : <><p><strong>El mail todavía no está configurado.</strong> Pasale esta contraseña por un medio privado, se muestra una sola vez:</p><code>{nuevo.clave}</code>
                  <button type="button" className="enlace" onClick={() => navigator.clipboard?.writeText(nuevo.clave)}><Copy size={18} />Copiar</button></>}
            </div>
          )}
        </form>
      )}
      <ul className="reservas">
        {datos.usuarios.map((u) => (
          <li key={u.id} className="tarjeta persona">
            <Avatar u={u} />
            <div><strong>{u.nombre || u.email}</strong><p>{u.email} · {u.rol === 'admin' ? 'Administrador' : u.rol === 'puma' ? 'Soporte técnico' : 'Administrador principal'}</p></div>
            {puede && u.rol === 'admin' && <button className="enlace" onClick={() => window.confirm(`¿Quitar el acceso de ${u.nombre || u.email}?`) && pedir(`/admin/usuarios/${u.id}`, 'DELETE')}><Trash2 size={18} />Quitar</button>}
          </li>
        ))}
      </ul>
    </>
  )
}
