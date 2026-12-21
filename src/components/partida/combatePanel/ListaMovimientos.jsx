// Lista de movimientos y pasivas del Pokémon en el panel de combate.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import Sigla from '../../ui/Sigla'
import i18next from 'i18next'
import { Pencil } from 'lucide-react'
import { MOVE_TYPE_COLORS } from '../../../lib/combatePanel'

export default function ListaMovimientos({ attackBonos, bloqueo, soloMelee = null, vetoMovimiento = null, mostrarVeto = false, castDisabled, moves, onCastRequest, onManagePP, pasivas, recursos, setAbilityInfo, setMoveInfo, tabPanel }) {
  return (
    <>
      {/* Sin scroll: como mucho son 6 movimientos más las pasivas, caben todos */}
      <div className={`space-y-1 ${tabPanel !== 'moves' || recursos ? 'hidden' : ''}`}>
        {(moves || []).map((m, i) => {
          // Los PP viven en personaje_pokemon_moves; max 0 = ilimitado (Struggle)
          const maxPP = Number(m.personaje_pokemon_moves_max_pp) || 0
          const unlimited = maxPP === 0
          const pp = Number(m.personaje_pokemon_moves_current_pp) || 0
          const disabled = !unlimited && pp <= 0
          // Ataque que solo puede ser cuerpo a cuerpo: los demás movimientos no se lanzan
          const veto = bloqueo || (soloMelee && String(m.move_range || '').trim().toLowerCase() !== 'melee' ? soloMelee : null)
            || vetoMovimiento?.(m) || null   // p. ej. el objetivo ya elegido queda fuera de su alcance
          return (
            <div key={i} className="flex items-center justify-between gap-2 bg-superficie rounded-lg pl-2.5 pr-1.5 py-1.5">
              <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <button onClick={() => setMoveInfo(m)} title={i18next.t('sala:ListaMovimientos.verDetalleDelMovimiento')}
                  className="toque text-white text-[13px] font-medium underline decoration-dotted decoration-gray-400 underline-offset-2 hover:text-tinte transition-colors">
                  {m.move_name}
                </button>
                {/* Recordatorio de que este movimiento tiene un bono
                    condicional: no desaparece al mirarlo, porque la
                    condición hay que comprobarla en cada tirada. El
                    detalle dice cuál es. */}
                {attackBonos.length > 0 && (
                  <span title={attackBonos.map(a => `${a.feat_name}: Atk+${a.valor}${a.terreno ? ` (${a.terreno})` : ''}`).join(' · ')}
                    className="shrink-0 w-2 h-2 rounded-full bg-acento ring-2 ring-red-500/30" />
                )}
                <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0"
                  style={{ backgroundColor: MOVE_TYPE_COLORS[m.move_type] || '#9CA3AF' }}>{m.move_type}</span>
              </div>
              {/* Rango y duración, debajo del nombre: así el nombre se lee entero */}
              <p className="mt-0.5 text-[12px] text-texto-2 truncate">{[m.move_range, m.move_duration].filter(Boolean).join(' · ') || '—'}</p>
              {/* En la ventana corta de ataque se dice por qué este no aplica */}
              {mostrarVeto && veto && <p className="text-[12px] font-semibold text-peligro">{veto}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Lápiz pegado a los PP. Struggle no lo lleva: sus PP son ilimitados */}
                <div className="flex items-center gap-1 shrink-0">
                  {!unlimited && (
                    <button onClick={() => onManagePP?.(m)} title={i18next.t('sala:ListaMovimientos.gestionDePp')} aria-label={i18next.t('sala:ListaMovimientos.gestionDePp')}
                      className="toque shrink-0 text-texto-2 hover:text-tinte transition-colors">
                      <Pencil size={13} />
                    </button>
                  )}
                  <span className={`text-[12px] font-black tabular-nums ${disabled ? 'text-tinte' : 'text-texto'}`}>
                    <Sigla>PP</Sigla> {unlimited ? '∞' : `${pp}/${maxPP}`}
                  </span>
                </div>
                <button onClick={() => onCastRequest?.(m)} disabled={disabled || castDisabled || !!veto} title={veto || i18next.t('sala:ListaMovimientos.lanzar')}
                  className="shrink-0 flex items-center justify-center text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed toque h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors">
                  {i18next.t('sala:ListaMovimientos.lanzar')}
                </button>
              </div>
            </div>
          )
        })}

        {/* Pasivas: no se lanzan ni gastan PP, solo muestran su detalle */}
        {pasivas.map(p => (
          <div key={`pasiva-${p.ability_id}`} className="flex items-center justify-between gap-2 bg-purple-900/30 border border-purple-700/40 rounded-lg px-2 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <button onClick={() => setAbilityInfo(p)} title={i18next.t('sala:ListaMovimientos.verDetalleDeLa')}
                className="toque text-white text-[13px] font-medium underline decoration-dotted decoration-gray-400 underline-offset-2 hover:text-tinte transition-colors">
                {p.ability_name}
              </button>
              <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0"
                style={{ backgroundColor: '#7C3AED' }}>{i18next.t('sala:ListaMovimientos.pasiva')}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
