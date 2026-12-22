// Parte de arriba de la sala: barra del DM y del jugador, efectos de evento y clima, y contadores.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useSala } from './salaContext'
import i18next from 'i18next'
import { LogOut, Undo2, Bell } from 'lucide-react'
import { TONE } from '../../lib/partidaShared'
import { MasterSendMessage } from '../partida/MasterSendMessage'
import { Embers, Snow, ClimaEfecto } from '../partida/WeatherEffects'
import { ClimaIcono } from '../partida/ClimaChip'
import { TurnoIcono } from '../partida/TurnoIcono'
import AvisoMaster from '../partida/AvisoMaster'
import CasillasAccion from '../partida/CasillasAccion'

export default function BarraSuperior({ cambiarCasillas, counterCfg, deshacerUltimo, eventFlash, fireActive, miClaveTurno, pilaDeshacer, setConfirmarSalir, setShowPendientes, terminarTurno, totalPendientes, turnoActual, turnoBusy }) {
  const { background, clima, counters, eventActive, id, iniciativa, isMaster, masterMessage, sendMasterMessage, user } = useSala()
  return (
    <>
      {/* Barra superior: solo la del master, que escribe sus mensajes desde
          ahí (su rediseño es de la etapa 5). Los jugadores no la tienen: el
          mensaje del master es un aviso plegable arriba a la izquierda y
          "Salir" una cápsula arriba a la derecha. */}
      {isMaster ? (
        // Mismo alto que la barra de antes (el panel del master se apoya en ella),
        // pero como cápsulas de cristal: el mensaje a la izquierda y "Salir"
        // a la derecha, igual que en la sala de los jugadores.
        // En el celular el turno no cabe junto al mensaje: baja a una segunda fila.
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-1.5 min-h-14 shrink-0">
          <div className="cristal flex-1 min-w-[9rem] rounded-full p-1">
            <MasterSendMessage onSend={sendMasterMessage} compact />
          </div>
          {/* Turno y clima del máster, en la barra como los de los jugadores */}
          <div className="order-last basis-full pl-12 sm:pl-0 sm:order-none sm:basis-auto min-w-0 flex items-center justify-center gap-2 empty:hidden">
            <TurnoIcono iniciativa={iniciativa} userId={user?.user_id} onTerminar={terminarTurno} busy={turnoBusy} partidaId={id} />
            {clima && <ClimaIcono clima={clima} />}
            {/* Casillas de acción de quien juega ahora: las del DM se pueden
                tocar; las de un jugador solo se miran */}
            {turnoActual && (
              <CasillasAccion iniciativa={iniciativa} clave={turnoActual.clave} compacto={!turnoActual.es_master}
                editable={turnoActual.clave === miClaveTurno} onCambiar={cambiarCasillas} />
            )}
          </div>
          <button type="button" onClick={deshacerUltimo} disabled={!pilaDeshacer.length}
            data-etiqueta={pilaDeshacer.length ? i18next.t('sala:BarraSuperior.deshacer', { texto: pilaDeshacer[pilaDeshacer.length - 1].texto }) : i18next.t('sala:BarraSuperior.nadaQueDeshacer')} data-lado="izq"
            aria-label={pilaDeshacer.length ? i18next.t('sala:BarraSuperior.deshacer', { texto: pilaDeshacer[pilaDeshacer.length - 1].texto }) : i18next.t('sala:BarraSuperior.nadaQueDeshacer')}
            className="cristal shrink-0 w-11 h-11 rounded-full grid place-items-center text-[#E2D8E4]
                       hover:bg-[rgba(72,72,74,.85)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors">
            <Undo2 size={18} />
          </button>
          <button type="button" onClick={() => setShowPendientes(true)}
            data-etiqueta={totalPendientes ? i18next.t('sala:BarraSuperior.pendientes2', { totalPendientes }) : i18next.t('sala:BarraSuperior.sinPendientes')} aria-label={i18next.t('sala:BarraSuperior.pendientes', { totalPendientes })}
            className="relative cristal shrink-0 w-11 h-11 rounded-full grid place-items-center text-[#E2D8E4]
                       hover:bg-[rgba(72,72,74,.85)] transition-colors">
            <Bell size={18} />
            {totalPendientes > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#FF453A] text-white text-[12px] font-bold grid place-items-center tabular-nums">
                {totalPendientes > 99 ? '99+' : totalPendientes}
              </span>
            )}
          </button>
          <button type="button" onClick={() => setConfirmarSalir(true)}
            data-etiqueta={i18next.t('sala:BarraSuperior.salirDeLaPartida')} aria-label={i18next.t('sala:BarraSuperior.salirDeLaPartida')}
            className="cristal shrink-0 w-11 h-11 rounded-full grid place-items-center
                       text-peligro hover:bg-[rgba(72,72,74,.85)] transition-colors">
            <LogOut size={18} />
          </button>
        </div>
      ) : (
        <>
          {/* Hueco del alto de la barra que había: el campo queda donde estaba
              y no se mete debajo del aviso ni de "Salir" */}
          <div className="h-14 shrink-0" aria-hidden />
          <AvisoMaster mensaje={masterMessage} avatar={eventActive ? '/evento0/avatar.png' : '/avatars/chuckface.png'} />
          <button type="button" onClick={() => setConfirmarSalir(true)}
            data-etiqueta={i18next.t('sala:BarraSuperior.salirDeLaPartida')} aria-label={i18next.t('sala:BarraSuperior.salirDeLaPartida')}
            className="icono-top modo-oscuro cristal fixed right-3 top-3 z-[47] w-11 h-11 rounded-full grid place-items-center
                       text-peligro hover:bg-[rgba(72,72,74,.85)] transition-colors">
            <LogOut size={18} />
          </button>
        </>
      )}

      {/* Efectos de evento (solo trainer/espectador) */}
      {!isMaster && fireActive && <Embers />}
      {!isMaster && !!background && background.includes('/evento0/frost') && <Snow />}
      {/* Clima de combate: el efecto solo en la vista de jugadores y espectadores */}
      {!isMaster && clima && <ClimaEfecto key={clima} clima={clima} />}

      {/* Contadores del evento (fire/frost) — centrados (solo trainer/espectador) */}
      {!isMaster && counterCfg && (
        <div className="pointer-events-none fixed inset-0 z-[16] flex items-center justify-center">
          <div className="flex items-center gap-6 scale-[0.7]">
            {['up', 'down'].map(k => {
              const cfg = counterCfg[k]; const t = TONE[cfg.tone]
              return (
                <div key={k} style={{ flex: 'none', width: '7rem', height: '6rem' }}
                  className={`flex flex-col items-center justify-center overflow-hidden rounded-2xl border-2 shadow-2xl ${t.box}`}>
                  <span className={`text-xs font-black uppercase whitespace-nowrap ${t.text}`}>{cfg.label}</span>
                  <span className={`text-4xl font-black leading-none tabular-nums ${t.text}`}>{counters[k]}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Avatar central del evento durante 5s (solo trainer/espectador) */}
      {!isMaster && eventFlash && (
        <div className="pointer-events-none fixed inset-0 z-[40] flex items-center justify-center">
          <img src="/evento0/avatar.png" alt={i18next.t('sala:BarraSuperior.evento')}
            className="w-96 h-96 object-contain drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)] animate-event-pop" />
        </div>
      )}
    </>
  )
}
