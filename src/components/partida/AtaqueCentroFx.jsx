// El ataque en el centro de la pantalla: quien ataca salta y de ahí sale el
// estallido del movimiento, con su crítico o su pifia. Salió de CentroSala
// para que también lo pinte la pantalla del espectador del mapa.
import i18next from 'i18next'
import { Sparkles } from 'lucide-react'
import { TYPE_ICONS } from '../../lib/iconosAtaque'
import { TYPE_COLORS } from '../../lib/partidaShared'
import { siluetaDe } from '../../lib/siluetas'
import { ladoTalla } from '../../lib/tallas'
import CritBurst from '../partidaRoom/CritBurst'
import PantallaRotaFx from './PantallaRotaFx'
import ArmaAtaqueFx from './ArmaAtaqueFx'

/** `attackFx` es el ataque difundido (hooks/usePantallaSala.js); `className` pone la capa (z-…) */
export default function AtaqueCentroFx({ attackFx, className = 'z-20' }) {
  if (!attackFx) return null
  const FxIcon = TYPE_ICONS[attackFx.type] ?? Sparkles
  const color  = TYPE_COLORS[attackFx.type]?.bg ?? '#888'
  // Oculto: los jugadores ven una silueta genérica, que no delata la especie
  const sombra = attackFx.hidden
  return (
    <div className={`absolute inset-0 flex items-center justify-center pointer-events-none ${className}`}>
      {/* Golpe crítico (20 natural): destello al impactar, centrado en el Pokémon */}
      {attackFx.critico && <PantallaRotaFx />}
      {attackFx.critico && (
        <div className="absolute w-80 h-80 rounded-full animate-crit-destello"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(253,230,138,0.55) 35%, rgba(255,255,255,0) 70%)' }} />
      )}
      <div className={`relative flex items-center justify-center ${attackFx.critico ? 'animate-crit-temblor' : ''}`}>
      {/* Entrenador: su avatar salta y a su derecha se anima el arma */}
      {attackFx.arma ? (
        <>
          {attackFx.sprite
            ? <img src={attackFx.sprite} alt=""
                className="w-32 h-32 object-contain drop-shadow-lg animate-move-caster"
                onError={e => { e.target.style.opacity = '0' }} />
            : <div className="w-32 h-32" />}
          <ArmaAtaqueFx fx={attackFx.arma} />
        </>
      ) : (<>
      {attackFx.sprite && (
        // Tamaño según la talla: 160 px es el mediano
        <img src={sombra ? siluetaDe(String(attackFx.origenClave ?? '').replace('campo-', '')) : attackFx.sprite} alt=""
          width={ladoTalla(160, sombra ? null : attackFx.talla)} height={ladoTalla(160, sombra ? null : attackFx.talla)}
          className={`object-contain drop-shadow-lg ${attackFx.pifia ? 'animate-move-caster-pifia' : 'animate-move-caster'}`}
          style={sombra ? { filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.35))' } : undefined}
          onError={e => { e.target.style.opacity = '0' }} />
      )}
      {!attackFx.pifia && (
      <div className={`flex flex-col items-center gap-3 ${attackFx.sprite
        ? 'absolute inset-0 justify-center animate-attack-burst-tras-salto' : 'animate-attack-burst'}`}>
        <div className="relative flex items-center justify-center">
          <span className="absolute w-24 h-24 rounded-full animate-ping opacity-60"
            style={{ backgroundColor: color }} />
          <FxIcon size={56} className="relative text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
        </div>
        <span className="px-4 py-1.5 rounded-full text-white font-black text-lg shadow-xl"
          style={{ backgroundColor: color }}>
          {attackFx.moveName}
        </span>
      </div>
      )}
      </>)}
      {(attackFx.critico || attackFx.arma || attackFx.pifia) && (
        <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 flex flex-col items-center whitespace-nowrap animate-crit-salida">
          {/* Con qué arma pegó y, si no fue crítico, el valor del ataque */}
          {attackFx.arma && (
            <span className="px-4 py-1.5 rounded-full bg-superficie border-2 border-tinte/60 text-white font-black text-lg shadow-xl animate-arma-etiqueta">
              {attackFx.moveName}{!attackFx.critico && attackFx.ataque != null ? ` · ${attackFx.ataque}` : ''}
            </span>
          )}
          {/* Pifia (1 natural): el movimiento no conecta */}
          {attackFx.pifia && (
            <span className="block text-3xl font-black italic uppercase tracking-wide text-slate-300 animate-pifia-letrero
              [text-shadow:2px_2px_0_#334155,-2px_-2px_0_#334155,2px_-2px_0_#334155,-2px_2px_0_#334155]">
              {i18next.t('sala:CentroSala.pifia')}
            </span>
          )}
          {attackFx.critico && <span className="block text-xl font-black italic uppercase tracking-wide text-tinte animate-crit-letrero
            [text-shadow:0_0_14px_rgba(251,191,36,0.9),2px_2px_0_#b91c1c,-2px_-2px_0_#b91c1c,2px_-2px_0_#b91c1c,-2px_2px_0_#b91c1c]">
            {i18next.t('sala:CentroSala.golpeCritico')}
          </span>}
          {/* Valor del golpe, como los números de crítico de los MOBA */}
          {/* Con ventana de daño el número es el daño; si no, el ataque */}
          {attackFx.critico && (attackFx.dano ?? attackFx.ataque) != null && (
            <span className="flex items-center gap-1 animate-crit-numero">
              <CritBurst />
              <span className="text-6xl font-black tabular-nums leading-none text-transparent bg-clip-text
                bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600
                [filter:drop-shadow(2px_0_0_#3b1d0a)_drop-shadow(-2px_0_0_#3b1d0a)_drop-shadow(0_2px_0_#3b1d0a)_drop-shadow(0_-2px_0_#3b1d0a)_drop-shadow(0_4px_6px_rgba(0,0,0,0.6))]">
                {attackFx.dano ?? attackFx.ataque}
              </span>
            </span>
          )}
        </span>
      )}
      </div>
    </div>
  )
}
