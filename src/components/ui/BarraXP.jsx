import { useTranslation } from 'react-i18next'
import { progresoXp } from '../../lib/experiencia'
import { useUmbralesXp } from '../../hooks/useUmbralesXp'

/**
 * Barra de experiencia del Pokémon dentro de su nivel, bajo la de HP. Se
 * llena en azul y dice cuánto falta para el siguiente nivel.
 *
 *   <BarraXP exp={1340} nivel={3} />
 */
export default function BarraXP({ exp, nivel, className = '' }) {
  const umbrales = useUmbralesXp()
  const { t, i18n } = useTranslation('comun')
  const p = progresoXp(exp, nivel, umbrales)
  if (!p) return null
  const n = (v) => v.toLocaleString(i18n.language)
  const texto = p.hasta == null
    ? t('ui.xpMaxima', { actual: n(p.actual) })
    : t('ui.xpFalta', { actual: n(p.actual), hasta: n(p.hasta), falta: n(p.falta), nivel: (Number(nivel) || 1) + 1 })
  return (
    <div className={`flex items-center gap-1.5 ${className}`} title={texto}>
      <small className="text-[10px] font-extrabold tracking-[.04em] text-[#0A64C8] [.modo-oscuro_&]:text-[#64B5FF]">EXP</small>
      <div className="flex-1 h-[5px] rounded-full bg-pista overflow-hidden"
        role="meter" aria-label={texto} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.pct)}>
        <div className="h-full rounded-full bg-[#2F8CFF] transition-[width] duration-700" style={{ width: `${p.pct}%` }} />
      </div>
      <span className="text-[11px] font-medium text-texto-2 tabular-nums shrink-0">
        {p.hasta == null ? t('ui.xpMax') : t('ui.xpFaltaCorto', { falta: n(p.falta) })}
      </span>
    </div>
  )
}
