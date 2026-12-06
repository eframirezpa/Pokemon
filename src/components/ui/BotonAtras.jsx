import { ChevronLeft } from 'lucide-react'
import i18next from 'i18next'

/**
 * "‹ Atrás" de los pasos encadenados (objetivo → fórmula → PP → daño): vuelve
 * al paso anterior sin perder el ataque. Sin onClick no se pinta.
 */
export default function BotonAtras({ onClick, className = '', disabled = false }) {
  if (!onClick) return null
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`inline-flex items-center gap-0.5 h-9 pl-1.5 pr-3 rounded-lg text-[13px] font-semibold text-texto
                  hover:bg-relleno hover:text-white disabled:opacity-40 transition-colors ${className}`}>
      <ChevronLeft size={16} /> {' '}{i18next.t('modales:BotonAtras.atras')}
    </button>
  )
}
