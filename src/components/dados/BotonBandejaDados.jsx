import { Dices } from 'lucide-react'
import i18next from 'i18next'
import { useDados } from './dadosContext'
import { ICONO_REDONDO_ACTIVO } from '../../lib/trainerCombatShared'

/** Botón redondo que abre la bandeja de dados. Sin tirador (fuera de una partida) no se pinta. */
export default function BotonBandejaDados({ className = '' }) {
  const dados = useDados()
  if (!dados) return null
  return (
    <button onClick={dados.abrirBandeja} data-etiqueta={i18next.t('sala:BotonBandejaDados.dados')} aria-label={i18next.t('sala:BotonBandejaDados.tirarDados')}
      className={`${ICONO_REDONDO_ACTIVO} w-10 h-10 ${className}`}>
      <Dices size={18} />
    </button>
  )
}
