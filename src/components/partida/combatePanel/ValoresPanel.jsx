// Valores fijos (PROF, AC, SR…), velocidades y contadores del panel de combate.
// Salió de CombatePanel.jsx (2026-12-20) para que ningún archivo pase de ~500 líneas.
import i18next from 'i18next'
import { ChevronDown, ChevronUp } from 'lucide-react'
import Sigla from '../../ui/Sigla'
import { velocidadAMitad, mitadVelocidad } from '../../../lib/estados'

/* Sigla, bajar, valor y subir */
function Contador({ sigla, nombre, valor, onPaso }) {
  const boton = 'toque w-9 h-9 rounded-lg bg-elevada grid place-items-center text-white transition-colors'
  return (
    <div className="flex items-center justify-between gap-1.5">
      <span className="text-[12px] font-black text-texto-2 uppercase"><Sigla>{sigla}</Sigla></span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onPaso(-1)} aria-label={i18next.t('sala:ValoresPanel.bajar', { nombre })}
          className={`${boton} hover:bg-acento-hover`}><ChevronDown size={17} /></button>
        <span className="w-6 text-center font-black text-white tabular-nums">{valor}</span>
        <button type="button" onClick={() => onPaso(1)} aria-label={i18next.t('sala:ValoresPanel.subir', { nombre })}
          className={`${boton} hover:bg-ok`}><ChevronUp size={17} /></button>
      </div>
    </div>
  )
}

export default function ValoresPanel({ estados, step, v }) {
  const t = (k) => i18next.t(`sala:ValoresPanel.${k}`)
  // Las salvaciones de muerte solo se tiran a 0 HP. Si quedaron marcadas al
  // volver en sí, siguen a la vista para poder borrarlas.
  const muerte = !(Number(v.hp) > 0) || Number(v.dsts) > 0 || Number(v.dstf) > 0
  return (
    <div className="mt-3 border-t border-separador pt-2.5 space-y-2">
      {/* Valores fijos del ser vivo, los que no se editan desde aquí. El
          entrenador no tiene STAB: los que faltan no dejan hueco. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {[
          ['PROF', v.prof != null ? `+${v.prof}` : null],
          ['AC',   v.ac],
          // SR no es un bono sino el rango: el del Pokémon llega como
          // "1/2" o "13", y el del entrenador es el tope que puede llevar.
          ['SR',   v.sr],
          // Iniciativa: el modificador de DEX, igual que en el creador de
          // personajes. Puede ser negativo, así que lleva su propio signo.
          ['INIT', v.init != null ? (v.init >= 0 ? `+${v.init}` : `${v.init}`) : null],
          ['STAB', v.stab != null ? `+${v.stab}` : null],
        ].filter(([, val]) => val !== null && val !== undefined && val !== '').map(([label, val]) => (
          <div key={label} className="flex items-center gap-1">
            <span className="text-[12px] font-black text-texto-2 uppercase"><Sigla>{label}</Sigla></span>
            <span className="font-black text-white text-sm">{val}</span>
          </div>
        ))}
      </div>

      {/* Velocidades (el Pokémon puede traer varias) y, a la derecha, EXH */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 min-w-0">
          {/* Paralizado: se mueve a la mitad (solo se muestra así; la ficha no cambia) */}
          {(v.speeds || []).map(([nombre, valor]) => (
            <span key={nombre} className="inline-flex items-center gap-1.5 bg-superficie rounded-lg px-2 py-1 text-[12px] leading-tight"
              title={velocidadAMitad(estados) ? i18next.t('sala:CombatePanel.paralizadoALaMitad', { valor }) : undefined}>
              <span className="font-bold text-texto-2 capitalize">{nombre}</span>
              {velocidadAMitad(estados)
                ? <span className="font-black text-amber-300">⚡ {mitadVelocidad(valor)}</span>
                : <span className="font-black text-white">{valor}</span>}
            </span>
          ))}
        </div>
        <div className="shrink-0">
          <Contador sigla="EXH" nombre={t('agotamiento')} valor={v.exhaust} onPaso={d => step('exhaust', d)} />
        </div>
      </div>

      {muerte && (
        <div className="grid grid-cols-2 gap-x-4 rounded-xl bg-peligro/10 px-2 py-1">
          <Contador sigla="DSTS" nombre={t('muerteLogradas')} valor={v.dsts} onPaso={d => step('dsts', d)} />
          <Contador sigla="DSTF" nombre={t('muerteFalladas')} valor={v.dstf} onPaso={d => step('dstf', d)} />
        </div>
      )}
    </div>
  )
}
