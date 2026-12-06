// Cabecera del panel de combate: dados de golpe, fórmula, inspiración, estados y atajos.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import Sigla from '../../ui/Sigla'
import i18next from 'i18next'
import { Backpack, Pencil, Sword } from 'lucide-react'
import { InspiradoInfoButton } from '../../InspiradoAura'
import { EstadoTrigger } from '../../EstadosControl'
import { ICONO_REDONDO } from '../../../lib/trainerCombatShared'

export default function CabeceraPanel({ bonoRuta, estadosTitle, getObjetivos, hitDice, inspirado, onEstados, onHeldItems, onInspiradoInfo, onManageHitDice, onSwitch, panelRef, recursos, setBonus, setDado, setEligiendoStat, setObjetivos, setProfManual, setStatManual, setTabPanel, setVerFormula, skills, switchLabel, switchSprite, v }) {
  return (
    <>
      {/* Dados de golpe a la izquierda y el atajo al otro panel a la derecha */}
      {(hitDice || switchSprite || onHeldItems || (recursos && skills.length > 0)) && (
        <div className="flex items-center gap-2 mb-3">
          {/* Dados de golpe: solo se informan (y el lápiz los ajusta). No se
              gastan en combate: por regla se usan en el descanso corto. */}
          {hitDice && (
            <div className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1.5 min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                {/* El lápiz solo ajusta lo que queda: el total sale del nivel. */}
                <button onClick={() => onManageHitDice?.()} title={i18next.t('sala:CabeceraPanel.ajustarDadosDeGolpe')}
                  className="shrink-0 text-texto-2 hover:text-tinte transition-colors">
                  <Pencil size={13} />
                </button>
                <span className={`text-[10px] font-black tabular-nums truncate ${hitDice.actual <= 0 ? 'text-tinte' : 'text-texto'}`}>
                  <Sigla de="HIT DICE">HIT DICE</Sigla> {hitDice.actual}/{hitDice.maximo}
                </span>
              </div>
            </div>
          )}

          {/* Recordatorio de cómo se tira un ataque con stat. Lleva a la
              pestaña Stats porque el modificador que pide la fórmula está
              justo ahí: se abre la pestaña y encima el detalle. */}
          {recursos && (v.stats || []).length > 0 && (
            <button onClick={() => {
                setTabPanel('stats')
                setDado(''); setStatManual(null); setProfManual(null); setEligiendoStat(false)
                setBonus(String(bonoRuta.total || 0))
                // El panel está centrado y su altura depende del contenido, así
                // que el borde solo se sabe midiendo en el momento de abrir.
                setObjetivos(getObjetivos?.() || [])
                setVerFormula(Math.max(0, Math.round(panelRef.current?.getBoundingClientRect().top ?? 0)))
              }}
              title={i18next.t('sala:CabeceraPanel.formulaDeAtaque')}
              className="shrink-0 flex items-center gap-1 bg-superficie hover:bg-relleno-2
                         text-texto hover:text-white rounded-lg px-2 py-1.5 transition-colors">
              <Sword size={13} />
              {/* Medido en Chromium: por debajo de 360px la fila queda justa y
                  el botón le come 21px al contador de dados, que perdería el
                  último dígito de "12/12". Ahí se queda solo la espada. */}
              <span className="text-[10px] font-black tracking-wide max-[359px]:hidden">F(x)</span>
            </button>
          )}

          {/* Punto de inspiración: junto al botón de fórmula, no flotando
              sobre el avatar -de ahí solo queda el aura-. */}
          {inspirado && onInspiradoInfo && (
            <InspiradoInfoButton size={26} overlay={false} onClick={onInspiradoInfo} />
          )}

          {/* Estados alterados: a la derecha del botón de fórmula */}
          {onEstados && <EstadoTrigger size={26} onClick={onEstados} title={estadosTitle} />}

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
