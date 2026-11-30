import { useEffect, useState } from 'react'
import { Mail, KeyRound, Clock } from 'lucide-react'
import { apiFetch } from '../api'
import Hoja from './ui/Hoja'
import Boton from './ui/Boton'
import { GrupoCampos, CampoFila, Aviso } from './ui/CampoFila'

// "Mi cuenta": el correo asociado (para recuperar la contraseña) y el cambio
// de contraseña. El correo nuevo se asocia al abrir el enlace que le llega.
export default function CuentaModal({ onClose }) {
  const [cuenta, setCuenta] = useState(null)
  const [errorCarga, setErrorCarga] = useState('')

  const [email, setEmail] = useState('')
  const [passCorreo, setPassCorreo] = useState('')
  const [msgCorreo, setMsgCorreo] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [nueva2, setNueva2] = useState('')
  const [msgPass, setMsgPass] = useState(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    apiFetch('/auth/cuenta')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setCuenta(d) })
      .catch(e => setErrorCarga(e.message || 'No se pudo cargar tu cuenta'))
  }, [])

  const post = async (ruta, cuerpo) => {
    const r = await apiFetch(ruta, { method: 'POST', body: JSON.stringify(cuerpo) })
    return { ok: r.ok, data: await r.json().catch(() => ({})) }
  }

  const pedirCorreo = async (e) => {
    e.preventDefault()
    setMsgCorreo(null)
    setEnviando(true)
    try {
      const { ok, data } = await post('/auth/cuenta/correo', { user_email: email, user_password: passCorreo })
      if (!ok) { setMsgCorreo({ tipo: 'error', texto: data.error }); return }
      setCuenta(c => ({ ...c, email_pendiente: data.email_pendiente }))
      setEmail(''); setPassCorreo('')
      setMsgCorreo({ tipo: 'ok', texto: `Te enviamos un enlace a ${data.email_pendiente}. Ábrelo para asociarlo (vale 24 horas).` })
    } catch { setMsgCorreo({ tipo: 'error', texto: 'No se pudo conectar con el servidor' }) }
    finally { setEnviando(false) }
  }

  const cambiarPass = async (e) => {
    e.preventDefault()
    setMsgPass(null)
    if (nueva !== nueva2) { setMsgPass({ tipo: 'error', texto: 'Las contraseñas nuevas no coinciden.' }); return }
    setGuardando(true)
    try {
      const { ok, data } = await post('/auth/cuenta/password', { actual, nueva })
      if (!ok) { setMsgPass({ tipo: 'error', texto: data.error }); return }
      setActual(''); setNueva(''); setNueva2('')
      setMsgPass({ tipo: 'ok', texto: 'Contraseña cambiada.' })
    } catch { setMsgPass({ tipo: 'error', texto: 'No se pudo conectar con el servidor' }) }
    finally { setGuardando(false) }
  }

  const titulo = (Icono, texto) => (
    <h3 className="flex items-center gap-2 text-[13px] font-semibold text-texto-2 px-1">
      <Icono size={15} className="text-tinte" aria-hidden /> {texto}
    </h3>
  )

  return (
    <Hoja titulo="Mi cuenta" onClose={onClose} ancho="sm:max-w-[440px]">
      <div className="flex flex-col gap-6 pb-2">
        {errorCarga && <Aviso tipo="error">{errorCarga}</Aviso>}
        {cuenta && (
          <>
            <form onSubmit={pedirCorreo} className="flex flex-col gap-2.5">
              {titulo(Mail, 'Correo')}
              <div className="bg-superficie rounded-grupo px-4 py-3 text-[15px]">
                {cuenta.user_email
                  ? <>Asociado: <b>{cuenta.user_email}</b></>
                  : <span className="text-texto-2">Sin correo. Agrégalo para poder recuperar tu contraseña.</span>}
                {cuenta.email_pendiente && (
                  <p className="flex items-center gap-1.5 text-[13px] text-aviso mt-1">
                    <Clock size={13} aria-hidden /> Esperando confirmación: {cuenta.email_pendiente}
                  </p>
                )}
              </div>
              <GrupoCampos>
                <CampoFila etiqueta={cuenta.user_email ? 'Nuevo' : 'Correo'} ancho="w-[100px]" type="email" value={email}
                  onChange={e => setEmail(e.target.value)} placeholder="tu@correo.com" required autoComplete="email" />
                <CampoFila etiqueta="Contraseña" ancho="w-[100px]" type="password" value={passCorreo}
                  onChange={e => setPassCorreo(e.target.value)} placeholder="Tu contraseña actual" required autoComplete="current-password" />
              </GrupoCampos>
              {msgCorreo && <Aviso tipo={msgCorreo.tipo}>{msgCorreo.texto}</Aviso>}
              <Boton type="submit" disabled={enviando} className="self-end">{enviando ? 'Enviando…' : 'Enviar enlace de confirmación'}</Boton>
            </form>

            <form onSubmit={cambiarPass} className="flex flex-col gap-2.5">
              {titulo(KeyRound, 'Contraseña')}
              <GrupoCampos>
                <CampoFila etiqueta="Actual" ancho="w-[100px]" type="password" value={actual} onChange={e => setActual(e.target.value)}
                  required autoComplete="current-password" />
                <CampoFila etiqueta="Nueva" ancho="w-[100px]" type="password" value={nueva} onChange={e => setNueva(e.target.value)}
                  placeholder="Mínimo 8 caracteres" minLength={8} required autoComplete="new-password" />
                <CampoFila etiqueta="Repetir" ancho="w-[100px]" type="password" value={nueva2} onChange={e => setNueva2(e.target.value)}
                  required autoComplete="new-password" />
              </GrupoCampos>
              {msgPass && <Aviso tipo={msgPass.tipo}>{msgPass.texto}</Aviso>}
              <Boton type="submit" disabled={guardando} className="self-end">{guardando ? 'Guardando…' : 'Cambiar contraseña'}</Boton>
            </form>
          </>
        )}
      </div>
    </Hoja>
  )
}
