// Movimientos de la ficha del Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { Search, Plus, Trash2 } from 'lucide-react'
import { MAX_MOVES } from '../../lib/masterPokemonWizard'

export default function MovimientosDm({ moves, removeMove, setMovePicker, struggle }) {
  return (
    <>
      {/* Movimientos */}
      <div>
        <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">Movimientos</label>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-separador bg-relleno">
            <span className="text-sm font-semibold text-texto">{struggle?.move_name || 'Struggle'}</span>
            <span className="text-[12px] font-bold text-texto-2">fijo</span>
          </div>
          {moves.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <button onClick={() => setMovePicker({ index: i })}
                className="flex-1 flex items-center justify-between gap-2 px-3 py-2 text-sm border border-separador rounded-xl bg-superficie hover:border-tinte/40 transition-colors text-left">
                <span className="font-semibold text-texto truncate">{m.move_name}</span>
                <Search size={15} className="text-texto-2 shrink-0" />
              </button>
              <button onClick={() => removeMove(i)} title="Quitar" className="p-2 text-texto-2 hover:text-tinte"><Trash2 size={15} /></button>
            </div>
          ))}
          {moves.length < MAX_MOVES && (
            <button onClick={() => setMovePicker({ add: true })}
              className="w-full flex items-center justify-center gap-2 py-2 border-2 border-dashed border-separador text-texto-2 hover:border-tinte/60 hover:text-tinte text-sm font-semibold rounded-xl transition-colors">
              <Plus size={15} /> Agregar movimiento
            </button>
          )}
        </div>
      </div>
    </>
  )
}
