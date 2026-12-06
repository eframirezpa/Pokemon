import { Check } from 'lucide-react'
import i18next from 'i18next'
import { CASILLAS, casillasDe } from '../../lib/efectos'

/**
 * Casillas de acción del turno: acción, acción adicional, reacción y
 * movimiento. Marcada = ya gastada. Se vacían solas al empezar tu turno (la
 * reacción también: dura hasta entonces).
 *
 * Se marcan solas al lanzar un movimiento, atacar con un arma o lanzar una
 * pokébola; también se pueden tocar a mano. Si algo intenta gastar una ya
 * gastada, la app solo avisa: el DM puede conceder acciones de más.
 *
 *   clave      — el participante ('u<user_id>')
 *   editable   — si se pueden tocar (las propias)
 *   onCambiar  — (patch) => …
 *   compacto   — iniciales en vez de palabras (lista del DM)
 */
export default function CasillasAccion({ iniciativa, clave, editable = false, onCambiar = null, compacto = false, className = '' }) {
  if (iniciativa?.estado !== 'activa') return null
  if (!(iniciativa.participantes || []).some(p => p.clave === clave)) return null
  const c = casillasDe(iniciativa, clave)
  return (
    <div className={`flex items-center gap-1 ${className}`} role="group" aria-label={i18next.t('sala:CasillasAccion.casillasDeAccionDel')}>
      {CASILLAS.map(def => {
        const usada = c[def.clave]
        const contenido = (
          <>
            <span aria-hidden className={`grid place-items-center w-3.5 h-3.5 rounded-[4px] border ${usada ? 'bg-acento border-acento text-white' : 'border-white/40'}`}>
              {usada && <Check size={10} strokeWidth={3.5} />}
            </span>
            {/* En el celular siempre la forma corta: las cuatro tienen que caber bajo la barra de turno */}
            <span className={usada ? 'line-through opacity-60' : ''}>
              {compacto ? def.mini : <><span className="sm:hidden">{def.mini}</span><span className="hidden sm:inline">{def.corto}</span></>}
            </span>
          </>
        )
        const clases = `inline-flex items-center gap-1 h-6 px-1.5 rounded-full text-[12px] font-semibold text-white bg-black/35 border border-white/10`
        const titulo = `${def.largo}: ${usada ? i18next.t('sala:CasillasAccion.gastadaEsteTurno') : 'disponible'}`
        return editable && onCambiar ? (
          <button key={def.clave} type="button" title={titulo} aria-pressed={usada}
            onClick={e => { e.stopPropagation(); onCambiar({ [def.clave]: !usada }) }}
            className={`${clases} pointer-events-auto hover:bg-black/55 transition-colors`}>
            {contenido}
          </button>
        ) : (
          <span key={def.clave} title={titulo} className={clases}>{contenido}</span>
        )
      })}
    </div>
  )
}
