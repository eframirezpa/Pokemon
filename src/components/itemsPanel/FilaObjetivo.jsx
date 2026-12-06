import i18next from 'i18next'
// Una fila elegible al usar un item: entrenador o Pokémon, con su barra de vida.
// Salió de ItemsPanel.jsx (2026-12-03) para compartirla con la curación de la ruta.
const hpPct = (cur, max) => Math.max(0, Math.min(100, Math.round(((cur ?? max ?? 0) / (max || 1)) * 100)))
const hpColor = pct => (pct > 50 ? '#22c55e' : pct > 20 ? '#eab308' : '#ef4444')

/* Una fila elegible: entrenador o Pokémon, con su barra de vida (sin números:
   los trainers no ven los HP de los demás). */
export default function FilaObjetivo({ nombre, sub, cur, max, deshabilitado, motivo, elegido, onClick, extra = null }) {
  const pct = hpPct(cur, max)
  return (
    <button onClick={onClick} disabled={deshabilitado} title={deshabilitado ? motivo : undefined}
      className={`w-full text-left flex items-center gap-2 px-3 py-1.5 border-t border-separador transition-colors
        ${elegido ? 'bg-ok/15' : deshabilitado ? 'opacity-40 cursor-not-allowed' : 'hover:bg-relleno'}`}>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-texto truncate">{nombre}{sub && <span className="text-texto-2 font-normal"> {sub}</span>}</p>
        <div className="h-[5px] bg-relleno-2 rounded-full overflow-hidden mt-1">
          <div className="h-full" style={{ width: `${pct}%`, backgroundColor: hpColor(pct) }} />
        </div>
      </div>
      {extra}
      {Number(cur) <= 0 && cur != null && <span className="text-[10px] font-black uppercase text-tinte shrink-0">{i18next.t('ficha:FilaObjetivo.debilitado')}</span>}
    </button>
  )
}

