// Controles que comparten las tarjetas del DM (Pokémon y NPC del campo): la
// vida, el ojo, la etiqueta "Oculto" y quitar del campo.
import { useState } from 'react'
import i18next from 'i18next'
import { Eye, EyeOff, Minus, Plus, X } from 'lucide-react'
import { hpPct, hpColor } from '../../lib/partidaShared'
import { ICONO_DM } from '../../lib/tarjetaDm'
import TecladoVida from '../ui/TecladoVida'

const t = (k, o) => i18next.t(`sala:ControlesDm.${k}`, o)

export function EtiquetaOculto() {
  return (
    <span className="shrink-0 inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-tinte/15 text-tinte text-[12px] font-bold">
      <EyeOff size={12} /> {t('oculto')}
    </span>
  )
}

/* El icono dice cómo está ahora, no lo que hará al tocarlo */
export function BotonOjo({ hidden, onClick }) {
  const texto = hidden ? t('ocultoTocarParaRevelar') : t('visibleTocarParaOcultar')
  return (
    <button type="button" onClick={onClick} title={texto} aria-label={texto} aria-pressed={!hidden}
      className={`${ICONO_DM} ${hidden ? 'text-tinte' : 'text-texto-2 hover:text-white'}`}>
      {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  )
}

export function BotonQuitar({ nombre, onClick }) {
  const texto = t('quitarDelCampo', { nombre })
  return (
    <button type="button" onClick={e => { e.stopPropagation(); onClick() }} title={texto} aria-label={texto}
      className={`${ICONO_DM} -mt-1.5 -mr-1.5 text-texto-2 hover:text-peligro`}>
      <X size={17} />
    </button>
  )
}

/* − barra + : de a un punto. Tocar la cifra abre el teclado. onHp(delta) */
export function VidaDm({ nombre, e, onHp }) {
  const [teclado, setTeclado] = useState(false)
  const paso = 'w-10 h-10 shrink-0 rounded-lg bg-elevada flex items-center justify-center text-white transition-colors'
  return (
    <div className="flex items-center gap-2 mt-2">
      <button type="button" onClick={() => onHp(-1)} aria-label={t('quitar1', { nombre })} className={`${paso} hover:bg-acento-hover`}>
        <Minus size={16} />
      </button>
      <button type="button" onClick={() => setTeclado(true)} title={t('cambiarVida')}
        aria-label={t('cambiarVidaDe', { nombre, valor: e.hp_current, max: e.hp_max })}
        className="flex-1 min-w-0 h-10 px-2 rounded-lg hover:bg-relleno transition-colors flex flex-col justify-center gap-1">
        <span className="block w-full h-2.5 rounded-full bg-elevada overflow-hidden">
          <span className="block h-full rounded-full transition-all" style={{ width: `${hpPct(e)}%`, backgroundColor: hpColor(hpPct(e)) }} />
        </span>
        <span className="block text-center text-[13px] leading-none font-bold text-white tabular-nums underline decoration-dotted decoration-texto-2 underline-offset-[3px]">
          HP {e.hp_current}/{e.hp_max}
        </span>
      </button>
      <button type="button" onClick={() => onHp(1)} aria-label={t('sumar1', { nombre })} className={`${paso} hover:bg-ok`}>
        <Plus size={16} />
      </button>
      {teclado && (
        <TecladoVida nombre={nombre} valor={e.hp_current} max={e.hp_max} onAplicar={onHp} onClose={() => setTeclado(false)} />
      )}
    </div>
  )
}
