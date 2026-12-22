import { Heart } from 'lucide-react'
import i18next from 'i18next'

/** La lista de a quién puede atacar el DM (hooks/useObjetivosDm.js): entrenadores y, debajo, su Pokémon invocado. */
// `veto(o)` → por qué no se le puede atacar a ese (fuera de alcance, un muro en medio, fuera del área): queda apagado con el motivo
export default function ListaObjetivosDm({ objetivos, listo, deshabilitado = false, onElegir, veto = null }) {
  if (!listo) return <p className="text-[13px] text-texto-2">{i18next.t('sala:ListaObjetivosDm.cargandoLaParty')}</p>
  return (
    <ul className="rounded-xl bg-superficie divide-y divide-separador overflow-hidden">
      {objetivos.length === 0 && <li className="px-3 py-3 text-[13px] text-texto-2">{i18next.t('sala:ListaObjetivosDm.noHayEntrenadoresConectados')}</li>}
      {objetivos.map(o => (
        <li key={o.clave}>
          <button type="button" disabled={deshabilitado || !!veto?.(o)} onClick={() => onElegir(o)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-relleno disabled:opacity-50 ${o.tipo === 'pokemon' ? 'pl-8' : ''}`}>
            {o.sprite
              ? <img src={o.sprite} alt="" className={`w-9 h-9 shrink-0 ${o.tipo === 'trainer' ? 'rounded-full object-cover bg-relleno' : 'object-contain'}`} onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
              : <span className="w-9 h-9 rounded-full bg-relleno shrink-0" />}
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold truncate">{o.nombre}</span>
              <span className="block text-[12px] text-texto-2">{o.tipo === 'pokemon' ? i18next.t('sala:ListaObjetivosDm.pokemonDe', { dueno: o.dueno }) : i18next.t('sala:ListaObjetivosDm.entrenador')}</span>
              {veto?.(o) && <span className="block text-[12px] font-semibold text-[#FF9F0A]">{veto(o)}</span>}
            </span>
            <span className="flex items-center gap-1 text-[12px] text-texto-2 tabular-nums shrink-0">
              <Heart size={12} className="text-peligro" /> {o.hp}/{o.hpMax}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
