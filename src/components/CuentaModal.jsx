import { useEffect, useState } from 'react'
import { Mail, KeyRound, Clock, Languages } from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { IDIOMAS } from '../lib/idioma'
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

  const { t, i18n } = useTranslation(['cuenta', 'acceso', 'comun'])
  const { updateIdioma } = useAuth()
  const [msgIdioma, setMsgIdioma] = useState(null)
  const [guardandoIdioma, setGuardandoIdioma] = useState(false)

  useEffect(() => {
    apiFetch('/auth/cuenta')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setCuenta(d) })
      .catch(e => setErrorCarga(e.message || true))   // true: el texto genérico, en el idioma actual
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
      setMsgCorreo({ tipo: 'ok', texto: t('correo.enviado', { email: data.email_pendiente }) })
    } catch { setMsgCorreo({ tipo: 'error', texto: t('comun:errores.conexion') }) }
    finally { setEnviando(false) }
  }

  const cambiarPass = async (e) => {
    e.preventDefault()
    setMsgPass(null)
    if (nueva !== nueva2) { setMsgPass({ tipo: 'error', texto: t('acceso:mensajes.noCoinciden') }); return }
    setGuardando(true)
    try {
      const { ok, data } = await post('/auth/cuenta/password', { actual, nueva })
      if (!ok) { setMsgPass({ tipo: 'error', texto: data.error }); return }
      setActual(''); setNueva(''); setNueva2('')
      setMsgPass({ tipo: 'ok', texto: t('contrasena.cambiada') })
    } catch { setMsgPass({ tipo: 'error', texto: t('comun:errores.conexion') }) }
    finally { setGuardando(false) }
  }

  // Se aplica al momento; si el servidor no lo guarda, se vuelve al anterior
  const elegirIdioma = async (codigo) => {
    const anterior = i18n.language
    if (codigo === anterior || guardandoIdioma) return
    setMsgIdioma(null)
    setGuardandoIdioma(true)
    updateIdioma(codigo)
    try {
      const r = await apiFetch('/auth/cuenta/idioma', { method: 'PUT', body: JSON.stringify({ idioma: codigo }) })
      if (!r.ok) throw new Error()
      setMsgIdioma({ tipo: 'ok', texto: t('idioma.guardado', { nombre: IDIOMAS.find(i => i.codigo === codigo)?.nombre }) })
    } catch {
      updateIdioma(anterior)
      setMsgIdioma({ tipo: 'error', texto: t('idioma.error') })
    } finally { setGuardandoIdioma(false) }
  }

  const titulo = (Icono, texto) => (
    <h3 className="flex items-center gap-2 text-[13px] font-semibold text-texto-2 px-1">
      <Icono size={15} className="text-tinte" aria-hidden /> {texto}
    </h3>
  )

  return (
    <Hoja titulo={t('titulo')} onClose={onClose} ancho="sm:max-w-[440px]">
      <div className="flex flex-col gap-6 pb-2">
        {errorCarga && <Aviso tipo="error">{errorCarga === true ? t('errorCarga') : errorCarga}</Aviso>}
        {cuenta && (
          <>
            <div className="flex flex-col gap-2.5">
              {titulo(Languages, t('idioma.titulo'))}
              <div role="radiogroup" aria-label={t('idioma.titulo')} className="grid grid-cols-2 gap-1 bg-superficie rounded-grupo p-1">
                {IDIOMAS.map(i => {
                  const activo = i18n.language === i.codigo
                  return (
                    <button key={i.codigo} type="button" role="radio" aria-checked={activo} lang={i.codigo}
                      disabled={guardandoIdioma} onClick={() => elegirIdioma(i.codigo)}
                      className={`rounded-lg py-2 text-[15px] font-semibold transition-colors ${
                        activo ? 'bg-acento text-white shadow' : 'text-texto-2 hover:text-texto'}`}>
                      {i.nombre}
                    </button>
                  )
                })}
              </div>
              <p className="text-[13px] text-texto-2 px-1">{t('idioma.ayuda')}</p>
              {msgIdioma && <Aviso tipo={msgIdioma.tipo}>{msgIdioma.texto}</Aviso>}
            </div>

            <form onSubmit={pedirCorreo} className="flex flex-col gap-2.5">
              {titulo(Mail, t('correo.titulo'))}
              <div className="bg-superficie rounded-grupo px-4 py-3 text-[15px]">
                {cuenta.user_email
                  ? <Trans t={t} i18nKey="correo.asociado" values={{ email: cuenta.user_email }} components={{ 1: <b /> }} />
                  : <span className="text-texto-2">{t('correo.sinCorreo')}</span>}
                {cuenta.email_pendiente && (
                  <p className="flex items-center gap-1.5 text-[13px] text-aviso mt-1">
                    <Clock size={13} aria-hidden /> {t('correo.pendiente', { email: cuenta.email_pendiente })}
                  </p>
                )}
              </div>
              <GrupoCampos>
                <CampoFila etiqueta={cuenta.user_email ? t('correo.nuevo') : t('correo.titulo')} ancho="w-[100px]" type="email" value={email}
                  onChange={e => setEmail(e.target.value)} placeholder={t('acceso:placeholders.correo')} required autoComplete="email" />
                <CampoFila etiqueta={t('acceso:campos.contrasena')} ancho="w-[100px]" type="password" value={passCorreo}
                  onChange={e => setPassCorreo(e.target.value)} placeholder={t('contrasena.actualPlaceholder')} required autoComplete="current-password" />
              </GrupoCampos>
              {msgCorreo && <Aviso tipo={msgCorreo.tipo}>{msgCorreo.texto}</Aviso>}
              <Boton type="submit" disabled={enviando} className="self-end">{enviando ? t('acceso:botones.enviando') : t('correo.enviar')}</Boton>
            </form>

            <form onSubmit={cambiarPass} className="flex flex-col gap-2.5">
              {titulo(KeyRound, t('contrasena.titulo'))}
              <GrupoCampos>
                <CampoFila etiqueta={t('contrasena.actual')} ancho="w-[100px]" type="password" value={actual} onChange={e => setActual(e.target.value)}
                  required autoComplete="current-password" />
                <CampoFila etiqueta={t('acceso:campos.nueva')} ancho="w-[100px]" type="password" value={nueva} onChange={e => setNueva(e.target.value)}
                  placeholder={t('acceso:placeholders.contrasenaRegistro')} minLength={8} required autoComplete="new-password" />
                <CampoFila etiqueta={t('acceso:campos.repetir')} ancho="w-[100px]" type="password" value={nueva2} onChange={e => setNueva2(e.target.value)}
                  required autoComplete="new-password" />
              </GrupoCampos>
              {msgPass && <Aviso tipo={msgPass.tipo}>{msgPass.texto}</Aviso>}
              <Boton type="submit" disabled={guardando} className="self-end">{guardando ? t('comun:acciones.guardando') : t('contrasena.cambiar')}</Boton>
            </form>
          </>
        )}
      </div>
    </Hoja>
  )
}
