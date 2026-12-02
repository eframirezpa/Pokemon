// Ventanas del combate en la sala: experiencia, ataques por resolver, estados del campo, resultado, salvaciones, registro, ayuda y pendientes del DM.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useSala } from './salaContext'
import AvisoResultado from './AvisoResultado'
import { ROLE_DASHBOARD } from '../../lib/rutasRol'
import { X, ScrollText, PanelLeftClose, PanelLeftOpen, Smartphone, CircleHelp } from 'lucide-react'
import ResumenSesion from '../ResumenSesion'
import { BotonParche } from '../NotasParche'
import { apiFetch } from '../../api'
import RepartoXpDm from '../partida/RepartoXpDm'
import AtaqueDm from '../partida/AtaqueDm'
import AtaqueNpc from '../partida/AtaqueNpc'
import NpcFichaModal from '../NpcFichaModal'
import { incapacitado } from '../../lib/estados'
import TiradaSalvacion from '../partida/TiradaSalvacion'
import ResolverAtaques from '../partida/ResolverAtaques'
import { EstadosPopup } from '../EstadosControl'
import EstadosTurno from '../partida/EstadosTurno'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import BotonIcono from '../partida/BotonIcono'
import AyudaSala from '../partida/AyudaSala'
import RegistroActividad from '../partida/RegistroActividad'

export default function VentanasCombate({ anunciarAtaqueNpc, ataqueNpc, fichaNpc, handleNpcAttack, setAtaqueNpc, setFichaNpc, abrirCerrarLog, alternarIconos, anotarDeshacer, aplicarEstadosTurno, ataqueDm, avisoBloqueo, cambiarEtiquetas, colaEstadosTurno, confirmarSalir, danoAuto, entEstadosCampo, estadosCampo, etiquetas, handleHpChange, handleNpcHp, inmunesEstadosCampo, isPhoneLandscape, logEndRef, logOpen, navigate, nuevasLog, ocultarIconos, ponerEfecto, setAtaqueDm, setAvisoBloqueo, setColaEstadosTurno, setConfirmarSalir, setEstadoCampo, setEstadosCampo, setShowAyuda, setShowPendientes, showAyuda, showPendientes, totalPendientes, xpPendientes, xpRevisar }) {
  const { activeNpcs, activePokemons, ataquesJugador, capturaFx, clima, consumirAtaqueJugador, id, iniciativa, invocados, isMaster, log, presentes, resultadoAtaque, salvacionPedida, salvacionResultado, sendActivity, sendAtaqueResultado, sendAttack, sendMasterMessage, sendPartyUpdate, sendSalvacionPedida, sendSalvacionResultado, setResultadoAtaque, setSalvacionPedida, user } = useSala()
  return (
    <>
      {/* Experiencia en mesa: el DM reparte cada Pokémon derrotado o atrapado
          (al cerrar la iniciativa, o en el momento si no hay combate) */}
      {isMaster && (
        <RepartoXpDm partidaId={id} revisar={`${xpRevisar}-${iniciativa?.estado ?? 'sin'}-${capturaFx ? 1 : 0}`}
          presentes={presentes} invocados={invocados}
          onConfirmada={(xp, reparto) => {
            sendActivity(`Experiencia por ${xp.xp_pokemon}: ${reparto.map(r => `${r.nombre || 'Entrenador'} ${Number(r.xp).toLocaleString('es')} XP`).join(', ')}`, 'master', 'experiencia')
            sendPartyUpdate()
          }} />
      )}

      {isMaster && ataqueDm && (
        <AtaqueDm key={`${ataqueDm.atacante.uid}-${ataqueDm.move.move_name}`} partidaId={id}
          atacante={ataqueDm.atacante} move={ataqueDm.move} presentes={presentes} invocados={invocados}
          onAnunciar={(texto, ataque) => {
            sendMasterMessage(texto)
            sendActivity(texto, 'master', 'ataque')
            // soloFx: la línea del registro ya la escribe AtaqueDm, más completa
            sendAttack({ ...ataque, soloFx: true })
          }}
          onAplicado={sendPartyUpdate}
          sendSalvacionPedida={sendSalvacionPedida} salvacionResultado={salvacionResultado}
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
          accionInicial={ataqueNpc.accion} detalle={ataqueNpc.detalle} presentes={presentes} invocados={invocados}
          onAnunciar={(texto, ataque) => {
            sendMasterMessage(texto)
            sendActivity(texto, 'master', 'ataque')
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
        <ResolverAtaques cola={ataquesJugador} consumir={consumirAtaqueJugador} onEstado={setEstadoCampo}
          pokemons={activePokemons} npcs={activeNpcs} danoAuto={danoAuto} clima={clima} ponerEfecto={ponerEfecto}
          onHpPokemon={handleHpChange} onHpNpc={handleNpcHp}
          anunciar={(texto) => sendActivity(texto, 'master', 'ataque')}
          responder={sendAtaqueResultado} />
      )}
      {/* Estado de un Pokémon o NPC del campo (DM) */}
      {colaEstadosTurno[0] && (
        <EstadosTurno key={colaEstadosTurno[0].clave} fase={colaEstadosTurno[0].fase} criaturas={colaEstadosTurno[0].criaturas}
          esDm={isMaster}
          onConfirmar={res => { aplicarEstadosTurno(res); setColaEstadosTurno(q => q.slice(1)) }} />
      )}
      {avisoBloqueo && (
        <Hoja titulo="No puedes actuar" onClose={() => setAvisoBloqueo(null)} ancho="sm:max-w-sm" z="z-[96]"
          pie={<div className="flex justify-end"><Boton onClick={() => setAvisoBloqueo(null)}>Aceptar</Boton></div>}>
          <p className="text-[15px]">{avisoBloqueo}</p>
        </Hoja>
      )}
      {entEstadosCampo && (
        <EstadosPopup titulo={`Estados de ${entEstadosCampo.name}`} estados={entEstadosCampo.estados} meta={entEstadosCampo.estadosMeta}
          inmunes={inmunesEstadosCampo}
          nota={inmunesEstadosCampo.length ? 'Los estados tachados no le afectan por su tipo.' : null}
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
        <Hoja titulo="¿Salir de la partida?" onClose={() => setConfirmarSalir(false)} ancho="sm:max-w-sm" z="z-[95]"
          pie={
            <div className="flex gap-2 justify-end">
              <Boton variante="tintado" onClick={() => setConfirmarSalir(false)}>Quedarme</Boton>
              <Boton variante="peligro" onClick={() => navigate(ROLE_DASHBOARD[user?.role] ?? '/')}>Salir</Boton>
            </div>
          }>
          <p className="text-[15px] text-texto-2">Puedes volver a entrar cuando quieras desde tus partidas.</p>
        </Hoja>
      )}

      {isPhoneLandscape && (
        <div role="alertdialog" aria-label="Gira el teléfono"
          className="modo-oscuro fixed inset-0 z-[300] bg-fondo text-texto flex flex-col items-center justify-center gap-4 p-6 text-center">
          <Smartphone size={44} className="text-tinte animate-girar-telefono" />
          <p className="text-[17px] font-semibold text-white">Gira el teléfono</p>
          <p className="text-[14px] text-texto-2 max-w-xs">La mesa está pensada para jugarse en vertical.</p>
        </div>
      )}

      {/* Esquina de abajo a la izquierda, de arriba abajo: ayuda, actividad y
          esconder iconos. El registro se abre al lado de los botones. z-[49]: por encima de los avatares
          del campo (z-[48]), que lo tapaban, y por debajo de los modales (z-50). */}
      <BotonIcono onClick={abrirCerrarLog} activo={logOpen} tamano="lg" className="fixed left-3 bottom-[4.25rem] z-[49]"
        title={logOpen ? 'Cerrar la actividad' : 'Ver la actividad'}>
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
              <p className="text-[13px] font-semibold text-white">Actividad</p>
              <ResumenSesion partidaId={id} userId={user?.user_id} />
              <BotonParche />
            </div>
            <button onClick={abrirCerrarLog} aria-label="Cerrar" title="Cerrar"
              className="w-7 h-7 rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0"><X size={14} strokeWidth={2.4} /></button>
          </div>
          <RegistroActividad log={log} finRef={logEndRef} />
        </div>
      )}

      {/* Mostrar / esconder los iconos de la izquierda */}
      <BotonIcono onClick={alternarIconos} tamano="lg" className="fixed left-3 bottom-3 z-[46]" data-solo-al-pasar=""
        title={ocultarIconos ? 'Mostrar los iconos' : 'Esconder los iconos'}>
        {ocultarIconos ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
      </BotonIcono>

      {/* Ayuda y ajustes: sonido, animaciones, nombres de los iconos, cómo se juega */}
      <BotonIcono onClick={() => setShowAyuda(true)} tamano="lg" title="Ayuda y ajustes"
        className="fixed left-3 bottom-[7.5rem] z-[49]">
        <CircleHelp size={20} />
      </BotonIcono>
      {showAyuda && (
        <AyudaSala esMaster={isMaster} etiquetas={etiquetas} onEtiquetas={cambiarEtiquetas} onClose={() => setShowAyuda(false)} />
      )}

      {/* Pendientes del DM */}
      {showPendientes && isMaster && (
        <Hoja titulo="Pendientes" onClose={() => setShowPendientes(false)} ancho="sm:max-w-sm" z="z-[96]"
          pie={<div className="flex justify-end"><Boton onClick={() => setShowPendientes(false)}>Cerrar</Boton></div>}>
          {totalPendientes === 0 ? (
            <p className="text-[15px] text-texto-2">No hay nada esperando tu decisión.</p>
          ) : (
            <ul className="space-y-3">
              {ataquesJugador.length > 0 && (
                <li>
                  <p className="text-[15px] font-semibold">{ataquesJugador.length} ataque{ataquesJugador.length === 1 ? '' : 's'} de jugadores por resolver</p>
                  <p className="text-[13px] text-texto-2">Se abren solos, uno tras otro: {ataquesJugador.map(a => `${a.quien} (${a.move})`).join(', ')}.</p>
                </li>
              )}
              {xpPendientes > 0 && (
                <li>
                  <p className="text-[15px] font-semibold">{xpPendientes} Pokémon con experiencia por repartir</p>
                  <p className="text-[13px] text-texto-2">
                    {iniciativa?.estado === 'activa'
                      ? 'La ventana de reparto sale al cerrar la iniciativa.'
                      : 'La ventana de reparto ya está abierta o sale en cuanto cierres esta.'}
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
