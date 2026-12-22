// Ventanas del personaje en la sala: descanso, Pokédex, estados, ficha, mochila, equipamiento, cinturón, Femputadora y avisos.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useJugador } from './jugadorContext'
import i18next from 'i18next'
import { X } from 'lucide-react'
import PokemonList from '../../pages/PokemonList'
import CharacterSheet from '../CharacterSheet'
import Mochila from '../Mochila'
import Equipamiento from '../Equipamiento'
import PokemonBox from '../PokemonBox'
import AvisoAprobacionDm from '../AvisoAprobacionDm'
import EditarPersonajeModal from '../EditarPersonajeModal'
import DescansoModal from '../DescansoModal'
import { EstadosPopup } from '../EstadosControl'
import { estadosInmunes } from '../../lib/estados'
import { InspiradoInfoPopup } from '../InspiradoAura'
import LoadingOverlay from '../LoadingOverlay'
import PokemonSummonFx from '../PokemonSummonFx'

export default function VentanasPersonaje({ alAvisar, alEvolucionar, avisoEditar, avisoTurno, cargandoPanel, enCentro, estadosPopup, guardarEstados, quitarGracia, combate, gastarInspiracion, partyVersion, persistEnJuego, pokedexListo, setInvocadoSprite, setInvocadoTalla, setPokemonInvocado, setShowDescanso, setShowEdit, setSummonFx, showBelt, showChar, showDescanso, showEdit, showEquip, showInspiradoInfo, showMochila, showPC, showPokedex, summonFx, tiposInvocado, trasDescanso, trasEventoPokemon }) {
  const { charEstados, charEstadosMeta, id, isEditable, nombrePj, partidaApiRef, personajeId, pokeEstados, pokeEstadosMeta, pokemonInvocado, refreshRenames, setAvisoEditar, setEstadosPopup, setPokedexListo, setShowBelt, setShowChar, setShowEquip, setShowInspiradoInfo, setShowMochila, setShowPC, setShowPokedex, turnoDelPokemon } = useJugador()
  return (
    <>
      {/* Descanso largo / corto */}
      {showDescanso && personajeId && (
        <DescansoModal personajeId={personajeId}
          onClose={() => setShowDescanso(false)}
          onDone={trasDescanso} />
      )}

      {/* Modal Pokédex.
          Aquí la ventana es de esta página pero quien consulta es PokemonList,
          así que no se puede montar solo cuando esté lista: sin montarla no
          consulta. Se monta oculta —invisible mantiene el componente vivo, que
          es lo que hace falta— y la pokébola tapa mientras tanto. */}
      {showPokedex && (
        <>
          {!pokedexListo && (
            <LoadingOverlay label={i18next.t('sala:VentanasPersonaje.pokedex')} onClose={() => setShowPokedex(false)} z="z-[55]" />
          )}
          <div
            className={`modo-oscuro fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 ${
              pokedexListo ? '' : 'invisible pointer-events-none'}`}
            onClick={e => { if (e.target === e.currentTarget) setShowPokedex(false) }}
          >
            <div className="relative bg-fondo text-texto rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-5xl h-[92dvh] sm:h-[85vh] flex flex-col shadow-hoja">
              <button
                onClick={() => setShowPokedex(false)}
                aria-label={i18next.t('sala:VentanasPersonaje.cerrar')}
                className="absolute top-3 right-3 z-20 w-[30px] h-[30px] grid place-items-center
                           rounded-full bg-relleno hover:bg-relleno-2 text-texto-2 transition-colors"
                title={i18next.t('sala:VentanasPersonaje.cerrar')}
              >
                <X size={16} strokeWidth={2.4} />
              </button>
              <PokemonList title={i18next.t('sala:VentanasPersonaje.pokedex')} moveDetail onReady={() => setPokedexListo(true)} />
            </div>
          </div>
        </>
      )}

      {/* Estados alterados: se ponen y se quitan a mano, y los ve la mesa
          entera en el panel de party. */}
      {estadosPopup && (
        <EstadosPopup
          titulo={estadosPopup === 'trainer' ? i18next.t('sala:VentanasPersonaje.estadosDelEntrenador') : i18next.t('sala:VentanasPersonaje.estadosDelPokemon')}
          estados={estadosPopup === 'trainer' ? charEstados : pokeEstados}
          meta={!combate ? null : estadosPopup === 'trainer' ? charEstadosMeta : pokeEstadosMeta}
          onQuitarGracia={(clave) => quitarGracia(estadosPopup, clave)}
          inmunes={estadosPopup === 'pokemon' ? estadosInmunes(tiposInvocado) : []}
          onChange={(l, o) => guardarEstados(estadosPopup, l, o)}
          onClose={() => setEstadosPopup(null)}
        />
      )}

      {/* Aviso del punto de inspiración */}
      {showInspiradoInfo && <InspiradoInfoPopup onUsar={gastarInspiracion} onClose={() => setShowInspiradoInfo(false)} />}

      {/* Hoja del personaje */}
      {showChar && personajeId && (
        <CharacterSheet id={personajeId} onClose={() => setShowChar(false)}
          partyVersion={partyVersion} narrativo
          onChanged={() => partidaApiRef.current?.sendPartyUpdate?.()} />
      )}

      {/* Mochila */}
      {showMochila && personajeId && (
        <Mochila personajeId={personajeId}
          onClose={() => { setShowMochila(false); partidaApiRef.current?.reloadPokeballs?.() }} />
      )}

      {/* Equipamiento */}
      {showEquip && personajeId && (
        <Equipamiento personajeId={personajeId} onClose={() => setShowEquip(false)} />
      )}

      {/* Cinturón — Pokémon en el equipo */}
      {showBelt && personajeId && (
        <PokemonBox enCentro={enCentro}
          personajeId={personajeId}
          mode="belt"
          editable={isEditable}
          onExpAdded={trasEventoPokemon}
          onEvolved={alEvolucionar}
          nombrePersonaje={nombrePj}
          onAnuncio={(texto, trainer, pokemon) => partidaApiRef.current?.anunciar?.(texto, trainer, pokemon, 'pokemon')}
          onRegistrar={(texto, tipo) => partidaApiRef.current?.registrar?.(texto, tipo)}
          onClose={() => setShowBelt(false)}
          onSwitchMode={() => { setShowBelt(false); setShowPC(true) }}
          onInvoke={async (idpp, sprite, talla) => {
            // Con mapa: si el que está fuera queda lejos del entrenador, no se le puede relevar
            const r = await persistEnJuego(idpp, true)
            if (r?.error) { alAvisar?.(r.error); return }
            setPokemonInvocado(idpp)
            setInvocadoSprite(sprite)
            setInvocadoTalla(talla ?? null)
            setShowBelt(false)
            setSummonFx({ sprite, talla, key: Date.now() })
          }}
          onMoved={(idpp) => {
            // Si se envió al computador el Pokémon invocado, se limpia el invocado
            if (String(idpp) === String(pokemonInvocado)) {
              persistEnJuego(idpp, false)
              setPokemonInvocado(null)
              setInvocadoSprite(null)
            }
          }}
        />
      )}

      {/* Femputadora — Pokémon almacenados */}
      {showPC && personajeId && (
        <PokemonBox enCentro={enCentro} personajeId={personajeId} partidaId={id} getConectados={() => partidaApiRef.current?.getPresentes?.() ?? []} mode="pc" editable={isEditable} onExpAdded={trasEventoPokemon} onEvolved={alEvolucionar}
          onMoved={() => { refreshRenames(); partidaApiRef.current?.sendPartyUpdate?.() }}
          nombrePersonaje={nombrePj}
          onAnuncio={(texto, trainer, pokemon) => partidaApiRef.current?.anunciar?.(texto, trainer, pokemon, 'pokemon')}
          onRegistrar={(texto, tipo) => partidaApiRef.current?.registrar?.(texto, tipo)}
          onSwitchMode={() => { setShowPC(false); setShowBelt(true) }}
          onClose={() => setShowPC(false)} />
      )}

      {/* Editar jugador (solo si el master lo habilitó) */}
      {/* Lápiz del entrenador: primero el aviso de que lo aprueba el DM */}
      {avisoEditar && (
        <AvisoAprobacionDm onCancelar={() => setAvisoEditar(false)}
          onAceptar={() => { setAvisoEditar(false); setShowEdit(true) }} />
      )}
      {showEdit && personajeId && isEditable && (
        <EditarPersonajeModal
          personajeId={personajeId}
          onClose={() => setShowEdit(false)}
          onChanged={() => partidaApiRef.current?.sendPartyUpdate?.()}
          onFeatAgregado={(nombreFeat) => partidaApiRef.current?.registrar?.(`${nombrePj || i18next.t('sala:VentanasPersonaje.elEntrenador')} entrenó el feat ${nombreFeat} (aprobado por el DM)`, 'feat')}
        />
      )}

      {/* Pokébola girando mientras se pide el otro panel. El z-[65] la deja por
          encima de los paneles (z-[60]) y por debajo del lápiz de recursos
          (z-[70]). Sin onClose: la espera es corta y no debe poder pedirse el
          cambio dos veces. */}
      {cargandoPanel && (
        <LoadingOverlay label={cargandoPanel === 'trainer' ? i18next.t('sala:VentanasPersonaje.entrenador') : i18next.t('sala:VentanasPersonaje.pokemon')} />
      )}

      {summonFx && <PokemonSummonFx key={summonFx.key} sprite={summonFx.sprite} talla={summonFx.talla} />}
      {/* Empieza mi turno: aviso grande unos segundos */}
      {avisoTurno && (
        <div key={avisoTurno} className="fixed inset-0 z-[90] flex items-center justify-center pointer-events-none">
          <div className="animate-event-pop cristal rounded-[20px] !border-2 !border-tinte/60 text-texto px-8 py-4">
            <p className="text-3xl font-black text-tinte tracking-wide">{i18next.t('sala:VentanasPersonaje.esTuTurno')}</p>
            {turnoDelPokemon && <p className="text-center text-sm text-texto mt-0.5">{i18next.t('sala:VentanasPersonaje.leTocaATu')}</p>}
          </div>
        </div>
      )}
    </>
  )
}
