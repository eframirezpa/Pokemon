// Ventanas de la sala: party, mapa, notas, personajes, items, captura, transferencia y fichas.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useSala } from './salaContext'
import i18next from 'i18next'
import { X, AlertTriangle } from 'lucide-react'
import PartyPanel from '../PartyPanel'
import MoveInfoModal from '../MoveInfoModal'
import CharacterSheet from '../CharacterSheet'
import { PokemonDetailView } from '../pokemonBox/PokemonDetailView'
import PartidaInfoPanel from '../PartidaInfoPanel'
import MasterItemsModal from '../MasterItemsModal'
import MapaModal from '../MapaModal'
import NotasModal from '../NotasModal'
import PokeballSpinner from '../PokeballSpinner'
import CapturaTirada from '../CapturaTirada'
import CapturaFx from '../CapturaFx'
import { POKEBALL_SPRITE } from '../../lib/partidaShared'
import { participanteEnTurno } from '../../lib/turno'

export default function VentanasSala({ cambiarMapaPin, capturaPrep, cerrarTransferencia, confirmarTransferencia, inspectCharId, inspectMasterPoke, inspectPoke, masterMoveInfo, nombreTrainer, onCapturaFxFin, onCapturaResuelta, partyVista, setCapturaPrep, setInspectCharId, setInspectMasterPoke, setInspectPoke, setMasterMoveInfo, setShowInfo, setShowItems, setShowMapa, setShowNotas, setShowParty, setTransferConfirm, setTransferDest, showCaptura, showInfo, showItems, showMapa, showNotas, showParty, terrenoTick, trainersConectados, transferBusy, transferConfirm, transferDest, transferError, transferPoke }) {
  const { activePokemons, captura, capturaFx, id, iniciativa, invocados, isMaster, mapaPin, partyUpdatedAt, personajeId, pokemonInvocado, presentes, sendPartyUpdate, user } = useSala()
  return (
    <>
      {/* Ventana Party — jugadores conectados (el master puede abrir fichas) */}
      {showParty && (
        <PartyPanel
          partidaId={id}
          presentes={presentes}
          selfUserId={user?.user_id}
          partyVersion={`${partyVista}-${terrenoTick}`}
          hideHp={!isMaster}
          invocados={invocados}
          turno={participanteEnTurno(iniciativa)}
          onClose={() => setShowParty(false)}
          onCharClick={isMaster ? (c => setInspectCharId(c.id_personaje)) : undefined}
          onPokemonClick={isMaster ? ((c, p) => setInspectPoke({ personajeId: c.id_personaje, idpp: p.id_personaje_pokemon })) : undefined}
        />
      )}

      {/* Mapa de la región */}
      {showMapa && (
        <MapaModal onClose={() => setShowMapa(false)}
          pin={mapaPin} editable={isMaster} onPinChange={isMaster ? cambiarMapaPin : null} />
      )}

      {/* Notas del jugador */}
      {showNotas && personajeId != null && <NotasModal personajeId={personajeId} onClose={() => setShowNotas(false)} />}

      {/* Ventana de personajes registrados (solo master) */}
      {showInfo && isMaster && (
        <PartidaInfoPanel partidaId={id} onClose={() => setShowInfo(false)} />
      )}

      {/* Catálogo de items (solo master): buscar, crear y corregir */}
      {showItems && isMaster && (
        <MasterItemsModal onClose={() => setShowItems(false)} />
      )}

      {masterMoveInfo && <MoveInfoModal m={masterMoveInfo} theme="dark" onClose={() => setMasterMoveInfo(null)} />}

      {/* Captura automática: la tirada (solo quien lanza) y la animación (toda la mesa) */}
      {capturaPrep && !isMaster && personajeId != null && (
        <CapturaTirada partidaId={id} personajeId={personajeId} pokemonInvocado={pokemonInvocado}
          target={capturaPrep.target} ball={capturaPrep.ball}
          onCancelar={() => setCapturaPrep(null)}
          onResultado={(r) => onCapturaResuelta(r, capturaPrep.target)} />
      )}
      {capturaFx && <CapturaFx key={capturaFx.at} fx={capturaFx} esMaster={isMaster} onFin={onCapturaFxFin} />}

      {/* Aviso de captura: 5 s centrado en pantalla, para toda la partida (master incluido) */}
      {showCaptura && captura.trainer && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center pointer-events-none p-4">
          <div className="animate-event-pop bg-fondo text-texto border-4 border-tinte/60 rounded-[24px] shadow-hoja px-6 py-5 max-w-md text-center">
            <img src={POKEBALL_SPRITE} alt="" className="w-12 h-12 object-contain mx-auto mb-2 animate-pokeball-wobble"
              onError={e => { e.target.style.opacity = '0.3' }} />
            <p className="text-lg font-black text-texto leading-snug">
              {captura.texto ? captura.texto : (
                <>{i18next.t('sala:VentanasSala.enHoraBuenaEl')}{' '} <span className="text-tinte">{captura.trainer}</span> {' '}{i18next.t('sala:VentanasSala.haAtrapado')}{' '} {captura.pokemon
                  ? <>a <span className="text-tinte">{captura.pokemon}</span></> : i18next.t('sala:VentanasSala.unPokemon')}</>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Transferencia de un Pokémon del master a un entrenador (solo master) */}
      {transferPoke && isMaster && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-black text-texto text-base leading-tight">{i18next.t('sala:VentanasSala.transferenciaDePokemon')}</h3>
                <p className="text-xs text-texto-2 truncate">{transferPoke.name} · Nv {transferPoke.level}</p>
              </div>
              <button onClick={cerrarTransferencia} title={i18next.t('sala:VentanasSala.cerrar')} className="shrink-0 text-texto-2 hover:text-texto">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-texto-2 mb-2">{i18next.t('sala:VentanasSala.trainersConectados')}</p>
              {trainersConectados.length === 0 ? (
                <p className="text-sm text-texto-2 italic py-3">{i18next.t('sala:VentanasSala.noHayTrainersConectados')}</p>
              ) : (
                <div className="space-y-1.5">
                  {trainersConectados.map(t => {
                    const sel = transferDest?.personaje_id === t.personaje_id
                    return (
                      <button key={t.personaje_id} onClick={() => setTransferDest(t)}
                        className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors
                          ${sel ? 'border-acento bg-tinte/10' : 'border-separador hover:border-separador bg-superficie'}`}>
                        {t.avatar_face_url && (
                          <img src={t.avatar_face_url} alt="" className="w-8 h-8 object-contain rounded-full bg-relleno shrink-0"
                            onError={e => { e.target.style.opacity = '0.2' }} />
                        )}
                        <span className="flex-1 min-w-0 text-sm font-bold text-texto truncate">{nombreTrainer(t)}</span>
                        <span className={`shrink-0 w-4 h-4 rounded-full border-2 ${sel ? 'border-acento bg-acento' : 'border-separador'}`} />
                      </button>
                    )
                  })}
                </div>
              )}
              {transferError && <p className="text-xs text-tinte font-medium mt-3">{transferError}</p>}
            </div>

            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={cerrarTransferencia} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-2 rounded-lg">
                {i18next.t('sala:VentanasSala.cancelar')}
              </button>
              <button onClick={() => setTransferConfirm(true)} disabled={!transferDest}
                className="text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 rounded-lg transition-colors">
                {i18next.t('sala:VentanasSala.continuar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación de la transferencia */}
      {transferConfirm && transferPoke && transferDest && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 flex items-start gap-3">
              <AlertTriangle size={22} className="text-aviso shrink-0 mt-0.5" />
              <p className="text-sm text-texto">
                {i18next.t('sala:VentanasSala.estaSeguroDeTransferir')}{' '} <b>{transferPoke.name}</b> {' '}{i18next.t('sala:VentanasSala.alTrainer')}{' '} <b>{nombreTrainer(transferDest)}</b>?
              </p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
              <button onClick={() => setTransferConfirm(false)} disabled={transferBusy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">
                {i18next.t('sala:VentanasSala.cancelar')}
              </button>
              <button onClick={confirmarTransferencia} disabled={transferBusy}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {transferBusy ? <PokeballSpinner size={15} /> : null} {' '}{i18next.t('sala:VentanasSala.confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ficha completa del personaje abierta desde el party (master) */}
      {inspectCharId != null && (
        <CharacterSheet id={inspectCharId} onClose={() => setInspectCharId(null)}
          partyVersion={partyUpdatedAt} onChanged={sendPartyUpdate} />
      )}

      {/* Detalle completo del Pokémon abierto desde el party (master) */}
      {inspectPoke && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onClick={e => { if (e.target === e.currentTarget) setInspectPoke(null) }}>
          <div className="relative bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-3xl h-[85vh] flex flex-col shadow-hoja">
            <button onClick={() => setInspectPoke(null)}
              className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2">
              <X size={18} />
            </button>
            <PokemonDetailView personajeId={inspectPoke.personajeId} idpp={inspectPoke.idpp} soloLectura
              onBack={() => setInspectPoke(null)} />
          </div>
        </div>
      )}

      {/* Detalle completo de un Pokémon del master (lupa en la tarjeta del campo) */}
      {inspectMasterPoke != null && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onClick={e => { if (e.target === e.currentTarget) setInspectMasterPoke(null) }}>
          <div className="relative bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-3xl h-[85vh] flex flex-col shadow-hoja">
            <button onClick={() => setInspectMasterPoke(null)}
              className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2">
              <X size={18} />
            </button>
            <PokemonDetailView endpoint={`/master/pokemon/${inspectMasterPoke}`} master onBack={() => setInspectMasterPoke(null)}
              estados={activePokemons.find(p => String(p.master_pokemon_id) === String(inspectMasterPoke))?.estados} />
          </div>
        </div>
      )}
    </>
  )
}
