// Subida de nivel del entrenador y renombrar el Pokémon recibido.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useJugador } from './jugadorContext'
import i18next from 'i18next'
import { Venus, Mars } from 'lucide-react'
import TrainerLevelUpModal from '../TrainerLevelUpModal'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'

export default function VentanasNivel({ apodoConfirmar, apodoEdit, levelUps, refreshLevelUps, renameBusy, renameError, renames, setApodoConfirmar, setApodoEdit, setPartyVersion, setRenameBusy, setRenameError }) {
  const { personajeId, refreshRenames } = useJugador()
  return (
    <>
      {/* Renombrar Pokémon recibido: obligatorio, no se puede cerrar.
          Va por encima de la mejora de nivel para que el jugador sepa primero
          qué Pokémon acaba de recibir. */}
      {/* Subida de nivel del entrenador: se resuelve un nivel a la vez, del más
          bajo al más alto, y va por delante del renombrado porque puede cambiar
          los pokéslots. */}
      {levelUps.length > 0 && (
        <TrainerLevelUpModal
          key={levelUps[0].id}
          personajeId={personajeId}
          pending={levelUps[0]}
          // Bump de partyVersion: el nivel cambia stats, prof y pokéslots,
          // así que la ficha y el cinturón tienen que releerse.
          onConfirmed={() => { refreshLevelUps(); setPartyVersion(v => v + 1) }}
        />
      )}

      {renames.length > 0 && (() => {
        const r = renames[0]
        const sprite = (r.pokemon_is_shiny && r.pokemon_media_sprite_shiny) ? r.pokemon_media_sprite_shiny : r.pokemon_media_sprite
        // El campo arranca con el apodo actual y solo se sobreescribe cuando el
        // jugador escribe; así no hace falta un efecto que sincronice el estado.
        const nuevoApodo = apodoEdit.id === r.id_personaje_pokemon ? apodoEdit.value : (r.pokemon_apodo ?? '')
        const valido = nuevoApodo.trim().length > 0
        // Con género conocido, antes de guardar se recuerda: hay apodos de
        // macho en hembras y al revés.
        const genero = r.personaje_pokemon_genero === 'Female' ? 'hembra'
          : r.personaje_pokemon_genero === 'Male' ? 'macho' : null
        const confirmando = apodoConfirmar === r.id_personaje_pokemon
        const pedirConfirmacion = () => {
          if (!valido || renameBusy) return
          if (genero && !confirmando) { setApodoConfirmar(r.id_personaje_pokemon); return }
          confirmar()
        }
        const confirmar = async () => {
          if (!valido || renameBusy) return
          setRenameBusy(true); setRenameError('')
          try {
            const res = await apiFetch(`/personaje/${personajeId}/pokemon/${r.id_personaje_pokemon}/apodo`,
              { method: 'PATCH', body: JSON.stringify({ apodo: nuevoApodo.trim() }) })
            if (!res.ok) { const j = await res.json().catch(() => ({})); setRenameError(j.error || i18next.t('sala:VentanasNivel.noSePudoGuardar')); return }
            setApodoConfirmar(null)
            refreshRenames()
          } catch { setRenameError(i18next.t('sala:VentanasNivel.noSePudoGuardar')) } finally { setRenameBusy(false) }
        }
        return (
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
            <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
              <div className="px-5 py-4 border-b border-separador">
                <h3 className="font-black text-texto text-lg leading-tight">{i18next.t('sala:VentanasNivel.renombrarPokemon')}</h3>
                <p className="text-xs text-texto-2 mt-0.5 flex items-center gap-1 min-w-0">
                  <span className="truncate">{r.pokemon_name} · Nv {r.pokemon_level}</span>
                </p>
              </div>
              {/* El género, bien visible: ayuda a elegir el apodo */}
              <div className={`flex items-center justify-center gap-2 py-2.5 font-black text-lg uppercase tracking-widest ${
                genero === 'hembra' ? 'bg-pink-500 text-white'
                  : genero === 'macho' ? 'bg-blue-500 text-white' : 'bg-relleno-2 text-texto-2 text-sm'}`}>
                {genero === 'hembra' && <><Venus size={24} strokeWidth={3} /> {' '}{i18next.t('sala:VentanasNivel.hembra')}</>}
                {genero === 'macho' && <><Mars size={24} strokeWidth={3} /> {' '}{i18next.t('sala:VentanasNivel.macho')}</>}
                {!genero && i18next.t('sala:VentanasNivel.sinGenero')}
              </div>
              <div className="px-5 py-4">
                {sprite && (
                  <img src={sprite} alt="" className="w-20 h-20 object-contain mx-auto mb-2"
                    onError={e => { e.target.style.opacity = '0.2' }} />
                )}
                <label htmlFor="apodo-nuevo" className="block text-[11px] font-black uppercase tracking-wider text-texto-2 mb-1.5">{i18next.t('sala:VentanasNivel.apodo')}</label>
                <input id="apodo-nuevo" value={nuevoApodo} autoFocus maxLength={60}
                  onChange={e => { setApodoEdit({ id: r.id_personaje_pokemon, value: e.target.value }); setRenameError(''); setApodoConfirmar(null) }}
                  onKeyDown={e => { if (e.key === 'Enter') pedirConfirmacion() }}
                  className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                {renameError && <p className="text-xs text-tinte font-medium mt-2">{renameError}</p>}
                {renames.length > 1 && (
                  <p className="text-[12px] text-texto-2 mt-2">{i18next.t('sala:VentanasNivel.quedanPorRenombrar', { v: renames.length - 1 })}</p>
                )}
              </div>
              {confirmando && (
                <div className={`mx-5 mb-3 rounded-xl border-2 px-3 py-2.5 text-center text-sm text-texto ${
                  genero === 'hembra' ? 'border-pink-400 bg-pink-50' : 'border-blue-400 bg-blue-50'}`}>
                  {i18next.t('sala:VentanasNivel.vasALlamar')}{' '} <b>«{nuevoApodo.trim()}»</b> a {genero === 'hembra' ? i18next.t('sala:VentanasNivel.una') : 'un'}{' '}
                  <b className={genero === 'hembra' ? 'text-pink-600' : 'text-blue-600'}>{genero.toUpperCase()}</b>{i18next.t('sala:VentanasNivel.loGuardas')}
                </div>
              )}
              <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
                {confirmando && (
                  <button onClick={() => setApodoConfirmar(null)} disabled={renameBusy}
                    className="text-sm font-bold text-texto-2 hover:text-texto px-3 py-2">
                    {i18next.t('sala:VentanasNivel.cambiarNombre')}
                  </button>
                )}
                <button onClick={confirmando ? confirmar : pedirConfirmacion} disabled={!valido || renameBusy}
                  className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 rounded-lg transition-colors">
                  {renameBusy ? <PokeballSpinner size={15} /> : null} {confirmando ? i18next.t('sala:VentanasNivel.siGuardar') : i18next.t('sala:VentanasNivel.confirmar')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </>
  )
}
