// Piezas de la figura propia en el campo: nivel de agotamiento y ficha de vida.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import BarraHP from '../ui/BarraHP'
import i18next from 'i18next'

// Exhaust en la mesa: "-N" amarillo a la derecha del icono, solo si hay. Por
// ahora es un recordatorio: la penalización a skills, ataques y salvaciones
// no se calcula sola.
export function ExhaustMarca({ nivel }) {
  if (!nivel) return null
  return (
    <span title={i18next.t('sala:MarcasFigura.exhaustNivelPenalizaSkills', { nivel })}
      className="absolute left-full top-1/2 -translate-y-1/2 ml-0.5 pointer-events-none text-sm font-black tabular-nums text-yellow-300
                 [text-shadow:1px_1px_0_#422006,-1px_-1px_0_#422006,1px_-1px_0_#422006,-1px_1px_0_#422006]">
      -{nivel}
    </span>
  )
}

/* Ficha de cristal bajo un avatar del campo: nombre, vida en cifras y barra HP.
   Sin datos de vida (party aún cargando) no se pinta. */
export function FichaCampo({ nombre, cur, max }) {
  if (cur == null || !max) return null
  return (
    <div className="cristal rounded-xl px-2.5 pt-1 pb-1.5 w-[118px] text-[12px] font-semibold leading-tight pointer-events-none">
      <span className="flex justify-between gap-1 mb-1">
        <span className="truncate text-white">{nombre || '—'}</span>
        <em className="not-italic font-medium text-texto-2 tabular-nums shrink-0">{cur}/{max}</em>
      </span>
      <BarraHP valor={cur} max={max} delgada />
    </div>
  )
}
