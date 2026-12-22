// Ventanas del combate en la sala: experiencia, ataques por resolver, estados del campo, resultado, salvaciones, registro, ayuda y pendientes del DM.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useSala } from './salaContext'
import i18next from 'i18next'
import AvisoResultado from './AvisoResultado'
import { ROLE_DASHBOARD } from '../../lib/rutasRol'
import { X, ScrollText, PanelLeftClose, PanelLeftOpen, Smartphone, CircleHelp, Swords } from 'lucide-react'
import ResumenSesion from '../ResumenSesion'
import { BotonParche } from '../NotasParche'
import { apiFetch } from '../../api'
import RepartoXpDm from '../partida/RepartoXpDm'
import AtaqueDm from '../partida/AtaqueDm'
import ZonaResolver from '../partida/ZonaResolver'
import AtaqueNpc from '../partida/AtaqueNpc'
import NpcFichaModal from '../NpcFichaModal'
import { incapacitado } from '../../lib/estados'
import { enCombate } from '../../lib/turno'
import TiradaSalvacion from '../partida/TiradaSalvacion'
import ResolverAtaques from '../partida/ResolverAtaques'
import { EstadosPopup } from '../EstadosControl'
import EstadosTurno from '../partida/EstadosTurno'
import Hoja from '../ui/Hoja'
import { esMelee } from '../../lib/alcance'
import Boton from '../ui/Boton'
import BotonIcono from '../partida/BotonIcono'
import AyudaSala from '../partida/AyudaSala'
import RegistroActividad from '../partida/RegistroActividad'

export default function VentanasCombate({ zonaDm = null, setZonaDm, oportDm = null, setOportDm, anunciarAtaqueNpc, ataqueNpc, fichaNpc, handleNpcAttack, setAtaqueNpc, setFichaNpc, abrirCerrarLog, alternarIconos, anotarDeshacer, aplicarEstadosTurno, ataqueDm, avisoBloqueo, cambiarEtiquetas, colaEstadosTurno, confirmarSalir, danoAuto, entEstadosCampo, estadosCampo, etiquetas, handleHpChange, handleNpcHp, inmunesEstadosCampo, isPhoneLandscape, logEndRef, logOpen, navigate, nuevasLog, ocultarIconos, ponerEfecto, setAtaqueDm, setAvisoBloqueo, setColaEstadosTurno, setConfirmarSalir, setEstadoCampo, setEstadosCampo, setShowAyuda, setShowPendientes, showAyuda, showPendientes, totalPendientes, xpPendientes, xpRevisar }) {
  const { activeNpcs, activePokemons, ataquesJugador, capturaFx, clima, consumirAtaqueJugador, id, iniciativa, invocados, isMaster, log, presentes, resultadoAtaque, salvacionPedida, salvacionResultado, salvacionesRecibidas, sendActivity, sendAtaqueResultado, sendAttack, sendMasterMessage, sendPartyUpdate, sendSalvacionPedida, sendSalvacionResultado, setResultadoAtaque, setSalvacionPedida, user } = useSala()
  return (
    <>
      {/* Experiencia en mesa: el DM reparte cada Pokémon derrotado o atrapado
          (al cerrar la iniciativa, o en el momento si no hay combate) */}
      {isMaster && (
        <RepartoXpDm partidaId={id} revisar={`${xpRevisar}-${iniciativa?.estado ?? 'sin'}-${capturaFx ? 1 : 0}`}
          presentes={presentes} invocados={invocados}
          onConfirmada={(xp, reparto) => {
            sendActivity(i18next.t('comun:nombres.anuncioXp', { xp: xp.xp_pokemon, reparto: reparto.map(r => `${r.nombre || i18next.t('comun:nombres.entrenador')} ${Number(r.xp).toLocaleString(i18next.language)} XP`).join(', ') }), 'master', 'experiencia')
            sendPartyUpdate()
          }} />
      )}

      {/* Ataque de oportunidad de un Pokémon del DM: con qué movimiento cuerpo a cuerpo; el objetivo ya es quien se alejó */}
      {isMaster && oportDm && (() => {
        const melee = (oportDm.atacante.moves || []).filter(esMelee)
        return (
          <Hoja z="z-[126]" ancho="sm:max-w-md" onClose={() => setOportDm(null)}
            titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {i18next.t('sala:AtaqueDm.oportunidad')}</span>}>
            <p className="text-[13px] text-texto-2 -mt-1 mb-3">{i18next.t('sala:AtaqueDm.oportunidadContra', { atacante: oportDm.atacante.name, objetivo: oportDm.objetivo.nombre })}</p>
            {melee.length === 0
              ? <p className="text-[13px] text-texto-2">{i18next.t('sala:AtaqueDm.sinMelee')}</p>
              : (
                <ul className="rounded-xl bg-superficie divide-y divide-separador overflow-hidden">
                  {melee.map(m => (
                    <li key={m.move_name}>
                      <button type="button" className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-relleno"
                        onClick={() => { setAtaqueDm({ atacante: oportDm.atacante, move: m, oportunidad: oportDm.objetivo }); setOportDm(null) }}>
                        <span className="text-[15px] font-semibold truncate">{m.move_name}</span>
                        <span className="text-[12px] text-texto-2 shrink-0">{m.move_type}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </Hoja>
        )
      })()}

      {isMaster && ataqueDm && (
        <AtaqueDm combate={enCombate(iniciativa)} key={`${ataqueDm.atacante.uid}-${ataqueDm.move.move_name}`} partidaId={id}
          atacante={ataqueDm.atacante} move={ataqueDm.move} oportunidad={ataqueDm.oportunidad || null} presentes={presentes} invocados={invocados}
          onAnunciar={(texto, ataque, detalle) => {
            sendMasterMessage(texto)
            // El desglose de las tiradas es solo para el DM
            sendActivity(texto, 'master', 'ataque', true, detalle ? `${texto} · ${detalle}` : null)
            // soloFx: la línea del registro ya la escribe AtaqueDm, más completa
            sendAttack({ ...ataque, soloFx: true })
          }}
          onAplicado={sendPartyUpdate}
          sendSalvacionPedida={sendSalvacionPedida} salvacionResultado={salvacionResultado} salvacionesRecibidas={salvacionesRecibidas}
          pokemonsCampo={activePokemons} npcsCampo={activeNpcs} onHpPokemon={handleHpChange} onHpNpc={handleNpcHp}
          setEstadoCampo={setEstadoCampo}
          restarVida={danoAuto} clima={clima} ponerEfecto={ponerEfecto} ronda={iniciativa?.estado === 'activa' ? iniciativa.ronda : null}
          onDeshacer={({ texto, url, dano }) => anotarDeshacer({
            clave: `ataque-${Date.now()}`, texto,
            revertir: async () => {
              await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: dano }) })
              sendPartyUpdate()
            },
          })}
          onCerrar={() => setAtaqueDm(null)} />
      )}

      {/* Una zona que dura alcanzó a alguien: la salvación y el daño, de una vez */}
      {isMaster && zonaDm && !ataqueDm && (
        <ZonaResolver key={zonaDm.clave} partidaId={id} pedido={zonaDm} presentes={presentes} invocados={invocados} clima={clima}
          pokemonsCampo={activePokemons} npcsCampo={activeNpcs} onHpPokemon={handleHpChange} onHpNpc={handleNpcHp} restarVida={danoAuto}
          setEstadoCampo={setEstadoCampo} ponerEfecto={ponerEfecto} combate={enCombate(iniciativa)}
          sendSalvacionPedida={sendSalvacionPedida} salvacionesRecibidas={salvacionesRecibidas}
          onAnunciar={(texto) => sendActivity(texto, 'master', 'ataque')}
          onAplicado={sendPartyUpdate}
          onDeshacer={({ texto, url, dano }) => anotarDeshacer({
            clave: `zona-${Date.now()}`, texto,
            revertir: async () => {
              await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: dano }) })
              sendPartyUpdate()
            },
          })}
          onCerrar={() => setZonaDm(null)} />
      )}

      {/* Ficha del NPC invocado: solo la ve el DM; desde ella se lanza cada acción */}
      {isMaster && fichaNpc && (() => {
        const n = activeNpcs.find(x => x.uid === fichaNpc.uid)
        if (!n || n.master_npc_id == null) return null
        return (
          <NpcFichaModal idNpc={n.master_npc_id} hpActual={n.hp_current} bloqueo={incapacitado(n.estados, n.estadosMeta) || null}
            pestanaInicial="acciones" onClose={() => setFichaNpc(null)}
            onAccion={(accion, detalle) => { setFichaNpc(null); handleNpcAttack(n, accion, detalle) }} />
        )
      })()}

      {/* Ataque de un NPC del DM contra un jugador, con las acciones de su ficha */}
      {isMaster && ataqueNpc && (
        <AtaqueNpc key={`npc-${ataqueNpc.npc.uid}-${ataqueNpc.accion?.titulo ?? 'elige'}`} partidaId={id}
          npc={activeNpcs.find(x => x.uid === ataqueNpc.npc.uid) || ataqueNpc.npc}
          accionInicial={ataqueNpc.accion} detalle={ataqueNpc.detalle} oportunidad={ataqueNpc.oportunidad || null} presentes={presentes} invocados={invocados}
          onAnunciar={(texto, ataque, detalle) => {
            sendMasterMessage(texto)
            // El desglose de las tiradas es solo para el DM
            sendActivity(texto, 'master', 'ataque', true, detalle ? `${texto} · ${detalle}` : null)
            // soloFx: la línea del registro ya la escribe AtaqueNpc, más completa
            if (ataque?.moveName) sendAttack({ ...ataque, soloFx: true })
          }}
          onSoloAnunciar={() => anunciarAtaqueNpc(ataqueNpc.npc)}
          onAplicado={sendPartyUpdate}
          sendSalvacionPedida={sendSalvacionPedida} salvacionResultado={salvacionResultado}
          restarVida={danoAuto} clima={clima}
          onDeshacer={({ texto, url, dano }) => anotarDeshacer({
            clave: `ataque-${Date.now()}`, texto,
            revertir: async () => {
              await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: dano }) })
              sendPartyUpdate()
            },
          })}
          onCerrar={() => setAtaqueNpc(null)} />
      )}

      {/* Etapa 7: ataques de los jugadores contra lo del DM */}
      {isMaster && ataquesJugador.length > 0 && (
        <ResolverAtaques cola={ataquesJugador} consumir={consumirAtaqueJugador} combate={enCombate(iniciativa)} onEstado={setEstadoCampo}
          pokemons={activePokemons} npcs={activeNpcs} danoAuto={danoAuto} clima={clima} ponerEfecto={ponerEfecto}
          onHpPokemon={handleHpChange} onHpNpc={handleNpcHp}
          anunciar={(texto) => sendActivity(texto, 'master', 'ataque')}
          responder={sendAtaqueResultado}
          pedirSalvacion={sendSalvacionPedida} salvacionResultado={salvacionResultado} avisarParty={sendPartyUpdate} />
      )}
      {/* Estado de un Pokémon o NPC del campo (DM) */}
      {colaEstadosTurno[0] && (
        <EstadosTurno key={colaEstadosTurno[0].clave} fase={colaEstadosTurno[0].fase} criaturas={colaEstadosTurno[0].criaturas}
          esDm={isMaster}
          onConfirmar={res => { aplicarEstadosTurno(res); setColaEstadosTurno(q => q.slice(1)) }} />
      )}
      {avisoBloqueo && (
        <Hoja titulo={i18next.t('sala:VentanasCombate.noPuedesActuar')} onClose={() => setAvisoBloqueo(null)} ancho="sm:max-w-sm" z="z-[96]"
          pie={<div className="flex justify-end"><Boton onClick={() => setAvisoBloqueo(null)}>{i18next.t('sala:VentanasCombate.aceptar')}</Boton></div>}>
          <p className="text-[15px]">{avisoBloqueo}</p>
        </Hoja>
      )}
      {entEstadosCampo && (
        <EstadosPopup titulo={i18next.t('sala:VentanasCombate.estadosDe', { name: entEstadosCampo.name })} estados={entEstadosCampo.estados} meta={enCombate(iniciativa) ? entEstadosCampo.estadosMeta : null}
          inmunes={inmunesEstadosCampo}
          nota={inmunesEstadosCampo.length ? i18next.t('sala:VentanasCombate.losEstadosTachadosNo') : null}
          onChange={(l, o) => setEstadoCampo(estadosCampo.tipo, estadosCampo.uid, l, o)}
          onClose={() => setEstadosCampo(null)} />
      )}
      {/* El jugador: aviso breve de si acertó */}
      {!isMaster && resultadoAtaque && (
        <AvisoResultado key={resultadoAtaque.at} r={resultadoAtaque} onFin={() => setResultadoAtaque(null)} />
      )}

      {/* Salvación que pide el DM a este jugador */}
      {!isMaster && salvacionPedida && (
        <TiradaSalvacion key={salvacionPedida.id} pedida={salvacionPedida}
          onResponder={(r) => { sendSalvacionResultado(r); setSalvacionPedida(null) }} />
      )}

      {confirmarSalir && (
        <Hoja titulo={i18next.t('sala:VentanasCombate.salirDeLaPartida')} onClose={() => setConfirmarSalir(false)} ancho="sm:max-w-sm" z="z-[95]"
          pie={
            <div className="flex gap-2 justify-end">
              <Boton variante="tintado" onClick={() => setConfirmarSalir(false)}>{i18next.t('sala:VentanasCombate.quedarme')}</Boton>
              <Boton variante="peligro" onClick={() => navigate(ROLE_DASHBOARD[user?.role] ?? '/')}>{i18next.t('sala:VentanasCombate.salir')}</Boton>
            </div>
          }>
          <p className="text-[15px] text-texto-2">{i18next.t('sala:VentanasCombate.puedesVolverAEntrar')}</p>
        </Hoja>
      )}

      {isPhoneLandscape && (
        <div role="alertdialog" aria-label={i18next.t('sala:VentanasCombate.giraElTelefono')}
          className="modo-oscuro fixed inset-0 z-[300] bg-fondo text-texto flex flex-col items-center justify-center gap-4 p-6 text-center">
          <Smartphone size={44} className="text-tinte animate-girar-telefono" />
          <p className="text-[17px] font-semibold text-white">{i18next.t('sala:VentanasCombate.giraElTelefono')}</p>
          <p className="text-[14px] text-texto-2 max-w-xs">{i18next.t('sala:VentanasCombate.laMesaEstaPensada')}</p>
        </div>
      )}

      {/* Esquina de abajo a la izquierda, de arriba abajo: ayuda, actividad y
          esconder iconos. El registro se abre al lado de los botones. z-[49]: por encima de los avatares
          del campo (z-[48]), que lo tapaban, y por debajo de los modales (z-50). */}
      <BotonIcono onClick={abrirCerrarLog} activo={logOpen} tamano="lg" className="icono-izq fixed left-3 bottom-[4.25rem] z-[49]"
        title={logOpen ? i18next.t('sala:VentanasCombate.cerrarLaActividad') : i18next.t('sala:VentanasCombate.verLaActividad')}>
        <ScrollText size={20} />
        {nuevasLog > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#FF453A] text-white text-[12px] font-bold grid place-items-center tabular-nums">
            {nuevasLog > 99 ? '99+' : nuevasLog}
          </span>
        )}
      </BotonIcono>
      {logOpen && (
        <div className="modo-oscuro cristal fixed left-[4.25rem] bottom-3 z-[49] w-[min(28rem,calc(100vw-5rem))] h-[min(24rem,62dvh)]
                        flex flex-col rounded-[20px] text-texto overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-separador shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <p className="text-[13px] font-semibold text-white">{i18next.t('sala:VentanasCombate.actividad')}</p>
              <ResumenSesion partidaId={id} userId={user?.user_id} />
              <BotonParche />
            </div>
            <button onClick={abrirCerrarLog} aria-label={i18next.t('sala:VentanasCombate.cerrar')} title={i18next.t('sala:VentanasCombate.cerrar')}
              className="w-7 h-7 rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0"><X size={14} strokeWidth={2.4} /></button>
          </div>
          <RegistroActividad log={log} finRef={logEndRef} />
        </div>
      )}

      {/* Mostrar / esconder los iconos de la izquierda */}
      <BotonIcono onClick={alternarIconos} tamano="lg" className="fixed left-3 bottom-3 z-[46]" data-solo-al-pasar=""
        title={ocultarIconos ? i18next.t('sala:VentanasCombate.mostrarLosIconos') : i18next.t('sala:VentanasCombate.esconderLosIconos')}>
        {ocultarIconos ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
      </BotonIcono>

      {/* Ayuda y ajustes: sonido, animaciones, nombres de los iconos, cómo se juega */}
      <BotonIcono onClick={() => setShowAyuda(true)} tamano="lg" title={i18next.t('sala:VentanasCombate.ayudaYAjustes')}
        className="icono-izq fixed left-3 bottom-[7.5rem] z-[49]">
        <CircleHelp size={20} />
      </BotonIcono>
      {showAyuda && (
        <AyudaSala esMaster={isMaster} etiquetas={etiquetas} onEtiquetas={cambiarEtiquetas} onClose={() => setShowAyuda(false)} />
      )}

      {/* Pendientes del DM */}
      {showPendientes && isMaster && (
        <Hoja titulo={i18next.t('sala:VentanasCombate.pendientes')} onClose={() => setShowPendientes(false)} ancho="sm:max-w-sm" z="z-[96]"
          pie={<div className="flex justify-end"><Boton onClick={() => setShowPendientes(false)}>{i18next.t('sala:VentanasCombate.cerrar')}</Boton></div>}>
          {totalPendientes === 0 ? (
            <p className="text-[15px] text-texto-2">{i18next.t('sala:VentanasCombate.noHayNadaEsperando')}</p>
          ) : (
            <ul className="space-y-3">
              {ataquesJugador.length > 0 && (
                <li>
                  <p className="text-[15px] font-semibold">{i18next.t('sala:VentanasCombate.ataqueDeJugadoresPor', { length: ataquesJugador.length, v: ataquesJugador.length === 1 ? '' : 's' })}</p>
                  <p className="text-[13px] text-texto-2">{i18next.t('sala:VentanasCombate.seAbrenSolosUno', { v: ataquesJugador.map(a => `${a.quien} (${a.move})`).join(', ') })}</p>
                </li>
              )}
              {xpPendientes > 0 && (
                <li>
                  <p className="text-[15px] font-semibold">{i18next.t('sala:VentanasCombate.pokemonConExperienciaPor', { xpPendientes })}</p>
                  <p className="text-[13px] text-texto-2">
                    {iniciativa?.estado === 'activa'
                      ? i18next.t('sala:VentanasCombate.laVentanaDeReparto')
                      : i18next.t('sala:VentanasCombate.laVentanaDeReparto2')}
                  </p>
                </li>
              )}
            </ul>
          )}
        </Hoja>
      )}
    </>
  )
}
