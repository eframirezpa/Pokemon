import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import Hoja from './ui/Hoja'
import Boton from './ui/Boton'
import { GrupoCampos, CampoFila, Aviso } from './ui/CampoFila'

const ROLE_REDIRECT = {
  master:     '/dashboard/master',
  trainer:    '/dashboard/trainer',
  espectador: '/dashboard/espectador',
}

const TITULOS = { login: 'Iniciar sesión', registro: 'Crear cuenta', olvide: 'Recuperar contraseña' }

// Ventana de acceso: logo, los campos en una lista agrupada y el botón morado.
// Tiene tres modos: entrar, crear cuenta (llega un correo para confirmarla) y
// olvidé mi contraseña (llega un enlace para cambiarla).
// Escape, el velo y "Cancelar" la cierran (Escape lo maneja la Hoja).
export default function LoginModal({ onClose, aviso = null, modoInicial = 'login' }) {
  const { login }   = useAuth()
  const navigate    = useNavigate()

  const [modo, setModo]             = useState(modoInicial)
  const [userName, setUserName]     = useState('')
  const [email, setEmail]           = useState('')
  const [password, setPassword]     = useState('')
  const [password2, setPassword2]   = useState('')
  const [error, setError]           = useState('')
  const [hecho, setHecho]           = useState('')
  const [loading, setLoading]       = useState(false)

  const cambiarModo = (m) => { setModo(m); setError(''); setHecho(''); setPassword(''); setPassword2('') }

  const enviar = async (ruta, cuerpo) => {
    const res = await apiFetch(ruta, { method: 'POST', body: JSON.stringify(cuerpo) })
    const data = await res.json().catch(() => ({}))
    return { res, data }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setHecho('')
    if (modo === 'registro' && password !== password2) { setError('Las contraseñas no coinciden.'); return }
    setLoading(true)
    try {
      if (modo === 'login') {
        const { res, data } = await enviar('/auth/login', { user_name: userName, user_password: password })
        if (!res.ok) { setError(data.error || 'Error al iniciar sesión'); return }
        // await: login busca el sprite personal antes de guardar al usuario, y
        // navegar antes de eso mostraría un instante el avatar del catálogo
        await login(data)
        onClose()
        navigate(ROLE_REDIRECT[data.user.role] ?? '/')
      } else if (modo === 'registro') {
        const { res, data } = await enviar('/auth/registro', { user_name: userName, user_email: email, user_password: password })
        if (!res.ok) { setError(data.error || 'No se pudo crear la cuenta'); return }
        setHecho(`Te enviamos un correo a ${data.email}. Abre el enlace para activar tu cuenta (vale 24 horas).`)
      } else {
        const { res, data } = await enviar('/auth/olvide', { identificador: userName })
        if (!res.ok) { setError(data.error || 'No se pudo enviar el correo'); return }
        setHecho('Si la cuenta tiene un correo confirmado, te llegará un enlace para cambiar la contraseña (vale 1 hora). Si no tiene correo, pídele al DM que te la cambie.')
      }
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  const boton = {
    login:    loading ? 'Entrando…' : 'Entrar',
    registro: loading ? 'Creando…' : 'Crear cuenta',
    olvide:   loading ? 'Enviando…' : 'Enviar enlace',
  }[modo]

  return (
    <Hoja onClose={onClose} ancho="sm:max-w-[400px]">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 pt-3 sm:pt-5">
        <span className="self-center w-[52px] h-[52px] rounded-[14px] bg-acento text-white grid place-items-center" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-[30px] h-[30px]">
            <circle cx="12" cy="12" r="9" /><path d="M3 12h6M15 12h6" /><circle cx="12" cy="12" r="3" />
          </svg>
        </span>
        <h2 className="text-[22px] font-bold tracking-[-.02em] text-center">{TITULOS[modo]}</h2>
        {modo === 'olvide' && (
          <p className="text-[13px] text-texto-2 text-center -mt-2">Escribe tu usuario o tu correo y te mandamos un enlace.</p>
        )}

        {!hecho && (
          <GrupoCampos>
            <CampoFila etiqueta="Usuario" type="text" value={userName}
              onChange={e => setUserName(e.target.value)} autoFocus required
              placeholder={modo === 'registro' ? 'Cómo te verán en la mesa' : 'Tu usuario o correo'}
              autoComplete="username" maxLength={modo === 'registro' ? 30 : 254} />
            {modo === 'registro' && (
              <CampoFila etiqueta="Correo" type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="tu@correo.com" required autoComplete="email" />
            )}
            {modo !== 'olvide' && (
              <CampoFila etiqueta="Contraseña" type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder={modo === 'registro' ? 'Mínimo 8 caracteres' : 'Tu contraseña'} required
                minLength={modo === 'registro' ? 8 : undefined}
                autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} />
            )}
            {modo === 'registro' && (
              <CampoFila etiqueta="Repetir" type="password" value={password2} onChange={e => setPassword2(e.target.value)}
                placeholder="La misma contraseña" required autoComplete="new-password" />
            )}
          </GrupoCampos>
        )}

        {/* Motivo por el que se abrió solo (p. ej. la sesión venció). Cede el
            sitio en cuanto hay un error real del formulario. */}
        {aviso && !error && modo === 'login' && <Aviso>{aviso}</Aviso>}
        {error && <Aviso tipo="error">{error}</Aviso>}
        {hecho && <Aviso tipo="ok">{hecho}</Aviso>}

        {!hecho && <Boton type="submit" tamano="lg" disabled={loading}>{boton}</Boton>}

        <div className="flex flex-col items-center gap-0.5">
          {modo === 'login' && (
            <>
              <Boton variante="plano" onClick={() => cambiarModo('olvide')} className="h-8">¿Olvidaste tu contraseña?</Boton>
              <Boton variante="plano" onClick={() => cambiarModo('registro')} className="h-8">Crear una cuenta</Boton>
            </>
          )}
          {modo !== 'login' && (
            <Boton variante="plano" onClick={() => cambiarModo('login')} className="h-8">Volver a iniciar sesión</Boton>
          )}
          <Boton variante="plano" onClick={onClose} className="h-8 text-texto-2">Cancelar</Boton>
        </div>
      </form>
    </Hoja>
  )
}
