// Centro de la sala: panel del DM (campo, NPC, clima, terrenos, iniciativa, eventos) y el campo de los jugadores.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { MAX_NPC, MAX_POKEMON } from '../../lib/limitesCampo'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { lazy, Suspense, useState } from 'react'
import { useSala } from './salaContext'
import { X } from 'lucide-react'
import { apiFetch } from '../../api'
import EdicionJugadoresPanel from '../EdicionJugadoresPanel'
import { MasterNpcFieldPanel } from '../partida/MasterNpcFieldPanel'
import { TerrenosMasivoPanel } from '../partida/TerrenosMasivoPanel'
import { MasterPokemonFieldPanel } from '../partida/MasterPokemonFieldPanel'
import { EventosPanel } from '../partida/EventosPanel'
import { ClimaPanel } from '../partida/ClimaPanel'
import { CLIMAS } from '../../lib/clima'
import Escenario from '../partida/Escenario'
import AtaqueCentroFx from '../partida/AtaqueCentroFx'
import TarjetasDm from './TarjetasDm'
import { escenaDeCampo } from '../../lib/fondoCampo'
import TurnoPanelDm from '../partida/TurnoPanelDm'

// Mapa de combate: solo se descarga en las partidas que lo tienen encendido
const MapaSala = lazy(() => import('../mapa/MapaSala'))

export default function CentroSala({ setFichaNpc, actor, abrirTransferencia, aliados, attackFx, ballIcon, cambiarCapturaAuto, cambiarDanoAuto, children, counterCfg, danoAuto, efectosPorClave, golpeados, guardarPlegadas, handleCast, handleHpChange, handleNpcAttack, handleNpcHp, handleNpcRemove, handleNpcToggleHidden, handleRemove, handleToggleBall, handleToggleHidden, handleToggleSalvaje, hasPokeballs, isPhone, liveThrowTarget, onHeal, onHit, openThrowPanel, partyOculta, partyVista, plegadas, pokeballs, rondaActual, sacarEfecto, setEstadosCampo, setInspectMasterPoke, setMasterMoveInfo, setPokedexInspectId, setPokedexInspectLevel, setPokedexInspectListo, setShowIniciativa, setShowNpcPicker, setShowPokedex, setTerrenoTick, setThrowTarget, startEvent, terrenoEscena, terrenoTick, throwBall, throwFx, throwing, turnoActual }) {
  const { activeNpcs, activePokemons, background, capturaAuto, capturaFx, changeCounter, clearFight, clima, climaMeta, conMapas, counters, fight, id, iniciativa, invocados, isMaster, personajeId, presentes, sendActivity, sendBackground, sendClima, sendFight, sendPartyUpdate, sendPrize } = useSala()
  // Mapa de combate del DM: si hay uno en la mesa ocupa el centro, con las
  // tarjetas en una columna que se puede esconder, y su panel va a la derecha
  const [mapaPuesto, setMapaPuesto] = useState(false)
  const [tarjetasConMapa, setTarjetasConMapa] = useState(true)
  const [huecoPanelMapa, setHuecoPanelMapa] = useState(null)
  const columnasDm = !mapaPuesto ? 'lg:grid-cols-[minmax(0,1fr)_22rem]'
    : tarjetasConMapa ? 'lg:grid-cols-[21rem_minmax(0,1fr)_22rem]' : 'lg:grid-cols-[minmax(0,1fr)_22rem]'
  return (
    <>
      {/* Center — master panel + content + activity log */}
      <div className="flex flex-col flex-1 overflow-hidden">

        {/* Panel del master: todo en un único contenedor con scroll. Antes esto
            convivía con la zona de contenido de abajo, que para el master queda
            vacía (todo lo suyo es !isMaster) y aun así se llevaba el alto sobrante. */}
        {isMaster && (
          // En pantalla ancha, dos columnas con su propio scroll: las criaturas
          // a la izquierda y lo de la mesa a la derecha, siempre a la vista.
          <div className={`flex-1 min-h-0 overflow-y-auto pb-3 pl-14 lg:pb-0 lg:overflow-hidden lg:grid ${columnasDm} lg:grid-rows-[minmax(0,1fr)]`}>
          <div className={`lg:overflow-y-auto lg:pb-4 ${mapaPuesto && !tarjetasConMapa ? 'lg:hidden' : ''}`}>
            <MasterPokemonFieldPanel
              pokemons={activePokemons}
              max={MAX_POKEMON}
              onAdd={() => setShowPokedex(true)}
              onHp={handleHpChange}
              onRemove={handleRemove}
              onCast={handleCast}
              onToggleHidden={handleToggleHidden}
              onToggleSalvaje={handleToggleSalvaje}
              onToggleBall={handleToggleBall}
              onTransfer={abrirTransferencia}
              onMoveInfo={setMasterMoveInfo}
              onInspect={setInspectMasterPoke}
              onEstados={p => setEstadosCampo({ tipo: 'pokemon', uid: p.uid })}
              efectosPorClave={efectosPorClave} ronda={rondaActual} onQuitarEfecto={sacarEfecto}
              capturaAuto={capturaAuto}
              onCapturaAuto={cambiarCapturaAuto}
              danoAuto={danoAuto}
              onDanoAuto={cambiarDanoAuto}
              turnoDelDm={!!turnoActual?.es_master}
              unaColumna={mapaPuesto}
            />
            <MasterNpcFieldPanel
              npcs={activeNpcs}
              max={MAX_NPC}
              onAdd={() => setShowNpcPicker(true)}
              onHp={handleNpcHp}
              onRemove={handleNpcRemove}
              onToggleHidden={handleNpcToggleHidden}
              onAttack={handleNpcAttack}
              onFicha={n => setFichaNpc({ uid: n.uid })}
              onEstados={n => setEstadosCampo({ tipo: 'npc', uid: n.uid })}
              unaColumna={mapaPuesto}
            />
          </div>
          {conMapas && (
            <div className={mapaPuesto ? 'relative h-[70vh] lg:h-auto lg:min-h-0' : 'hidden'}>
              <Suspense fallback={null}>
                <MapaSala huecoPanel={huecoPanelMapa} onPuesto={setMapaPuesto} tarjetas={tarjetasConMapa} onTarjetas={setTarjetasConMapa} />
              </Suspense>
            </div>
          )}
          <div className="lg:overflow-y-auto lg:pb-20 lg:border-l border-separador">
            {conMapas && <div ref={setHuecoPanelMapa} />}
            <TurnoPanelDm iniciativa={iniciativa} onAbrir={() => setShowIniciativa(true)} />
            <TerrenosMasivoPanel partidaId={id} onAfterChange={() => { sendPartyUpdate(); setTerrenoTick(t => t + 1) }} />
            <ClimaPanel partidaId={id} clima={clima} meta={climaMeta} pokemons={activePokemons} onCambio={(c, m, soloMeta) => {
              sendClima(c, m)
              const nombreClima = CLIMAS.find(x => x.clave === c)?.nombre || c
              const txt = soloMeta
                ? (m?.causante ? `${nombreClima}: lo provocó ${m.causante.nombre || i18next.t('sala:CentroSala.unPokemon')} (nivel ${m.causante.nivel}); hace ${Math.max(1, Math.floor(m.causante.nivel / 2))} de daño al final de cada turno`
                               : i18next.t('sala:CentroSala.yaNoHaceDano', { nombreClima }))
                : (c ? i18next.t('sala:CentroSala.elClimaCambio', { nombreClima }) : i18next.t('sala:CentroSala.elClimaVolvioA'))
              sendActivity(txt, 'master', 'mensaje')
            }} />
            <EdicionJugadoresPanel partidaId={id} presentes={presentes} partyVersion={`${partyVista}-${terrenoTick}`}
              invocados={invocados} onAfterChange={sendPartyUpdate} />
            <EventosPanel onBackground={sendBackground} partidaId={id} onUnlock={startEvent}
              counterCfg={counterCfg} counters={counters} onCounter={changeCounter}
              onLuchar={(players) => sendFight(players.map(p => ({ id_personaje: p.id_personaje, nombre: p.nombre_personaje || i18next.t('sala:CentroSala.sinNombre'), user_id: p.user_id })))}
              onLimpiar={clearFight}
              presentes={presentes}
              onPremiar={async (char) => {
                try {
                  await apiFetch(`/personaje/${char.id_personaje}/equipo`, { method: 'POST', body: JSON.stringify({ id_item: 456, cantidad: 1 }) })
                  sendPrize(char.id_personaje)
                } catch { /* noop */ }
              }}
              onHit={onHit} onHeal={onHeal} />
          </div>
          </div>
        )}

        {/* Zona de contenido por rol — el master no la usa */}
        {!isMaster && (
        <div className="relative overflow-auto p-6 flex-1">
          {/* Fondo del evento con aparición suave (solo trainer/espectador) */}
          {!isMaster && background && (
            <div key={background} className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat animate-bgfade"
              style={{ backgroundImage: `url("${background}")` }} />
          )}

          {/* Tarjetas de vida — parte superior derecha (trainer/espectador) */}
          {!mapaPuesto && (activePokemons.length > 0 || activeNpcs.length > 0) && (
            <TarjetasDm pokemons={activePokemons} npcs={activeNpcs} isPhone={isPhone}
              plegadas={plegadas} guardarPlegadas={guardarPlegadas}
              efectosPorClave={efectosPorClave} ronda={rondaActual}
              ballSprite={ballIcon} onPokeball={hasPokeballs ? openThrowPanel : null} capturaUid={capturaFx?.uid ?? null}
              onPokedex={(pk) => { setPokedexInspectListo(false); setPokedexInspectLevel(pk.level); setPokedexInspectId(pk.pokemon_id) }} />
          )}

          {/* Escenario: por ahora solo los compañeros abajo y quien tiene el
              turno un paso al frente. Lo del DM vuelve a ser las tarjetas de
              arriba (Escenario sabe pintarlo de pie si se le pasan enemigos/npcs). */}
          {!isMaster && !mapaPuesto && (
            <Escenario conFondo={!background && !escenaDeCampo({ terreno: terrenoEscena })} actor={fight.active ? null : actor} enemigos={[]} npcs={[]} aliados={fight.active || partyOculta ? [] : aliados} clima={clima}
              turnoUserId={turnoActual && !turnoActual.es_master ? turnoActual.user_id : null}
              turnoPokemonId={turnoActual?.personaje_pokemon_id ?? null}
              turnoDelDm={!!turnoActual?.es_master}
              efectosPorClave={efectosPorClave} ronda={rondaActual} golpeados={golpeados}
              huecoPropio={personajeId != null} esCelular={isPhone}
              onPokeball={hasPokeballs ? openThrowPanel : null} ballSprite={ballIcon} capturaUid={capturaFx?.uid ?? null}
              onPokedex={(pk) => { setPokedexInspectListo(false); setPokedexInspectLevel(pk.level); setPokedexInspectId(pk.pokemon_id) }} />
          )}

          {/* Mapa de combate: una capa sobre la mesa (solo si la partida lo tiene) */}
          {conMapas && (
            <Suspense fallback={null}>
              <MapaSala onPuesto={setMapaPuesto} golpeados={golpeados} ballSprite={ballIcon} capturaUid={capturaFx?.uid ?? null}
                onPokeball={hasPokeballs ? openThrowPanel : null}
                onPokedex={(pk) => { setPokedexInspectListo(false); setPokedexInspectLevel(pk.level); setPokedexInspectId(pk.pokemon_id) }} />
            </Suspense>
          )}

          {/* Panel para elegir qué pokébola lanzar — arriba y centrado */}
          {liveThrowTarget && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 w-72 max-w-[90vw]">
              <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja border-2 border-separador shadow-hoja overflow-hidden">
                <div className="px-4 py-2.5 border-b border-separador flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-black text-texto text-sm leading-tight">{i18next.t('sala:CentroSala.lanzarPokebola')}</h4>
                    <p className="text-[12px] text-texto-2 truncate">
                      {liveThrowTarget.hidden ? '???' : liveThrowTarget.name}
                    </p>
                  </div>
                  <button onClick={() => setThrowTarget(null)} title={i18next.t('sala:CentroSala.cerrar')}
                    className="shrink-0 text-texto-2 hover:text-texto"><X size={18} /></button>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-separador">
                  {pokeballs.map(b => (
                    <div key={b.id_personaje_equipo} className="flex items-center gap-2 px-4 py-2">
                      {b.item_media_sprite && (
                        <img src={b.item_media_sprite} alt="" className="w-7 h-7 object-contain shrink-0"
                          onError={e => { e.target.style.opacity = '0.3' }} />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-texto truncate">{txt(b, 'item_name')}</p>
                        <p className="text-[12px] text-texto-2">{i18next.t('sala:CentroSala.disponibles', { cantidad: b.cantidad })}</p>
                      </div>
                      <button onClick={() => throwBall(b)} disabled={throwing}
                        className="shrink-0 text-xs font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-3 py-1.5 rounded-lg transition-colors">
                        {i18next.t('sala:CentroSala.lanzar')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Pokébola en vuelo: del icono del jugador al Pokémon del master.
              Va en coordenadas de viewport porque se miden con getBoundingClientRect. */}
          {throwFx && (
            <div className="fixed inset-0 z-[90] pointer-events-none">
              <img src={throwFx.sprite} alt=""
                className="absolute w-10 h-10 object-contain animate-pokeball-throw drop-shadow-lg"
                style={{
                  left: throwFx.from.x - 20,
                  top:  throwFx.from.y - 20,
                  '--dx': `${throwFx.dx}px`,
                  '--dy': `${throwFx.dy}px`,
                }}
                onError={e => { e.target.style.opacity = '0' }} />
            </div>
          )}

          {/* Efecto visual del ataque (no se muestra al master). Con el mapa a la
              vista va por encima de él. */}
          {!isMaster && <AtaqueCentroFx attackFx={attackFx} className={mapaPuesto ? 'z-[27]' : 'z-20'} />}

          {children}
        </div>
        )}

      </div>
    </>
  )
}
