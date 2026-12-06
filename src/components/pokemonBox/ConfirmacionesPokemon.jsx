// Ventanas de la caja de Pokémon: liberar (dos avisos) y transferir a otro entrenador.
// Salió de PokemonBox.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { X, AlertTriangle } from 'lucide-react'
import i18next from 'i18next'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'

export default function ConfirmacionesPokemon({ busyAccion, errorAccion, load, nombrePersonaje, onAnuncio, onMoved, personajeId, releaseFor, releaseSure, setBusyAccion, setErrorAccion, setReleaseFor, setReleaseSure, setTransferDest, setTransferFor, trainers, transferDest, transferFor }) {
  return (
    <>
      {/* Liberar Pokémon — primera advertencia */}
      {releaseFor && !releaseSure && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h4 className="font-black text-texto text-base">{i18next.t('ficha:ConfirmacionesPokemon.liberarPokemon')}</h4>
              <p className="text-xs text-texto-2 mt-0.5 truncate">{releaseFor.pokemon_apodo}</p>
            </div>
            <div className="px-5 py-4 flex items-start gap-3">
              <AlertTriangle size={22} className="text-aviso shrink-0 mt-0.5" />
              <p className="text-sm text-texto">
                {i18next.t('ficha:ConfirmacionesPokemon.estasApuntoDeLiberar')}
              </p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
              <button onClick={() => { setReleaseFor(null); setErrorAccion('') }}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:ConfirmacionesPokemon.cancelar')}</button>
              <button onClick={() => setReleaseSure(true)}
                className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">{i18next.t('ficha:ConfirmacionesPokemon.aceptar')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Liberar Pokémon — confirmación final */}
      {releaseFor && releaseSure && (
        <div className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-[16rem] shadow-hoja overflow-hidden">
            <div className="px-5 py-5 text-center">
              <AlertTriangle size={26} className="text-peligro mx-auto mb-2" />
              <p className="text-base font-black text-texto">{i18next.t('ficha:ConfirmacionesPokemon.totalmenteSeguro')}</p>
              {errorAccion && <p className="text-xs text-peligro font-medium mt-2">{errorAccion}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-center gap-2">
              <button onClick={() => { setReleaseSure(false); setReleaseFor(null); setErrorAccion('') }} disabled={busyAccion}
                className="text-sm font-bold text-texto bg-relleno-2 hover:bg-elevada disabled:opacity-40 px-5 py-1.5 rounded-lg transition-colors">NO</button>
              <button disabled={busyAccion}
                onClick={async () => {
                  setBusyAccion(true); setErrorAccion('')
                  try {
                    const res = await apiFetch(`/personaje/${personajeId}/pokemon/${releaseFor.id_personaje_pokemon}`, { method: 'DELETE' })
                    if (!res.ok) { const j = await res.json().catch(() => ({})); setErrorAccion(j.error || i18next.t('ficha:ConfirmacionesPokemon.noSePudoLiberar')); return }
                    // Queda en la actividad de la partida, igual que una entrega del máster
                    const apodo = releaseFor.pokemon_apodo || i18next.t('ficha:ConfirmacionesPokemon.suPokemon')
                    onAnuncio?.(i18next.t('comun:nombres.anuncioLibera', { trainer: nombrePersonaje || i18next.t('comun:nombres.entrenador'), apodo }),
                      nombrePersonaje || i18next.t('comun:nombres.entrenador'), apodo)
                    setReleaseSure(false); setReleaseFor(null); load(); onMoved?.()
                  } catch { setErrorAccion(i18next.t('ficha:ConfirmacionesPokemon.noSePudoLiberar')) } finally { setBusyAccion(false) }
                }}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-5 py-1.5 rounded-lg transition-colors">
                {busyAccion ? <PokeballSpinner size={14} /> : null} SI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transferir a otro entrenador */}
      {transferFor && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="font-black text-texto text-base leading-tight">{i18next.t('ficha:ConfirmacionesPokemon.transferenciaDePokemon')}</h4>
                <p className="text-xs text-texto-2 truncate">{transferFor.pokemon_apodo}</p>
              </div>
              <button onClick={() => { setTransferFor(null); setTransferDest(null); setErrorAccion('') }}
                aria-label={i18next.t('ficha:ConfirmacionesPokemon.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-texto-2 mb-2">{i18next.t('ficha:ConfirmacionesPokemon.entrenadoresConectados')}</p>
              {trainers.length === 0 ? (
                <p className="text-sm text-texto-2 italic py-3">{i18next.t('ficha:ConfirmacionesPokemon.noHayOtrosEntrenadores')}</p>
              ) : (
                <div className="space-y-1.5">
                  {trainers.map(t => {
                    const sel = transferDest?.id_personaje === t.id_personaje
                    return (
                      <button key={t.id_personaje} onClick={() => setTransferDest(t)}
                        className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                          sel ? 'border-acento bg-tinte/10' : 'border-separador hover:border-separador bg-superficie'}`}>
                        <span className="flex-1 min-w-0 text-sm font-bold text-texto truncate">
                          {t.nombre_personaje || i18next.t('ficha:ConfirmacionesPokemon.sinNombre')}
                        </span>
                        <span className={`shrink-0 w-4 h-4 rounded-full border-2 ${sel ? 'border-acento bg-acento' : 'border-separador'}`} />
                      </button>
                    )
                  })}
                </div>
              )}
              {errorAccion && <p className="text-xs text-peligro font-medium mt-3">{errorAccion}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={() => { setTransferFor(null); setTransferDest(null); setErrorAccion('') }}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{i18next.t('ficha:ConfirmacionesPokemon.cancelar')}</button>
              <button disabled={!transferDest || busyAccion}
                onClick={async () => {
                  setBusyAccion(true); setErrorAccion('')
                  try {
                    const res = await apiFetch(`/personaje/${personajeId}/pokemon/${transferFor.id_personaje_pokemon}/transfer`,
                      { method: 'POST', body: JSON.stringify({ id_personaje_destino: transferDest.id_personaje }) })
                    if (!res.ok) { const j = await res.json().catch(() => ({})); setErrorAccion(j.error || i18next.t('ficha:ConfirmacionesPokemon.noSePudoTransferir')); return }
                    // El aviso central va a nombre del que RECIBE, como en la entrega del máster
                    const apodo = transferFor.pokemon_apodo || i18next.t('ficha:ConfirmacionesPokemon.unPokemon')
                    const destino = transferDest.nombre_personaje || 'otro entrenador'
                    onAnuncio?.(i18next.t('comun:nombres.anuncioTransfiere', { trainer: nombrePersonaje || i18next.t('comun:nombres.entrenador'), apodo, destino }),
                      destino, apodo)
                    setTransferFor(null); setTransferDest(null); load(); onMoved?.()
                  } catch { setErrorAccion(i18next.t('ficha:ConfirmacionesPokemon.noSePudoTransferir')) } finally { setBusyAccion(false) }
                }}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 rounded-lg transition-colors">
                {busyAccion ? <PokeballSpinner size={14} /> : null} {' '}{i18next.t('ficha:ConfirmacionesPokemon.transferir')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
