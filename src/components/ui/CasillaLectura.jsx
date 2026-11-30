import { Check } from 'lucide-react'

// Casillas de solo lectura (no se tocan): dicen si algo está marcado.

/** Marcada o no, en el morado de la app (verificaciones de los asistentes). */
export function CasillaMarcada({ checked }) {
  return (
    <span className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${
      checked ? 'bg-acento border-acento' : 'border-tinte/60 bg-superficie'}`}>
      {checked && <Check size={10} className="text-white" strokeWidth={3} />}
    </span>
  )
}

/** Proficiencia: vacía si no tiene, verde si es proficiente, azul si es experto. */
export function CasillaProficiencia({ pref, expert }) {
  const fill = expert ? 'bg-blue-700 border-blue-700'
    : pref ? 'bg-ok border-ok'
    : 'border-texto-2/50 bg-superficie'
  return (
    <span className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${fill}`}>
      {(pref || expert) && <Check size={10} className="text-white" strokeWidth={3} />}
    </span>
  )
}
