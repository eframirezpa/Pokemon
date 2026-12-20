// Cabecera del panel de combate: dados de golpe, fórmula, inspiración, estados y atajos.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import i18next from 'i18next'
import { Backpack, Pencil, Sword } from 'lucide-react'
import { InspiradoInfoButton } from '../../InspiradoAura'
import { EstadoTrigger } from '../../EstadosControl'
import { ICONO_REDONDO } from '../../../lib/trainerCombatShared'

export default function CabeceraPanel({ abrirFormula, estadosTitle, hitDice, inspirado, onEstados, onHeldItems, onInspiradoInfo, onManageHitDice, onSwitch, recursos, skills, switchLabel, switchSprite, v }) {
  return (
    <>
      {/* Dados de golpe a la izquierda y el atajo al otro panel a la derecha */}
      {(hitDice || switchSprite || onHeldItems || (recursos && skills.length > 0)) && (
        <div className="flex items-center gap-2 mb-3">
          {/* Dados de golpe: solo se informan (y el lápiz los ajusta). No se
              gastan en combate: por regla se usan en el descanso corto. */}
          {hitDice && (
            // Toda la ficha es el botón: el lápiz solo medía 13 px. Ajusta lo
            // que queda: el total sale del nivel.
            <button type="button" onClick={() => onManageHitDice?.()} title={i18next.t('sala:CabeceraPanel.ajustarDadosDeGolpe')}
              aria-label={`${i18next.t('sala:CabeceraPanel.ajustarDadosDeGolpe')}: ${hitDice.actual}/${hitDice.maximo}`}
              className="toque h-9 flex items-center gap-1.5 bg-superficie hover:bg-relleno-2 rounded-lg px-2 min-w-0 transition-colors">
              <Pencil size={13} className="shrink-0 text-texto-2" />
              <span className={`text-[12px] font-black tabular-nums whitespace-nowrap ${hitDice.actual <= 0 ? 'text-tinte' : 'text-texto'}`}>
                {/* En el celular no cabe el nombre entero junto a los demás botones */}
                <span className="sm:hidden">HD</span><span className="hidden sm:inline">HIT DICE</span> {hitDice.actual}/{hitDice.maximo}
              </span>
            </button>
          )}

          {/* Recordatorio de cómo se tira un ataque con stat. Lleva a la
              pestaña Stats porque el modificador que pide la fórmula está
              justo ahí: se abre la pestaña y encima el detalle. */}
          {recursos && (v.stats || []).length > 0 && (
            <button onClick={abrirFormula}
              title={i18next.t('sala:CabeceraPanel.formulaDeAtaque')}
              className="toque h-9 shrink-0 flex items-center gap-1 bg-superficie hover:bg-relleno-2
                         text-texto hover:text-white rounded-lg px-2 transition-colors">
              <Sword size={13} />
              {/* Medido en Chromium: por debajo de 360px la fila queda justa y
                  el botón le come 21px al contador de dados, que perdería el
                  último dígito de "12/12". Ahí se queda solo la espada. */}
              <span className="text-[12px] font-black tracking-wide max-[359px]:hidden">F(x)</span>
            </button>
          )}

          {/* Punto de inspiración: junto al botón de fórmula, no flotando
              sobre el avatar -de ahí solo queda el aura-. */}
          {inspirado && onInspiradoInfo && (
            <InspiradoInfoButton size={30} overlay={false} onClick={onInspiradoInfo} />
          )}

          {/* Estados alterados: a la derecha del botón de fórmula */}
          {onEstados && <EstadoTrigger size={30} onClick={onEstados} title={estadosTitle} />}

          {/* Grupo pegado al borde derecho, bajo la X de cerrar: los objetos
              equipados y, a su derecha, el salto al otro panel. ml-auto va en
              el grupo para que los dos se muevan juntos haya o no dados de
              golpe a su izquierda. */}
          <div className="ml-auto flex items-center gap-2">
            {onHeldItems && (
              /* Misma estética que el icono lateral de mochila. A 36px y no a
                 40 para que case con el sprite que lleva al lado. */
              <button onClick={onHeldItems} title={i18next.t('sala:CabeceraPanel.heldItems')}
                className={`${ICONO_REDONDO} w-9 h-9`}>
                <Backpack size={17} />
              </button>
            )}
            {/* En el panel del entrenador se ve al Pokémon invocado y en el del
                Pokémon al entrenador. Sin Pokémon invocado no hay a dónde
                saltar y el botón no se pinta. */}
            {switchSprite && (
              <button onClick={() => onSwitch?.()} title={switchLabel}
                className="shrink-0 w-9 h-9 rounded-lg bg-superficie hover:bg-relleno-2 flex items-center justify-center transition-colors">
                <img src={switchSprite} alt={switchLabel} className="w-7 h-7 object-contain"
                  onError={e => { e.target.style.opacity = '0.2' }} />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
