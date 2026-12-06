// Stats y skills de la ficha del Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { STAT_FIELDS, fmtMod } from '../../lib/masterPokemonWizard'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'

export default function StatsYSkills({ featFx, setStat, skillFlagsEff, skillMod, skills, statModEff, statShown, toggleSkill }) {
  const { t } = useTranslation('wizard')
  return (
    <>
      {/* Stats */}
      <div>
        <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{i18next.t('modales:StatsYSkills.stats')}</label>
        <div className="grid grid-cols-3 gap-2">
          {STAT_FIELDS.map(([k, lbl]) => {
            const mod = statModEff(k)
            return (
              <div key={k} className="border border-separador rounded-xl px-2.5 py-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-texto">{lbl}</span>
                  <span className={`text-[12px] font-bold ${mod < 0 ? 'text-tinte' : 'text-ok'}`}>{fmtMod(mod)}</span>
                </div>
                <input type="number" min={0} value={statShown(k)}
                  onChange={e => {
                    if (e.target.value === '') { setStat(k, ''); return }
                    // Si el valor no cambió respecto al mostrado (topado), no toques la base
                    if (Number(e.target.value) === statShown(k)) return
                    setStat(k, String((Number(e.target.value) || 0) - (featFx.statAdd[k] || 0)))
                  }}
                  className="w-full mt-0.5 px-1 py-1 text-sm font-bold text-center border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              </div>
            )
          })}
        </div>
      </div>

      {/* Skills */}
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <label className="text-xs font-black uppercase tracking-widest text-texto-2">{t('dm.habilidades')}</label>
          <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:StatsYSkills.proficient')}</span>
          <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1.5 py-0.5">{i18next.t('modales:StatsYSkills.expert')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          {skills.map(s => {
            const eff = skillFlagsEff(s)
            return (
            <div key={s.id_skill} className="flex items-center gap-2 py-0.5 min-w-0">
              <button onClick={() => toggleSkill(s.id_skill, 'pref')} title={t('dm.proficiente')}
                className={`w-4 h-4 rounded-[3px] border-2 shrink-0 ${eff.pref && !eff.expert ? 'bg-ok border-ok' : eff.expert ? 'bg-ok border-ok opacity-50' : 'border-separador bg-superficie'}`} />
              <button onClick={() => toggleSkill(s.id_skill, 'expert')} title={t('dm.experto')}
                className={`w-4 h-4 rounded-[3px] border-2 shrink-0 ${eff.expert ? 'bg-blue-700 border-blue-700' : 'border-separador bg-superficie'}`} />
              <span className={`w-7 shrink-0 text-center text-[12px] font-bold ${skillMod(s) < 0 ? 'text-tinte' : 'text-texto'}`}>{fmtMod(skillMod(s))}</span>
              <span className="text-[12px] text-texto truncate min-w-0">{s.skill_name} <span className="text-texto-2">({s.related})</span></span>
            </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
