import { useState } from 'react'
import { Mail, MessageCircle, Pencil, Phone, Search, Store, Trash2, UserRound } from 'lucide-react'

const campos = (e) => Object.fromEntries(new FormData(e.target))
const VACIO = { nombre: '', rubro: '', contacto: '', whatsapp: '', telefono: '', email: '', notas: '' }
const RUBROS = ['Baños químicos', 'Mesas y sillas', 'Equipo de cocina', 'Mozos y ayudantes']

// Agenda de proveedores de la finca: la ven y la editan Facundo y quienes tienen acceso al panel
export default function Proveedores({ datos, pedir }) {
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState(null)
  const lista = (datos.proveedores || []).filter((p) => `${p.nombre} ${p.rubro} ${p.contacto} ${p.notas}`.toLowerCase().includes(buscar.toLowerCase()))
  const actual = editando ? datos.proveedores.find((p) => p.id === editando) || VACIO : VACIO

  const guardar = async (e) => {
    e.preventDefault()
    const f = e.target
    const ok = editando ? await pedir(`/admin/proveedores/${editando}`, 'PUT', campos(e)) : await pedir('/admin/proveedores', 'POST', campos(e))
    if (ok) { f.reset(); setEditando(null) }
  }

  return (
    <div className="pantalla proveedores">
      <div className="pantalla-cabeza">
        <h2>PROVEEDORES</h2>
        <label className="buscador"><Search size={20} /><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o rubro" aria-label="Buscar proveedor" /></label>
      </div>
      <div className="prov-rubros">
        <button className={`boton chico ${buscar ? 'borde' : ''}`} onClick={() => setBuscar('')}>Todos</button>
        {RUBROS.map((r) => <button key={r} className={`boton chico ${buscar === r ? '' : 'borde'}`} onClick={() => setBuscar(r)}>{r}</button>)}
      </div>
      <form key={editando || 'nuevo'} className="tarjeta prov-form" onSubmit={guardar}>
        <label>Nombre<input name="nombre" required maxLength="120" defaultValue={actual.nombre} /></label>
        <label>Rubro<input name="rubro" maxLength="120" placeholder="Baños químicos, mesas y sillas, mozos" defaultValue={actual.rubro} /></label>
        <label>Persona de contacto<input name="contacto" maxLength="120" defaultValue={actual.contacto} /></label>
        <label>WhatsApp<input name="whatsapp" type="tel" maxLength="30" placeholder="261 555 1234" defaultValue={actual.whatsapp} /></label>
        <label>Teléfono fijo<input name="telefono" type="tel" maxLength="120" defaultValue={actual.telefono} /></label>
        <label className="ancho">Email<input name="email" type="email" maxLength="120" defaultValue={actual.email} /></label>
        <label className="ancho">Notas<textarea name="notas" rows="2" maxLength="1000" defaultValue={actual.notas} placeholder="Precios, días de entrega, condiciones" /></label>
        <button className="boton">{editando ? 'Guardar cambios' : 'Agregar proveedor'}</button>
        {editando && <button type="button" className="boton borde" onClick={() => setEditando(null)}>Cancelar edición</button>}
      </form>
      {!lista.length && <p className="vacio">{buscar ? 'Ningún proveedor coincide con la búsqueda.' : 'Todavía no hay proveedores cargados.'}</p>}
      <ul className="reservas">
        {lista.map((p) => (
          <li key={p.id} className="tarjeta prov-item">
            <Store size={30} />
            <div>
              <strong>{p.nombre}</strong>
              {p.rubro && <p>{p.rubro}</p>}
              {p.contacto && <p><UserRound size={15} /> {p.contacto}</p>}
              {p.telefono && <p><Phone size={15} /> <a href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}>{p.telefono}</a></p>}
              {p.email && <p><Mail size={15} /> <a href={`mailto:${p.email}`}>{p.email}</a></p>}
              {p.notas && <p>{p.notas}</p>}
              <p className="prov-acciones">
                {p.whatsapp && <a className="boton chico" href={`https://wa.me/${p.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp</a>}
                {p.telefono && <a className="boton chico borde" href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}><Phone size={18} /> Llamar</a>}
              </p>
            </div>
            <div className="admin-acciones">
              <button className="enlace" aria-label="Editar proveedor" onClick={() => { setEditando(p.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Pencil size={22} /></button>
              <button className="enlace" aria-label="Borrar proveedor" onClick={() => window.confirm(`¿Borrar a ${p.nombre}?`) && pedir(`/admin/proveedores/${p.id}`, 'DELETE')}><Trash2 size={22} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
