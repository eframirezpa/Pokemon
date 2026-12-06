import { useEffect, useState } from 'react'
import i18next from 'i18next'
import { useAutoConfirmar } from '../hooks/useAutoConfirmar'
import { X, BedDouble } from 'lucide-react'
import { apiFetch } from '../api'
import PokeballSpinner from './PokeballSpinner'
import BotonDado from './dados/BotonDado'

// Ventana de descanso del entrenador.
//
// El DM aprueba el descanso en la mesa, no en la app: por eso ambos botones
// pasan primero por una confirmación que solo deja seguir si dice que sí.
//
// El largo lo pueden tomar varios a la vez (casillas); el corto lo toma uno
// solo (radio) y además gasta dados de golpe con una tirada que escribe el
// jugador, igual que en la subida de nivel.
//
// Pasos: menu → confirma → elige → [corto: dados → tirada] → listo
export default function DescansoModal({ personajeId, onClose, onDone }) {
  const [paso, setPaso]   = useState('menu')
  const [tipo, setTipo]   = useState(null)      // 'long' | 'short'
  const [data, setData]   = useState(null)      // { entrenador, pokemons }
  const [sel, setSel]     = useState([])        // ids elegidos (largo)
  const [uno, setUno]     = useState(null)      // elegido (corto)
  // Se guarda como TEXTO mientras se escribe. Normalizarlo en cada tecla impedía
  // borrar el dígito para teclear otro: el campo vacío valía 0, se corregía a 1,
  // y el siguiente dígito formaba un número de dos cifras que se recortaba al
  // máximo. Se acota al salir del campo y al continuar.
  const [dados, setDados] = useState('1')
  const [tirada, setTirada] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [hecho, setHecho] = useState(null)

  useEffect(() => {
    let vivo = true
    apiFetch(`/personaje/${personajeId}/rest`)
      .then(r => r.json())
      .then(d => { if (vivo) setData(d) })
      .catch(() => { if (vivo) setError(i18next.t('sala:DescansoModal.noSePudoCargar')) })
    return () => { vivo = false }
  }, [personajeId])

  const ENTRENADOR = 'trainer'
  const nombreDe = clave => clave === ENTRENADOR
    ? (data?.entrenador?.nombre || i18next.t('comun:nombres.entrenador'))
    : (data?.pokemons.find(p => p.id === clave)?.apodo || 'Pokémon')

  // Dado y disponibles del elegido en el descanso corto
  const elegido = uno === ENTRENADOR ? data?.entrenador : data?.pokemons.find(p => p.id === uno)
  // Valor efectivo: lo que se envía y con lo que se calculan los topes
  const nDados = Math.min(Math.max(1, parseInt(dados, 10) || 1), Math.max(1, elegido?.dados || 1))
  const maxTirada = nDados * (elegido?.cara || 6)

  const toggle = clave => setSel(prev => prev.includes(clave) ? prev.filter(x => x !== clave) : [...prev, clave])

  const empezar = t => { setTipo(t); setError(''); setPaso('confirma') }

  const confirmarDM = si => {
    if (!si) return onClose()
    setSel([]); setUno(null); setDados('1'); setTirada(''); setError('')
    setPaso('elige')
  }

  const enviarLargo = async () => {
    setEnviando(true); setError('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/rest/long`, {
        method: 'POST',
        body: JSON.stringify({
          entrenador: sel.includes(ENTRENADOR),
          pokemons: sel.filter(x => x !== ENTRENADOR),
        }),
      })
      const j = await res.json()
      if (!res.ok) { setError(j.error || i18next.t('sala:DescansoModal.noSePudoAplicar')); return }
      setHecho({ tipo: 'long', ...j })
      setPaso('listo')
      onDone?.()
    } catch { setError(i18next.t('sala:DescansoModal.noSePudoAplicar')) }
    finally { setEnviando(false) }
  }

  const enviarCorto = async () => {
    const n = Number(tirada)
    if (!Number.isFinite(n) || n < nDados || n > maxTirada) {
      setError(i18next.t('sala:DescansoModal.laTiradaDebeEstar', { nDados, maxTirada }))
      return
    }
    setEnviando(true); setError('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/rest/short`, {
        method: 'POST',
        body: JSON.stringify({
          objetivo: uno === ENTRENADOR ? 'trainer' : 'pokemon',
          idpp: uno === ENTRENADOR ? null : uno,
          dados: nDados, resultado: n,
        }),
      })
      const j = await res.json()
      if (!res.ok) { setError(j.error || i18next.t('sala:DescansoModal.noSePudoAplicar')); return }
      setHecho({ tipo: 'short', nombre: nombreDe(uno), ...j })
      setPaso('listo')
      onDone?.()
    } catch { setError(i18next.t('sala:DescansoModal.noSePudoAplicar')) }
    finally { setEnviando(false) }
  }

  // Con el dado de la app la tirada ya está decidida: se aplica sola
  const auto = useAutoConfirmar(paso === 'tirada' && tirada !== '' && !enviando, enviarCorto, 1000)

  const titulo = paso === 'dados' || paso === 'tirada' ? 'Short rest'
    : paso === 'listo' ? 'Descanso aplicado'
    : i18next.t('sala:DescansoModal.tomarUnDescanso')

  // Sin puntos de vida no se descansa: el largo cura y repone, no revive.
  const filas = data ? [
    {
      clave: ENTRENADOR, nombre: data.entrenador.nombre, caido: data.entrenador.caido,
      sub: data.entrenador.caido ? i18next.t('sala:DescansoModal.entrenadorSinPuntosDe')
        : `Entrenador · ${data.entrenador.dados}/${data.entrenador.dados_max} dados`,
    },
    ...data.pokemons.map(p => ({
      clave: p.id, nombre: p.apodo, caido: p.caido,
      sub: p.caido ? i18next.t('sala:DescansoModal.sinPuntosDeVida') : `${p.dados}/${p.dados_max} dados`,
    })),
  ] : []

  // En el corto solo tiene sentido quien conserve algún dado
  const filasCorto = filas.filter(f => (f.clave === ENTRENADOR ? data.entrenador.dados : data.pokemons.find(p => p.id === f.clave)?.dados) > 0)
  const elegibles = tipo === 'long' ? filas : filasCorto

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between gap-2">
          <h3 className="font-bold text-texto flex items-center gap-2">
            <BedDouble size={18} className="text-texto-2" />
            {titulo}
            {(paso === 'dados' || paso === 'tirada') && (
              <span className="text-texto-2 font-normal truncate">· {nombreDe(uno)}</span>
            )}
          </h3>
          <button onClick={onClose} aria-label={i18next.t('sala:DescansoModal.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
        </div>

        <div className="px-5 py-4 overflow-y-auto">
          {!data && !error && (
            <p className="text-sm text-texto-2 flex items-center gap-2"><PokeballSpinner size={15} /> {' '}{i18next.t('sala:DescansoModal.cargando')}</p>
          )}

          {/* Menú */}
          {paso === 'menu' && data && (
            <div className="space-y-2">
              <button onClick={() => empezar('long')}
                className="w-full text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-2.5 rounded-lg transition-colors">
                {i18next.t('sala:DescansoModal.longRest')}
              </button>
              <button onClick={() => empezar('short')}
                className="w-full text-sm font-bold text-texto bg-relleno-2 hover:bg-elevada px-4 py-2.5 rounded-lg transition-colors">
                {i18next.t('sala:DescansoModal.shortRest')}
              </button>
            </div>
          )}

          {/* Visto bueno del DM */}
          {paso === 'confirma' && (
            <div className="space-y-4">
              <p className="text-sm text-texto">
                ¿El {tipo === 'long' ? i18next.t('sala:DescansoModal.long') : i18next.t('sala:DescansoModal.short')} {' '}{i18next.t('sala:DescansoModal.restSeEncuentraAprobado')}
              </p>
              <div className="flex gap-2">
                <button onClick={() => confirmarDM(true)}
                  className="flex-1 text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-2 rounded-lg transition-colors">Sí</button>
                <button onClick={() => confirmarDM(false)}
                  className="flex-1 text-sm font-semibold text-texto bg-relleno-2 hover:bg-elevada px-4 py-2 rounded-lg transition-colors">No</button>
              </div>
            </div>
          )}

          {/* Quiénes descansan */}
          {paso === 'elige' && data && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-texto">
                {tipo === 'long' ? i18next.t('sala:DescansoModal.quienesTomaranElDescanso') : i18next.t('sala:DescansoModal.quienTomaElDescanso')}
              </p>
              <div className="space-y-1">
                {elegibles.map(f => (
                  <label key={f.clave}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${f.caido ? 'opacity-50 cursor-not-allowed' : 'hover:bg-relleno cursor-pointer'}`}>
                    <input
                      type={tipo === 'long' ? 'checkbox' : 'radio'}
                      name="descansante"
                      disabled={f.caido}
                      checked={tipo === 'long' ? sel.includes(f.clave) : uno === f.clave}
                      onChange={() => tipo === 'long' ? toggle(f.clave) : setUno(f.clave)}
                      className="shrink-0 accent-indigo-600 disabled:cursor-not-allowed" />
                    <span className="min-w-0">
                      <span className="block text-sm text-texto truncate">{f.nombre}</span>
                      <span className={`block text-[12px] ${f.caido ? 'text-peligro font-semibold' : 'text-texto-2'}`}>{f.sub}</span>
                    </span>
                  </label>
                ))}
                {tipo === 'short' && filasCorto.length === 0 && (
                  <p className="text-xs text-texto-2 italic">{i18next.t('sala:DescansoModal.nadieConservaDadosDe')}</p>
                )}
              </div>
            </div>
          )}

          {/* Corto: cuántos dados */}
          {paso === 'dados' && elegido && (
            <div className="space-y-3">
              <p className="text-sm text-texto">{i18next.t('sala:DescansoModal.cuantosHitDiceVa')}</p>
              <input type="number" min={1} max={elegido.dados} value={dados}
                onChange={e => setDados(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={() => setDados(String(nDados))}
                className="w-full px-3 py-2 text-sm text-center text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              <p className="text-[12px] text-texto-2">{i18next.t('sala:DescansoModal.disponibles', { dados: elegido.dados })}</p>
            </div>
          )}

          {/* Corto: la tirada */}
          {paso === 'tirada' && elegido && (
            <div className="space-y-3">
              <p className="text-sm text-texto">
                {i18next.t('sala:DescansoModal.lanza')}{' '} <span className="font-bold">{nDados}</span> {nDados === 1 ? i18next.t('sala:DescansoModal.dado') : i18next.t('sala:DescansoModal.dados')} de{' '}
                <span className="font-bold">{elegido.hit_dice || `d${elegido.cara}`}</span>
              </p>
              <div className="flex items-center gap-2">
                <input type="number" min={nDados} max={maxTirada} value={tirada} autoFocus
                  onChange={e => { auto.desarmar(); setTirada(e.target.value) }}
                  placeholder={i18next.t('sala:DescansoModal.entreY', { nDados, maxTirada })}
                  className="w-full px-3 py-2 text-sm text-center text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                {/* Solo los dados: el modificador de CON lo suma el servidor */}
                <BotonDado notacion={`${nDados}d${elegido.cara || 6}`} usar="dado" etiqueta={i18next.t('sala:DescansoModal.descansoCorto')}
                  onResultado={v => { setTirada(String(v)); auto.armar() }} className="w-9 h-9" />
              </div>
              <p className="text-[12px] text-texto-2">
                {i18next.t('sala:DescansoModal.alResultadoSeLe')}
              </p>
            </div>
          )}

          {/* Resultado */}
          {paso === 'listo' && hecho && (
            <div className="space-y-2 text-sm text-texto">
              {hecho.tipo === 'long' ? (
                <>
                  <p>{i18next.t('sala:DescansoModal.descansoLargoAplicado')}</p>
                  <ul className="text-[12px] text-texto-2 list-disc pl-5 space-y-0.5">
                    {hecho.entrenador && <li>{i18next.t('sala:DescansoModal.recuperado', { nombre: data.entrenador.nombre })}</li>}
                    {hecho.pokemons?.length > 0 && <li>{i18next.t('sala:DescansoModal.pokemonRecuperados', { length: hecho.pokemons.length })}</li>}
                    {hecho.movimientos > 0 && <li>{i18next.t('sala:DescansoModal.movimientosConSusPp', { movimientos: hecho.movimientos })}</li>}
                    {hecho.recursos > 0 && <li>{i18next.t('sala:DescansoModal.recursosDeRutaAl', { recursos: hecho.recursos })}</li>}
                  </ul>
                  {hecho.omitidos?.length > 0 && (
                    <p className="text-[12px] text-tinte">
                      {i18next.t('sala:DescansoModal.sinPuntosDeVida2', { v: hecho.omitidos.join(', ') })}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p><span className="font-semibold">{hecho.nombre}</span> {' '}{i18next.t('sala:DescansoModal.recuperoPv', { curado: hecho.curado })}</p>
                  {/* De dónde sale el número: la tirada y lo que puso el CON. Si
                      el modificador es 0 no se menciona, para no añadir ruido. */}
                  {hecho.mod_con != null && hecho.mod_con !== 0 && (
                    <p className="text-[12px] text-texto-2">
                      {i18next.t('sala:DescansoModal.tiradaDeConPor', { tirada: hecho.tirada, v: hecho.bono_con >= 0 ? '+' : '−', v2: Math.abs(hecho.bono_con), v3: ' ', v4: hecho.mod_con >= 0 ? '+' : '−', v5: Math.abs(hecho.mod_con) })}
                    </p>
                  )}
                  <p className="text-[12px] text-texto-2">{i18next.t('sala:DescansoModal.quedaEnDadosSin', { current_hp: hecho.current_hp, max_hp: hecho.max_hp, dados: hecho.dados })}</p>
                </>
              )}
            </div>
          )}

          {error && <p className="text-xs text-peligro font-medium mt-3">{error}</p>}
        </div>

        {/* Pie */}
        {paso !== 'confirma' && paso !== 'menu' && (
          <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
            {paso === 'listo' ? (
              <button onClick={onClose}
                className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">{i18next.t('sala:DescansoModal.cerrar')}</button>
            ) : (
              <>
                <button onClick={onClose} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('sala:DescansoModal.cancelar')}</button>
                {paso === 'elige' && tipo === 'long' && (
                  <button onClick={enviarLargo} disabled={sel.length === 0 || enviando}
                    className="text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                    {enviando ? i18next.t('sala:DescansoModal.aplicando') : i18next.t('sala:DescansoModal.confirmar')}
                  </button>
                )}
                {paso === 'elige' && tipo === 'short' && (
                  <button onClick={() => { setPaso('dados'); setDados('1') }} disabled={uno == null}
                    className="text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                    {i18next.t('sala:DescansoModal.confirmar')}
                  </button>
                )}
                {paso === 'dados' && (
                  <button onClick={() => { setDados(String(nDados)); setPaso('tirada'); setTirada('') }}
                    className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">
                    {i18next.t('sala:DescansoModal.continuar')}
                  </button>
                )}
                {paso === 'tirada' && (
                  <button onClick={enviarCorto} disabled={enviando || tirada === ''}
                    className="text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                    {enviando ? i18next.t('sala:DescansoModal.aplicando') : i18next.t('sala:DescansoModal.confirmar')}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
