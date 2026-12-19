import { useState } from 'react'
import { CircleCheck, CreditCard, Plug, Unplug } from 'lucide-react'

const PASOS = [
  <>Ingresá a <strong>login.payoneer.com</strong> con tu cuenta de Payoneer. Payoneer tiene que haber habilitado <strong>Checkout</strong> en esa cuenta; si no aparece en el menú, pedíselo a Payoneer desde su sección de ayuda.</>,
  <>En el menú de la izquierda entrá a <strong>Checkout</strong> y después a <strong>API Access</strong>.</>,
  <>Arriba a la derecha fijate si dice <strong>TEST</strong> o <strong>LIVE</strong>. Empezá en <strong>TEST</strong> para probar sin cobrar de verdad. Cada entorno tiene su propio token y su propio código de tienda.</>,
  <>Tocá <strong>Generate Token</strong>, escribí un nombre (por ejemplo "Web Terranea") y tocá <strong>Generate</strong>. Copiá el token enseguida: Payoneer lo muestra una sola vez.</>,
  <>En esa misma página copiá el <strong>API Username</strong>. Es el usuario de la API (también se lo llama código de comercio).</>,
  <>Pasá a la pestaña <strong>Store Codes</strong> y copiá el <strong>Store code</strong> de tu tienda.</>,
  <>Pegá los tres datos acá abajo, elegí el mismo entorno (prueba o real) y tocá <strong>Guardar</strong>. Después tocá <strong>Probar conexión</strong>.</>,
  <>Cuando la prueba en TEST salga bien, repetí los pasos 3 a 7 en <strong>LIVE</strong> y elegí "Cobros reales" para empezar a cobrar.</>,
]

export default function PayoneerConexion({ datos, pedir }) {
  const p = datos.payoneer || {}
  const [v, setV] = useState({ usuario: p.usuario || '', tienda: p.tienda || '', modo: p.modo || 'prueba', token: '' })
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const poner = (k) => (e) => { setMsg(null); setV({ ...v, [k]: e.target.value }) }

  const guardar = async (e) => {
    e.preventDefault()
    const r = await pedir('/admin/payoneer', 'PUT', v)
    if (r) { setV({ ...v, token: '' }); setMsg({ ok: true, texto: 'Datos guardados. Ahora tocá "Probar conexión".' }) }
  }
  const probar = async () => {
    setOcupado(true)
    const r = await pedir('/admin/payoneer/probar', 'POST')
    setOcupado(false)
    if (r) setMsg({ ok: r.ok, texto: r.mensaje })
  }
  const desconectar = async () => {
    if (!window.confirm('¿Desconectar Payoneer? La web vuelve a pedir el pago de forma manual.')) return
    if (await pedir('/admin/payoneer', 'DELETE')) { setV({ usuario: '', tienda: '', modo: 'prueba', token: '' }); setMsg(null) }
  }

  return (
    <section className="payoneer-conexion">
      <h3><CreditCard size={24} /> Cobrar con Payoneer desde la web</h3>
      <div className="tarjeta dolar">
        {p.activo ? <CircleCheck size={28} /> : <Plug size={28} />}
        <div>
          <strong>{p.activo ? `Conectado en modo ${p.modo === 'real' ? 'real' : 'de prueba'}` : p.completo ? 'Datos guardados, falta probar la conexión' : 'Todavía no está conectado'}</strong>
          <p>{p.activo ? 'Los huéspedes que eligen Payoneer pagan la seña en la página de Payoneer y la reserva se confirma sola cuando el pago se acredita.' : 'Mientras no esté conectado, el huésped paga por Payoneer a tu cuenta y vos registrás el cobro a mano.'}</p>
        </div>
      </div>

      <details className="instructivo">
        <summary>Cómo conseguir los datos en Payoneer</summary>
        <ol className="pasos">{PASOS.map((t, i) => <li key={i}>{t}</li>)}</ol>
        <p>Payoneer cobra una comisión por cada pago con tarjeta que se hace por Checkout. Consultá el porcentaje en las condiciones de tu cuenta antes de pasar a cobros reales.</p>
      </details>

      <form className="formulario" onSubmit={guardar} autoComplete="off">
        <label>Usuario de la API (API Username)<input value={v.usuario} onChange={poner('usuario')} required autoComplete="off" spellCheck="false" /></label>
        <label>Token de pago (Payment token)<input type="password" value={v.token} onChange={poner('token')} placeholder={p.conToken ? 'Guardado. Pegá uno nuevo solo si querés cambiarlo' : ''} required={!p.conToken} autoComplete="new-password" spellCheck="false" /></label>
        <label>Código de tienda (Store code)<input value={v.tienda} onChange={poner('tienda')} required autoComplete="off" spellCheck="false" /></label>
        <fieldset className="medios">
          <legend>Entorno de Payoneer de estos datos</legend>
          <label className="medio"><input type="radio" name="modo" checked={v.modo === 'prueba'} onChange={() => { setMsg(null); setV({ ...v, modo: 'prueba' }) }} /><span>Pruebas (TEST), no se cobra de verdad</span></label>
          <label className="medio"><input type="radio" name="modo" checked={v.modo === 'real'} onChange={() => { setMsg(null); setV({ ...v, modo: 'real' }) }} /><span>Cobros reales (LIVE)</span></label>
        </fieldset>
        <button className="boton grande">Guardar</button>
      </form>

      {msg && <div className="aviso" role="status" style={msg.ok ? { background: '#d6ead3', color: '#1c4a17' } : undefined}><p>{msg.texto}</p></div>}
      <div className="acciones-reserva">
        {p.completo && <button type="button" className="boton borde" onClick={probar} disabled={ocupado}><Plug size={18} />{ocupado ? 'Probando...' : 'Probar conexión'}</button>}
        {(p.completo || p.usuario) && <button type="button" className="enlace" onClick={desconectar}><Unplug size={18} />Desconectar</button>}
      </div>
    </section>
  )
}
