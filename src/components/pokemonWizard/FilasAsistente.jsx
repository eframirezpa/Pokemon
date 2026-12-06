// Piezas pequeñas del asistente del Pokémon inicial: filas de movimiento, naturaleza y casillas.
// Salió de PokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState } from 'react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { TypeBadge as TypeBadgeBase } from '../partida/TypeBadge'
import { TYPE_COLORS, fmtSign, natureHasEffect } from '../../lib/pokemonWizard'

// Etiqueta de tipo compartida (texto oscuro sobre los tipos claros)
export const TypeBadge = ({ type }) => <TypeBadgeBase type={type} tamano="sm" />

export function MoveRow({ m, selected, disabled, onClick }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors text-left ${
        selected ? 'bg-ok/15 border-ok/40' : 'border-separador hover:border-separador bg-superficie'} ${
        disabled ? 'cursor-default' : ''}`}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-sm text-texto truncate">{m.move_name}</span>
        <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0"
          style={{ backgroundColor: TYPE_COLORS[m.move_type] || '#9CA3AF' }}>{m.move_type}</span>
      </div>
      <span className="text-[12px] text-texto-2 shrink-0 text-right">
        PP {m.move_pp} · {m.move_time} · {m.move_range}
      </span>
    </button>
  )
}

export function NatureBadges({ n }) {
  if (!natureHasEffect(n)) return <span className="text-[12px] text-texto-2">{i18next.t('wizard:pokemon.neutral')}</span>
  return (
    <>
      <span className="text-[12px] font-bold text-ok bg-ok/15 rounded px-1.5 py-0.5">
        {n.nature_effect_increase} {fmtSign(n.nature_effect_increase_value)}
      </span>
      <span className="text-[12px] font-bold text-tinte bg-tinte/15 rounded px-1.5 py-0.5">
        {n.nature_effect_decrease} {fmtSign(n.nature_effect_decrease_value)}
      </span>
    </>
  )
}

export function NatureSelect({ natures, value, onChange }) {
  const { t } = useTranslation('wizard')
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 border border-separador rounded-xl bg-superficie text-left focus:outline-none focus:ring-2 focus:ring-tinte/50">
        {value ? (
          <span className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="text-sm font-semibold text-texto">{txt(value, 'nature_name')}</span>
            <NatureBadges n={value} />
          </span>
        ) : (
          <span className="text-sm text-texto-2">{t('pokemon.eligeNaturalezaLista')}</span>
        )}
        <ChevronDown size={16} className={`text-texto-2 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto bg-superficie border border-separador rounded-xl shadow-lg">
          {natures.map(n => (
            <button key={n.nature_id} type="button" onClick={() => { onChange(n); setOpen(false) }}
              className="w-full flex items-center gap-1.5 flex-wrap px-3 py-2 hover:bg-tinte/10 text-left border-b border-separador last:border-0">
              <span className="text-sm font-semibold text-texto">{txt(n, 'nature_name')}</span>
              <NatureBadges n={n} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function IniRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-superficie border border-separador rounded-xl px-4 py-2.5">
      <span className="text-xs font-bold text-tinte uppercase tracking-wide">{label}</span>
      <span className="text-sm font-semibold text-texto text-right">{(value ?? '') === '' ? '—' : value}</span>
    </div>
  )
}

