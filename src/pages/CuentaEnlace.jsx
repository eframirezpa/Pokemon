import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, KeyRound } from 'lucide-react'
import { apiFetch } from '../api'
import { useAuth } from '../context/AuthContext'
import { Pagina } from '../components/ui/Pagina'
import Boton from '../components/ui/Boton'
import LoginModal from '../components/LoginModal'
import { GrupoCampos, CampoFila, Aviso } from '../components/ui/CampoFila'

// El enlace se confirma una sola vez aunque React monte la página dos veces
// (StrictMode en desarrollo): la petición queda guardada por token.
const confirmaciones = new Map()
const confirmarUnaVez = (token) => {
  if (!confirmaciones.has(token)) {
    confirmaciones.set(token, apiFetch('/auth/confirmar', { method: 'POST', body: JSON.stringify({ token }) })
      .then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, data: { error: 'No se pudo conectar con el servidor' } })))
  }
  return confirmaciones.get(token)
}

function Tarjeta({ Icono, color, titulo, children }) {
  return (
    <div className="max-w-[420px] mx-auto mt-6 sm:mt-16 bg-superficie rounded-hoja p-6 flex flex-col items-center gap-3 text-center shadow-hoja">
      <span className={`w-14 h-14 rounded-full grid place-items-center ${color}`}><Icono size={30} /></span>
      <h1 className="text-[22px] font-bold tracking-[-.02em]">{titulo}</h1>
      {children}
    </div>
  )
}

// Abre el enlace de "Confirma tu cuenta" o "Confirma tu correo"
function Confirmar({ token }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [estado, setEstado] = useState(null)
  const [login, setLogin] = useState(false)

  useEffect(() => {
    let vivo = true
    confirmarUnaVez(token).then(r => { if (vivo) setEstado(r) })
    return () => { vivo = false }
  }, [token])

  if (!estado) return <Tarjeta Icono={KeyRound} color="bg-relleno text-tinte" titulo="Confirmando…" />
  if (!estado.ok) {
    return (
      <Tarjeta Icono={XCircle} color="bg-peligro/12 text-peligro" titulo="No se pudo confirmar">
        <p className="text-[15px] text-texto-2">{estado.data.error}</p>
        <Boton onClick={() => navigate('/')}>Ir al inicio</Boton>
      </Tarjeta>
    )
  }
  const registro = estado.data.tipo === 'registro'
  return (
    <Tarjeta Icono={CheckCircle2} color="bg-ok/12 text-ok" titulo={registro ? '¡Cuenta activada!' : 'Correo confirmado'}>
      <p className="text-[15px] text-texto-2">
        {registro
          ? <>Ya puedes entrar como <b className="text-texto">{estado.data.user_name}</b>.</>
          : <>Tu cuenta quedó asociada a <b className="text-texto">{estado.data.email}</b>. Con él puedes recuperar tu contraseña.</>}
      </p>
      {user
        ? <Boton onClick={() => navigate(`/dashboard/${user.role}`)}>Ir a mis partidas</Boton>
        : <Boton onClick={() => setLogin(true)}>Iniciar sesión</Boton>}
      {login && <LoginModal onClose={() => setLogin(false)} />}
    </Tarjeta>
  )
}

// Abre el enlace de "Restablece tu contraseña"
function Restablecer({ token }) {
  const navigate = useNavigate()
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [error, setError] = useState('')
  const [listo, setListo] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [login, setLogin] = useState(false)

  const guardar = async (e) => {
    e.preventDefault()
    setError('')
    if (p1 !== p2) { setError('Las contraseñas no coinciden.'); return }
    setCargando(true)
    try {
      const r = await apiFetch('/auth/restablecer', { method: 'POST', body: JSON.stringify({ token, user_password: p1 }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) { setError(data.error || 'No se pudo cambiar la contraseña'); return }
      setListo(true)
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally { setCargando(false) }
  }

  if (listo) {
    return (
      <Tarjeta Icono={CheckCircle2} color="bg-ok/12 text-ok" titulo="Contraseña cambiada">
        <p className="text-[15px] text-texto-2">Ya puedes entrar con tu contraseña nueva.</p>
        <Boton onClick={() => setLogin(true)}>Iniciar sesión</Boton>
        {login && <LoginModal onClose={() => setLogin(false)} />}
      </Tarjeta>
    )
  }
  return (
    <Tarjeta Icono={KeyRound} color="bg-tinte/12 text-tinte" titulo="Nueva contraseña">
      <form onSubmit={guardar} className="w-full flex flex-col gap-3.5 text-left">
        <GrupoCampos>
          <CampoFila etiqueta="Nueva" type="password" value={p1} onChange={e => setP1(e.target.value)}
            placeholder="Mínimo 8 caracteres" minLength={8} required autoFocus autoComplete="new-password" />
          <CampoFila etiqueta="Repetir" type="password" value={p2} onChange={e => setP2(e.target.value)}
            placeholder="La misma contraseña" required autoComplete="new-password" />
        </GrupoCampos>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton type="submit" tamano="lg" disabled={cargando}>{cargando ? 'Guardando…' : 'Guardar contraseña'}</Boton>
        <Boton variante="plano" onClick={() => navigate('/')} className="h-8">Cancelar</Boton>
      </form>
    </Tarjeta>
  )
}

// Páginas de los enlaces que llegan por correo: /confirmar y /restablecer
export default function CuentaEnlace({ accion }) {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  return (
    <Pagina>
      {!token
        ? <Tarjeta Icono={XCircle} color="bg-peligro/12 text-peligro" titulo="Enlace incompleto">
            <p className="text-[15px] text-texto-2">Abre el enlace completo que te llegó al correo.</p>
          </Tarjeta>
        : accion === 'restablecer' ? <Restablecer token={token} /> : <Confirmar token={token} />}
    </Pagina>
  )
}
