// Pestañas Skills, Stats y Saves del panel de combate.
// Salió de CombatePanel.jsx (2026-12-20) para que ningún archivo pase de ~500 líneas.
import i18next from 'i18next'

export default function TablasFicha({ skills, tabPanel, v }) {
  return (
    <>
      {/* Habilidades: nombre, atributo asociado y modificador ya calculado */}
      {tabPanel === 'skills' && skills.length > 0 && (
        <div className="grid grid-cols-2 gap-1">
          {skills.map(s => (
            <div key={s.name} className="flex items-center justify-between gap-1.5 bg-superficie rounded-lg px-2 py-1.5 min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-white text-xs font-medium truncate">{s.name}</span>
                <span className="text-[12px] text-texto-2 shrink-0">({s.ability})</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {s.expert
                  ? <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1 py-0.5">Ex</span>
                  : s.pref
                    ? <span className="text-[12px] font-bold text-white bg-ok rounded px-1 py-0.5">Pr</span>
                    : null}
                <span className={`text-xs font-black tabular-nums w-7 text-right ${s.mod < 0 ? 'text-tinte' : 'text-white'}`}>
                  {s.mod >= 0 ? `+${s.mod}` : s.mod}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stats: valor final con sus bonos ya aplicados, y el modificador */}
      {tabPanel === 'stats' && (v.stats || []).length > 0 && (
        <div className="grid grid-cols-3 gap-1">
          {/* Sin marcar la proficiencia: aquí solo van la característica y su
              modificador. Quien la tenga se ve en Saves, que además aplica el bono. */}
          {v.stats.map(st => (
            <div key={st.key}
              className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 min-w-0 border bg-superficie border-transparent">
              <span className="text-[12px] font-black uppercase shrink-0 text-texto-2">{st.key}</span>
              <div className="flex items-baseline gap-1 shrink-0">
                <span className="text-white text-xs font-bold tabular-nums">{st.valor}</span>
                <span className={`text-[12px] font-black tabular-nums ${st.mod < 0 ? 'text-tinte' : 'text-texto'}`}>
                  ({st.mod >= 0 ? `+${st.mod}` : st.mod})
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tiradas de salvación: el modificador de la característica más el
          bono de proficiencia, y solo en las que se es proficiente. Es un
          bono APARTE: no toca el modificador con el que se calculan las
          habilidades, que sigue siendo el de la característica a secas. */}
      {tabPanel === 'saves' && (v.stats || []).length > 0 && (
        <div className="grid grid-cols-3 gap-1">
          {v.stats.map(st => {
            const salv = st.mod + (st.prof ? (Number(v.prof) || 0) : 0)
            return (
              <div key={st.key}
                title={st.prof ? i18next.t('sala:CombatePanel.proficienteDeYDe', { v: st.mod >= 0 ? `+${st.mod}` : st.mod, key: st.key, v2: Number(v.prof) || 0 }) : undefined}
                className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 min-w-0 border ${
                  st.prof ? 'bg-green-900/40 border-ok' : 'bg-superficie border-transparent'}`}>
                <span className={`text-[12px] font-black uppercase shrink-0 ${st.prof ? 'text-green-300' : 'text-texto-2'}`}>{st.key}</span>
                <span className={`text-xs font-black tabular-nums shrink-0 ${salv < 0 ? 'text-tinte' : 'text-white'}`}>
                  {salv >= 0 ? `+${salv}` : salv}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
