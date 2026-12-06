// Ventanas de la mesa: iniciativa, intercambio, NPC, Pokédex, notas del parche y tiradas ajenas.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { MAX_NPC, MAX_POKEMON } from '../../lib/limitesCampo'
import i18next from 'i18next'
import { useSala } from './salaContext'
import { X } from 'lucide-react'
import NotasParche from '../NotasParche'
import LoadingOverlay from '../LoadingOverlay'
import PokemonList from '../../pages/PokemonList'
import MasterNpcPicker from '../MasterNpcPicker'
import IniciativaPanel from '../IniciativaPanel'
import IniciativaTirada from '../IniciativaTirada'
import IntercambioIniciativa from '../IntercambioIniciativa'
import MasterFieldPicker from '../MasterFieldPicker'

export default function VentanasMesa({ cerrarPokedexInspect, handlePickNpc, handlePickPokemon, nombresPersonaje, pokedexInspectId, pokedexInspectLevel, pokedexInspectListo, pokedexLibre, setPokedexInspectListo, setShowIniciativa, setShowNpcPicker, setShowPokedex, showIniciativa, showNpcPicker, showPokedex, tiradaAjena }) {
  const { activeNpcs, activePokemons, id, iniciativa, isMaster, personajeId, pokemonInvocado, presentes, sendActivity, sendIniciativa, sendSwapPropuesta, sendSwapRespuesta, setSwapPropuesta, swapPropuesta, swapRespuesta, user } = useSala()
  return (
    <>
      {/* Le sale sola a quien aún no ha tirado */}
      {iniciativa?.estado === 'pidiendo'
        && (iniciativa.participantes || []).some(p => p.user_id === user?.user_id && !p.listo) && (
        <IniciativaTirada partidaId={id} personajeId={personajeId} esMaster={isMaster} pokemonInvocado={pokemonInvocado}
          onListo={(ini) => sendIniciativa(ini)}
          onRegistrar={(texto) => sendActivity(texto, isMaster ? 'master' : 'trainer', 'tirada')} />
      )}

      {showIniciativa && isMaster && (
        <IniciativaPanel partidaId={id} iniciativa={iniciativa} presentes={presentes}
          nombresPersonaje={nombresPersonaje}
          onCambio={(ini) => sendIniciativa(ini)}
          onClose={() => setShowIniciativa(false)} />
      )}

      {/* Intercambio de iniciativa (Alert / Alert Pokemon): no es cosa del máster */}
      {!isMaster && (
        <IntercambioIniciativa partidaId={id} iniciativa={iniciativa} userId={user?.user_id}
          swapPropuesta={swapPropuesta} setSwapPropuesta={setSwapPropuesta}
          swapRespuesta={swapRespuesta}
          sendSwapPropuesta={sendSwapPropuesta} sendSwapRespuesta={sendSwapRespuesta}
          onCambio={(ini) => sendIniciativa(ini)} />
      )}

      {/* Selección del NPC que sale al campo */}
      {showNpcPicker && (
        <MasterNpcPicker
          disabled={activeNpcs.length >= MAX_NPC}
          usedIds={activeNpcs.map(n => n.master_npc_id).filter(v => v != null)}
          onPick={handlePickNpc}
          onClose={() => setShowNpcPicker(false)}
        />
      )}

      {/* Modal Pokédex — selección del master */}
      {showPokedex && (
        <MasterFieldPicker
          disabled={activePokemons.length >= MAX_POKEMON}
          usedIds={activePokemons.map(p => p.master_pokemon_id).filter(v => v != null)}
          onPick={handlePickPokemon}
          onClose={() => setShowPokedex(false)}
        />
      )}

      {/* Pokédex de un Pokémon invocado por el máster (trainer/espectador): se
          abre con su ficha de especie ya puesta, igual que si se hubiera
          buscado a mano. Se monta oculta -invisible mantiene el componente
          vivo, que es lo que hace falta para que consulte- y la pokébola tapa
          mientras tanto, igual que la Pokédex normal del trainer. */}
      {(pokedexInspectId != null || pokedexLibre) && (
        <>
          {!pokedexInspectListo && (
            <LoadingOverlay label={i18next.t('sala:VentanasMesa.pokedex')} onClose={cerrarPokedexInspect} z="z-[75]" />
          )}
          <div
            className={`modo-oscuro fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 ${
              pokedexInspectListo ? '' : 'invisible pointer-events-none'}`}
            onClick={e => { if (e.target === e.currentTarget) cerrarPokedexInspect() }}
          >
            <div className="relative bg-fondo text-texto rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-5xl h-[92dvh] sm:h-[85vh] flex flex-col shadow-hoja">
              <button
                onClick={cerrarPokedexInspect}
                aria-label={i18next.t('sala:VentanasMesa.cerrar')}
                className="absolute top-3 right-3 z-20 w-[30px] h-[30px] grid place-items-center
                           rounded-full bg-relleno hover:bg-relleno-2 text-texto-2 transition-colors"
                title={i18next.t('sala:VentanasMesa.cerrar')}
              >
                <X size={16} strokeWidth={2.4} />
              </button>
              <PokemonList title={i18next.t('sala:VentanasMesa.pokedex')} moveDetail initialSelectedId={pokedexInspectId} initialInvokedLevel={pokedexInspectLevel}
                onReady={() => setPokedexInspectListo(true)} />
            </div>
          </div>
        </>
      )}

      {/* Notas del parche: se abren solas una vez por versión nueva */}
      <NotasParche key={user?.user_id ?? "anon"} userId={user?.user_id} auto />

      {/* Tirada de otro jugador: arriba al centro, unos segundos */}
      {tiradaAjena && (
        <div key={tiradaAjena.at} className="fixed top-36 left-1/2 -translate-x-1/2 z-[85] pointer-events-none animate-event-pop">
          <div className="bg-superficie border border-separador rounded-xl px-4 py-2 shadow-xl text-center">
            <p className="text-xs text-texto">
              <span className="font-bold text-white">{tiradaAjena.nombre}</span> {' '}{i18next.t('sala:VentanasMesa.tiro', { v: tiradaAjena.etiqueta ? ` ${tiradaAjena.etiqueta}` : '' })}
            </p>
            <p className="text-2xl font-black text-white tabular-nums leading-tight">{tiradaAjena.total}</p>
            <p className="text-[12px] text-texto-2">{tiradaAjena.detalle}</p>
          </div>
        </div>
      )}
    </>
  )
}
