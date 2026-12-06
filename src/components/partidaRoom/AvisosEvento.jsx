// Avisos del evento y del modo lucha: alerta Hielo y Fuego, textos de inicio, HP reclamado u otorgado, premio y paneles de lucha.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useSala } from './salaContext'
import i18next from 'i18next'
import { Flame, Snowflake } from 'lucide-react'
import { PlayerCard } from '../PartyPanel'
import BarraTurno from '../BarraTurno'
import { ClimaChip } from '../partida/ClimaChip'

export default function AvisosEvento({ fightChars, fightMsg, introPhase, isPhone, isPhoneLandscape, onClima, onIniciativa, showHeal, showHit, showPrize, terminarTurno, turnoBusy }) {
  const { clima, eventActive, fight, iniciativa, invocados, isMaster, personajeId, presentes, user } = useSala()
  return (
    <>
      {/* Alerta "Hielo y Fuego" abajo a la izquierda, al lado del control de iconos */}
      {eventActive && (
        <div className="fixed left-[7.75rem] bottom-3.5 z-[45] flex items-center gap-1.5 bg-acento text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg border border-tinte/60">
          <Snowflake size={14} className="text-cyan-200" />
          <span>{i18next.t('sala:AvisosEvento.hieloYFuego')}</span>
          <Flame size={14} className="text-orange-300" />
        </div>
      )}

      {/* Secuencia de inicio del evento (solo trainers) */}
      {!isMaster && introPhase === 1 && (
        <div className="pointer-events-none fixed inset-0 z-[47] flex items-center justify-center p-6">
          <p className="max-w-2xl text-center text-3xl md:text-4xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            {i18next.t('sala:AvisosEvento.haLlegadoElMaster')}
          </p>
        </div>
      )}
      {!isMaster && introPhase === 2 && (
        <div className="pointer-events-none fixed inset-0 z-[47] flex items-center justify-center p-6">
          <p className="flex items-center justify-center gap-3 max-w-2xl text-center text-3xl md:text-4xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            <Snowflake size={36} className="text-cyan-200 shrink-0" />
            <span>{i18next.t('sala:AvisosEvento.haIniciadoElEvento')}</span>
            <Flame size={36} className="text-orange-300 shrink-0" />
          </p>
        </div>
      )}

      {/* Aviso "Rave reclamó 1 HP" durante 5s (solo trainers) */}
      {!isMaster && showHit && (
        <div className="pointer-events-none fixed inset-0 z-[46] flex items-center justify-center p-6">
          <p className="max-w-2xl text-center text-2xl md:text-3xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            {i18next.t('sala:AvisosEvento.raveAReclamado1')}
          </p>
        </div>
      )}

      {/* Aviso "Rave otorgó 1 HP" durante 5s (solo trainers) */}
      {!isMaster && showHeal && (
        <div className="pointer-events-none fixed inset-0 z-[46] flex items-center justify-center p-6">
          <p className="max-w-2xl text-center text-2xl md:text-3xl font-black text-green-300 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            {i18next.t('sala:AvisosEvento.raveHaOtorgado1hp')}
          </p>
        </div>
      )}

      {/* Aviso de premio (Yoyo Nordico) durante 5s, solo para el personaje premiado */}
      {!isMaster && showPrize && (
        <div className="pointer-events-none fixed inset-0 z-[46] flex flex-col items-center justify-center gap-4 p-6">
          <img src="/evento0/yoyo.png" alt={i18next.t('sala:AvisosEvento.yoyoNordico')}
            className="w-40 h-40 object-contain drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] animate-event-pop" />
          <p className="max-w-md text-center text-2xl md:text-3xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            {i18next.t('sala:AvisosEvento.felicitacionesObtuvisteUnYoyo')}
          </p>
        </div>
      )}

      {/* Modo lucha — mensaje central 10s (solo trainer/espectador) */}
      {!isMaster && fight.active && fightMsg && (
        <div className="pointer-events-none fixed inset-0 z-[42] flex items-center justify-center p-6">
          <p className="max-w-2xl text-center text-2xl md:text-3xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] animate-event-pop">
            {i18next.t('sala:AvisosEvento.losJugadoresDeberanPelear', { v: fight.players.map(p => p.nombre).join(' y ') })}
          </p>
        </div>
      )}

      {/* Modo lucha — paneles de los peleadores (solo trainer/espectador) */}
      {!isMaster && fight.active && (() => {
        // Celular: vertical −20% (0.8), horizontal −40% (0.6)
        const rivalScale = isPhoneLandscape ? 'scale-[0.6]' : (isPhone ? 'scale-[0.8]' : '')
        const renderFighter = (player) => {
          if (!player) return null
          const char = fightChars.find(c => String(c.id_personaje) === String(player.id_personaje))
          if (!char) return null
          const pres = presentes.find(u => String(u.user_id) === String(player.user_id))
          const inv = invocados[String(player.id_personaje)]
          return <PlayerCard char={char} pres={pres} invId={inv} hideHp={false} />
        }
        const imSelected = personajeId != null && fight.players.some(p => String(p.id_personaje) === String(personajeId))
        if (imSelected) {
          // Seleccionado: ve al rival arriba
          const rival = fight.players.find(p => String(p.id_personaje) !== String(personajeId))
          return (
            <div className={`fixed top-16 left-1/2 -translate-x-1/2 z-[20] origin-top ${rivalScale}`}>
              {renderFighter(rival)}
            </div>
          )
        }
        // No seleccionado: ve a ambos peleadores (arriba y abajo)
        return (
          <>
            <div className={`fixed top-16 left-1/2 -translate-x-1/2 z-[20] origin-top ${rivalScale}`}>
              {renderFighter(fight.players[0])}
            </div>
            <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[20] origin-bottom ${rivalScale}`}>
              {renderFighter(fight.players[1])}
            </div>
          </>
        )
      })()}

      {/* Turno en curso y clima arriba: solo para el espectador. El entrenador
          los lleva en su columna de iconos (onIniciativa/onClima) y el máster
          debajo de sus dados. */}
      {!isMaster && ((iniciativa?.estado === 'activa' && !onIniciativa) || (clima && !onClima)) && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] flex flex-col items-center gap-1.5">
          {iniciativa?.estado === 'activa' && !onIniciativa && (
            <BarraTurno iniciativa={iniciativa} userId={user?.user_id}
              onTerminar={terminarTurno} busy={turnoBusy} />
          )}
          {!onClima && <ClimaChip clima={clima} />}
        </div>
      )}
    </>
  )
}
