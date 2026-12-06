import { useState } from 'react'
import i18next from 'i18next'
import { apiFetch } from '../../api'

// Hobbyist nv 15 (Multitalented): la skill que la ruta del entrenador le da a
// este Pokémon. Arranca en la general que se eligió al subir de nivel, y se
// puede cambiar por otra solo para él ("You may choose a different skill per
// Pokémon"). Volver a la general borra la propia.
//
// rutaSkills: d.path_skills del detalle → [{ skill, nivel, propia }]
// skills:     d.skills (con por_ruta y pokemon_skill_pref ya resueltos)
export default function SkillDeRuta({ personajeId, idpp, rutaSkills = [], skills = [], editable = true, onCambio }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!rutaSkills.length) return null

  // Las que el Pokémon ya domina por sí mismo no sirven: el rasgo se perdería
  const opciones = skills
    .filter(s => !(s.pokemon_skill_pref && !s.por_ruta))
    .map(s => s.skill_name)

  const cambiar = async (nivel, skill) => {
    setBusy(true); setError('')
    try {
      const r = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/path-skill`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skill: skill || null, nivel }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || i18next.t('ficha:SkillDeRuta.noSePudoCambiar'))
      onCambio?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="mt-2 space-y-1">
      {rutaSkills.map(r => (
        <div key={r.nivel} className="flex items-center gap-2 flex-wrap text-[12px]">
          <span className="font-bold text-violet-200 bg-violet-500/15 border border-violet-500/40 rounded px-1.5 py-0.5"
            title={i18next.t('ficha:SkillDeRuta.hobbyistNv15Cada')}>
            {i18next.t('ficha:SkillDeRuta.multitalented')}
          </span>
          {editable ? (
            <select value={r.skill} disabled={busy}
              onChange={e => cambiar(r.nivel, e.target.value === '__general' ? null : e.target.value)}
              className="bg-superficie border border-separador rounded-lg px-2 py-1 text-texto focus:outline-none focus:ring-2 focus:ring-violet-400/60">
              {r.propia && <option value="__general">{i18next.t('ficha:SkillDeRuta.generalDelEntrenador')}</option>}
              {[...new Set([r.skill, ...opciones])].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          ) : (
            <span className="font-semibold text-texto">{r.skill}</span>
          )}
          <span className="text-texto-2">{r.propia ? i18next.t('ficha:SkillDeRuta.propiaDeEstePokemon') : i18next.t('ficha:SkillDeRuta.laGeneralDelEntrenador')}</span>
        </div>
      ))}
      {error && <p className="text-[12px] text-peligro">{error}</p>}
    </div>
  )
}
