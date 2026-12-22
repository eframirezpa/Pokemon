import { Crosshair } from 'lucide-react'
import i18next from 'i18next'
import { OTRO_OBJETIVO } from '../lib/objetivos'
import { hayTablero } from '../lib/alcance'
import { useTocarFicha } from '../hooks/useTocarFicha'

// A quién se ataca. Los objetivos salen del campo (PartidaRoom.getObjetivos):
// Pokémon del máster fuera de la pokébola y NPC. "Otro objetivo" cubre lo que
// no está en el campo (otro entrenador, uno mismo, algo narrativo).
//
// Objetivo: { clave, tipo: 'pokemon'|'npc'|'otro', nombre, nombreChat, sprite,
//             hidden, type1, type2 }


// `veto(o)` → texto si a ese no se le puede atacar (queda apagado, con el motivo debajo)
export default function ObjetivoSelector({ objetivos = [], valor = null, onChange, oscuro = true, veto = null }) {
  const opciones = [...objetivos, OTRO_OBJETIVO]
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <span className={`flex items-center gap-1 text-[12px] font-black uppercase tracking-widest ${oscuro ? 'text-texto-2' : 'text-texto-2'}`}>
        <Crosshair size={11} /> {' '}{i18next.t('modales:ObjetivoSelector.objetivo')}
      </span>
      {opciones.map(o => {
        const activa = valor?.clave === o.clave
        const motivo = o.tipo !== 'otro' ? veto?.(o) || null : null
        return (
          <button key={o.clave} type="button" onClick={() => onChange(o)} disabled={!!motivo} title={motivo || undefined}
            className={`flex items-center gap-1 rounded-lg pl-1.5 pr-2.5 min-h-9 py-1 text-left text-[13px] font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
              activa ? 'bg-red-500/20 ring-1 ring-tinte/50 text-peligro' : 'bg-superficie text-texto hover:bg-relleno-2'}`}>
            {o.sprite ? (
              <img src={o.sprite} alt=""
                className={`w-5 h-5 ${o.tipo === 'npc' ? 'object-cover rounded-full bg-superficie' : 'object-contain'}`}
                onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
            ) : o.tipo !== 'otro' ? (
              <span className="w-5 h-5 rounded-full bg-relleno-2 text-texto text-[12px] font-black flex items-center justify-center">?</span>
            ) : <span className="w-1" />}
            <span>{o.nombre}{motivo && <span className="block text-[11px] font-semibold text-peligro leading-tight">{motivo}</span>}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Ventana previa al lanzar un movimiento: solo pide el objetivo */
export function ObjetivoModal({ titulo, objetivos = [], onElegir, onClose, veto = null }) {
  // Tocar la ficha del objetivo en el mapa también lo elige
  useTocarFicha((ficha) => {
    if (ficha.tipo !== 'campo') return false
    const o = objetivos.find(x => (x.tipo === 'pokemon' || x.tipo === 'npc') && String(x.uid) === String(ficha.ref))
    if (!o) return false
    if (!veto?.(o)) onElegir(o)
    return true
  })
  return (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div data-hoja className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden">
        <div className="px-4 py-3 border-b border-separador">
          <h4 className="font-bold text-white text-sm flex items-center gap-2">
            <Crosshair size={15} className="text-tinte" /> {' '}{i18next.t('modales:ObjetivoSelector.aQuienAtacas')}
          </h4>
          {titulo && <p className="text-[12px] text-texto-2 mt-0.5 truncate">{titulo}</p>}
        </div>
        <div className="px-4 py-4">
          <ObjetivoSelector objetivos={objetivos} onChange={onElegir} veto={veto} />
          {hayTablero() && <p className="mt-2 text-center text-[12px] text-texto-2">{i18next.t('modales:ObjetivoSelector.oTocaSuFicha')}</p>}
        </div>
      </div>
    </div>
  )
}
