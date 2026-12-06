// Atributos y habilidades de la ficha del entrenador.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { CasillaProficiencia } from '../ui/CasillaLectura'
import i18next from 'i18next'
import { bonoProfSkill } from '../../lib/skillBono'
import { STATS, fmtMod } from '../../lib/characterSheet'

export default function AtributosYHabilidades({ abilMod, data, featFx, skillFlags, specFx, stats }) {
  return (
    <>
      {/* Atributos — tres columnas de 2, con el mismo formato que habilidades */}
      {stats && (
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:AtributosYHabilidades.atributos')}</p>
            <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('ficha:AtributosYHabilidades.proficient')}</span>
          </div>
          <div className="grid grid-cols-3 gap-x-2 sm:gap-x-4 gap-y-3">
            {[STATS.slice(0, 2), STATS.slice(2, 4), STATS.slice(4)].map((col, ci) => (
              <div key={ci} className="space-y-1.5">
                {col.map(([label, key]) => {
                  const base  = stats[`personaje_${key}`] || 0
                  const bonus = (stats[`personaje_${key}_bonus`] || 0) + (featFx.statAdd[key] || 0) + (specFx.statAdd[key] || 0)
                  const final = base + bonus
                  const mod   = Math.floor((final - 10) / 2)
                  const prof  = stats[`personaje_stats_${key}_prof`] || featFx.savingProf.has(key)
                  return (
                    <div key={key} className="flex items-center gap-1.5 min-w-0">
                      <CasillaProficiencia pref={prof} />
                      <span className={`w-7 shrink-0 text-center text-[12px] font-bold border-b border-texto-2/50 leading-tight ${
                        mod < 0 ? 'text-tinte' : 'text-texto'}`}>
                        {fmtMod(mod)}
                      </span>
                      <span className="text-[12px] leading-tight truncate min-w-0">
                        <span className="font-semibold text-texto">{label}</span>
                        <span className="text-texto-2"> ({final})</span>
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Habilidades */}
      {(data.skills || []).length > 0 && (() => {
        const prof = data.personaje_prof || 0
        const abilityValue = (s) => {
          const key = (s.skill_related_ability || '').toLowerCase()
          if (!stats || stats[`personaje_${key}`] === undefined) return null
          const { pref, expert } = skillFlags(s)
          // modificador del ability + proficiencia (doble si es experto; la
          // mitad sin proficiencia con Generalist)
          return abilMod(key) + bonoProfSkill({ pref, expert, prof, mediaProf: !!data.media_proficiencia })
        }
        const half = Math.ceil(data.skills.length / 2)
        const cols = [data.skills.slice(0, half), data.skills.slice(half)]
        return (
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:AtributosYHabilidades.habilidades')}</p>
              <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('ficha:AtributosYHabilidades.proficient')}</span>
              <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1.5 py-0.5">{i18next.t('ficha:AtributosYHabilidades.expert')}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3">
              {cols.map((col, ci) => (
                <div key={ci}>
                  <div className="space-y-1.5">
                    {col.map((s, i) => {
                      const v = abilityValue(s)
                      const { pref, expert } = skillFlags(s)
                      return (
                        <div key={i} className="flex items-center gap-1.5 min-w-0">
                          <CasillaProficiencia pref={pref} expert={expert} />
                          <span className={`w-7 shrink-0 text-center text-[12px] font-bold border-b border-texto-2/50 leading-tight ${
                            v != null && v < 0 ? 'text-tinte' : 'text-texto'}`}>
                            {v == null ? '' : fmtMod(v)}
                          </span>
                          <span className="text-[12px] leading-tight truncate min-w-0">
                            <span className="font-semibold text-texto">{s.skill_name}</span>
                            <span className="text-texto-2"> ({s.skill_related_ability})</span>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}
    </>
  )
}
