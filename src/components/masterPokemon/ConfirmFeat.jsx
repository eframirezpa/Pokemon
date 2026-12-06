// Ventana para confirmar un feat de un Pokémon del DM, con sus elecciones.
// Salió de MasterPokemonFeats.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { X, Plus } from 'lucide-react'
import { apiFetch } from '../../api'
import { ResolvedBonusBadges } from '../featBonoBadges'
import { TERRENOS, analyzeAbility, analyzeElement, analyzeKnownMoves, analyzeSkill, analyzeStat, analyzeTerrain, analyzeTerrainSelect, bonusList, displayBonos, lower, statLabel } from '../../lib/masterPokemonFeats'

// Botones para elegir un atributo (igual que StatSingleSelect del lápiz)
function StatSingleSelect({ options, selected, onPick }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {options.map(k => {
        const sel = selected === k
        return (
          <button key={k} onClick={() => onPick(k)}
            className={`text-xs font-bold px-2 py-1.5 rounded-lg border transition-colors ${
              sel ? 'border-acento bg-tinte/10 text-tinte ring-1 ring-tinte/50' : 'border-separador text-texto hover:bg-relleno'}`}>
            {statLabel(k)}
          </button>
        )
      })}
    </div>
  )
}
// Lista de skills para elegir (igual que SkillPickMany del lápiz)
function SkillPickMany({ skills, proficientNames, kind, count, chosen, onToggle }) {
  const full = chosen.length >= count
  return (
    <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto">
      {skills.map(s => {
        const owned = proficientNames.has(lower(s.skill_name))
        const sel   = chosen.includes(s.skill_name)
        let cls
        if (sel) cls = (kind === 'expert' && owned) ? 'bg-blue-700 text-white border-blue-700' : 'bg-ok text-white border-ok'
        else if (owned) cls = 'bg-ok/10 border-ok/40 text-ok'
        else cls = 'border-separador text-texto hover:bg-relleno'
        return (
          <button key={s.skill_id} onClick={() => onToggle(s.skill_name)} disabled={!sel && full}
            className={`text-left text-xs px-2 py-1.5 rounded-lg border transition-colors disabled:opacity-40 ${cls}`}>
            <span className="font-semibold">{s.skill_name}</span>
            <span className={sel ? 'text-white/70' : 'text-texto-2'}> ({s.skill_related_ability})</span>
          </button>
        )
      })}
    </div>
  )
}

/* Modal de confirmación: elecciones (stat 'x or y', skill 'any') con los controles del lápiz */
export function ConfirmFeat({ feat, skillsList, proficientNames, level, movePool = [], learnedMoves = [],
                      hiddenAbilities = [], elementosExcluidos = [], onCancel, onConfirm }) {
  const { t } = useTranslation(['wizard', 'comun'])
  // Regla 3: solo se ofrecen los del learnset que aún no sabe
  const conocidos = new Set((learnedMoves || []).map(m => m.move_id))
  const movesElegibles = (movePool || []).filter(m => !conocidos.has(m.move_id))
  const bonos = bonusList(feat)
  // Los tipos solo se piden si el rasgo trae un bono de elemento
  const hayElemento = bonos.some(analyzeElement)
  const [tiposPk, setTiposPk] = useState([])
  useEffect(() => {
    let vivo = true
    ;(hayElemento
      ? apiFetch('/types').then(r => r.json()).then(d => (Array.isArray(d) ? d : []).map(t => t.pokemon_types_name).filter(Boolean))
      : Promise.resolve([])
    ).then(l => { if (vivo) setTiposPk(l) }).catch(() => { if (vivo) setTiposPk([]) })
    return () => { vivo = false }
  }, [hayElemento])
  // Estado de elección por índice: string (stat) o array de nombres (skill)
  const [choices, setChoices] = useState(() => {
    const init = {}
    bonos.forEach((b, i) => {
      const st = analyzeStat(b); const sk = analyzeSkill(b)
      if (st?.mode === 'choose') init[i] = st.options[0] || ''
      else if (sk?.mode === 'choose') init[i] = []
      else if (analyzeTerrain(b)) init[i] = TERRENOS[0]
      else if (analyzeTerrainSelect(b)) init[i] = ''
      else if (analyzeElement(b)) init[i] = ''
      else if (analyzeKnownMoves(b)) init[i] = ''
      // Con una sola pasiva oculta no hay nada que elegir: se toma esa
      else if (analyzeAbility(b)) init[i] = hiddenAbilities.length === 1 ? String(hiddenAbilities[0].ability_id) : ''
    })
    return init
  })

  const eligible = (b) => analyzeStat(b)?.mode === 'choose' || analyzeSkill(b)?.mode === 'choose'
    || analyzeTerrain(b) || analyzeTerrainSelect(b) || analyzeElement(b) || analyzeKnownMoves(b) || analyzeAbility(b)
  const needsChoice = bonos.some(eligible)
  const complete = bonos.every((b, i) => {
    const st = analyzeStat(b); const sk = analyzeSkill(b)
    if (st?.mode === 'choose') return !!choices[i]
    if (sk?.mode === 'choose') return (choices[i] || []).length === 1
    if (analyzeTerrain(b)) return !!choices[i]
    if (analyzeTerrainSelect(b)) return !!choices[i]
    if (analyzeElement(b)) return !!choices[i]
    // Sin movimientos elegibles no se bloquea: el feat sigue subiendo el tope
    if (analyzeKnownMoves(b)) return movesElegibles.length === 0 || !!choices[i]
    if (analyzeAbility(b)) return hiddenAbilities.length === 0 || !!choices[i]
    return true
  })

  const resolve = () => {
    const out = []
    bonos.forEach((b, i) => {
      const st = analyzeStat(b); const sk = analyzeSkill(b)
      if (st) {
        out.push({ type: 'stat', llave: st.mode === 'fixed' ? st.llave : choices[i], value: String(st.value) })
      } else if (sk) {
        const llave = sk.mode === 'fixed' ? sk.llave : (choices[i] || [])[0]
        out.push({ type: 'skill', llave, value: sk.kind })
      } else if (analyzeElement(b)) {
        // La llave es fija y el valor es el tipo elegido; el backend lo
        // revalida contra pokemon_types antes de guardarlo.
        out.push({ type: b.type, llave: 'Tipo', value: choices[i] })
      } else if (analyzeTerrainSelect(b)) {
        // No se copia el bono del catálogo: la fila guardada ES la elección.
        // La llave lleva el terreno y el valor el uso disponible, que arranca
        // en 1 y se repone en el descanso largo.
        out.push({ type: 'Terrain', llave: choices[i], value: '1' })
      } else {
        out.push({ type: b.type, llave: b.llave, value: b.valor })
        // Las elecciones que no caben en el propio bono viajan en una fila
        // aparte: así el bono original se guarda tal cual lo define el catálogo
        // y la decisión del jugador queda identificada por su propio tipo.
        if (analyzeTerrain(b) && choices[i]) {
          out.push({ type: 'terrain', llave: 'chosen', value: choices[i] })
        }
        if (analyzeKnownMoves(b) && choices[i]) {
          out.push({ type: 'learned_move', llave: 'move_id', value: String(choices[i]) })
        }
        if (analyzeAbility(b) && choices[i]) {
          out.push({ type: 'hidden_ability', llave: 'ability_id', value: String(choices[i]) })
        }
      }
    })
    onConfirm(out)
  }

  // Bonos para el badge (con elecciones aplicadas)
  const badgeBonos = displayBonos(bonos.map((b, i) => {
    const st = analyzeStat(b); const sk = analyzeSkill(b)
    if (st) return { type: 'stat', llave: st.mode === 'fixed' ? st.llave : (choices[i] || '?'), value: String(st.value) }
    if (sk) return { type: 'skill', llave: sk.mode === 'fixed' ? sk.llave : ((choices[i] || [])[0] || '?'), value: sk.kind }
    return { type: b.type, llave: b.llave, value: b.valor }
  }), level)

  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto truncate">{feat.feat_name}</h3>
          <button onClick={onCancel} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>
        <div className="px-5 py-4 space-y-3 overflow-y-auto">
          {bonos.map((b, i) => {
            const st = analyzeStat(b); const sk = analyzeSkill(b)
            if (st?.mode === 'choose') return (
              <div key={i}>
                <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.eligeAtributo', { n: st.value })}</label>
                <StatSingleSelect options={st.options} selected={choices[i]} onPick={(k) => setChoices(c => ({ ...c, [i]: k }))} />
              </div>
            )
            if (sk?.mode === 'choose') {
              const opts = skillsList.filter(s => !sk.excluded.has(lower(s.skill_name)))
              return (
                <div key={i}>
                  <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.eligeHabilidad', { tipo: sk.kind })}</label>
                  <SkillPickMany skills={opts} proficientNames={proficientNames} kind={sk.kind} count={1}
                    chosen={choices[i] || []}
                    onToggle={(name) => setChoices(c => {
                      const cur = c[i] || []
                      return { ...c, [i]: cur.includes(name) ? cur.filter(x => x !== name) : (cur.length < 1 ? [...cur, name] : cur) }
                    })} />
                </div>
              )
            }
            // Tipo de Pokémon del bono de elemento. Cada toma es un tipo
            // distinto (Elemental Adept es repetible y las tomas se acumulan,
            // no se pisan), así que ninguno de los ya elegidos -en tomas
            // previas o en otra que se esté agregando ahora mismo- se ofrece.
            if (analyzeElement(b)) {
              const excluidos = new Set(elementosExcluidos.map(lower))
              const opcionesTipo = tiposPk.filter(t => !excluidos.has(lower(t)))
              return (
                <div key={i}>
                  <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.eligeTipo')}</label>
                  <select value={choices[i] || ''}
                    onChange={e => setChoices(c => ({ ...c, [i]: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie
                               focus:outline-none focus:ring-2 focus:ring-tinte/50">
                    <option value="">{t('dm.elegirOpcion')}</option>
                    {opcionesTipo.map(tp => <option key={tp} value={tp}>{tp}</option>)}
                  </select>
                  {elementosExcluidos.length > 0 && (
                    <p className="text-[12px] text-texto-2 mt-1">{t('dm.feats.yaTienes', { lista: elementosExcluidos.join(', ') })}</p>
                  )}
                </div>
              )
            }

            // Terreno del rasgo del entrenador: una sola opción de la lista
            // que trae el catálogo en el valor del bono.
            const tsel = analyzeTerrainSelect(b)
            if (tsel) return (
              <div key={i}>
                <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.eligeTerreno')}</label>
                <select value={choices[i] || ''}
                  onChange={e => setChoices(c => ({ ...c, [i]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie
                             focus:outline-none focus:ring-2 focus:ring-tinte/50">
                  <option value="">{t('dm.elegirOpcion')}</option>
                  {tsel.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            )

            // Regla 6 — el terreno donde vale el bono
            if (analyzeTerrain(b)) return (
              <div key={i}>
                <label className="block text-xs font-bold text-texto-2 mb-1.5">
                  {t('dm.feats.eligeTerrenoAtaque', { n: analyzeTerrain(b).value })}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {TERRENOS.map(tr => (
                    <button key={tr} onClick={() => setChoices(c => ({ ...c, [i]: tr }))}
                      className={`text-xs font-bold px-2 py-1.5 rounded-lg border transition-colors ${
                        choices[i] === tr ? 'border-acento bg-tinte/10 text-tinte ring-1 ring-tinte/50'
                                         : 'border-separador text-texto hover:bg-relleno'}`}>
                      {tr}
                    </button>
                  ))}
                </div>
              </div>
            )

            // Regla 3 — el movimiento que aprende, de su propio learnset
            if (analyzeKnownMoves(b)) return (
              <div key={i}>
                <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.eligeMovimiento')}</label>
                {movesElegibles.length === 0 ? (
                  <p className="text-xs text-texto-2 italic">
                    {t('dm.feats.sinMovimientos')}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto">
                    {movesElegibles.map(m => (
                      <button key={m.move_id} onClick={() => setChoices(c => ({ ...c, [i]: m.move_id }))}
                        className={`text-left text-xs px-2 py-1.5 rounded-lg border transition-colors ${
                          choices[i] === m.move_id ? 'border-acento bg-tinte/10 text-tinte ring-1 ring-tinte/50'
                                                   : 'border-separador text-texto hover:bg-relleno'}`}>
                        <span className="font-semibold">{m.move_name}</span>
                        <span className="text-texto-2"> ({m.move_type})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )

            // Regla 5 — la pasiva oculta. Con una sola ya viene elegida.
            if (analyzeAbility(b)) return (
              <div key={i}>
                <label className="block text-xs font-bold text-texto-2 mb-1.5">{t('dm.feats.pasivaOculta')}</label>
                {hiddenAbilities.length === 0 ? (
                  <p className="text-xs text-texto-2 italic">{t('dm.feats.sinPasivaOculta')}</p>
                ) : hiddenAbilities.length === 1 ? (
                  <p className="text-sm text-texto">
                    <Trans t={t} i18nKey="dm.feats.reemplaza" values={{ pasiva: hiddenAbilities[0].ability_name }} components={{ 1: <span className="font-bold" /> }} />
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[12px] text-texto-2">{t('dm.feats.varias')}</p>
                    {hiddenAbilities.map(a => (
                      <button key={a.ability_id} onClick={() => setChoices(c => ({ ...c, [i]: String(a.ability_id) }))}
                        className={`w-full text-left text-xs px-2 py-1.5 rounded-lg border transition-colors ${
                          choices[i] === String(a.ability_id) ? 'border-acento bg-tinte/10 text-tinte ring-1 ring-tinte/50'
                                                              : 'border-separador text-texto hover:bg-relleno'}`}>
                        <span className="font-semibold">{a.ability_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )

            return null
          })}
          {!needsChoice && <p className="text-sm text-texto-2">{t('dm.feats.confirmar')}</p>}
          <div className="flex flex-wrap gap-1"><ResolvedBonusBadges bonos={badgeBonos} /></div>
        </div>
        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
          <button onClick={onCancel} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{t('comun:acciones.cancelar')}</button>
          <button onClick={resolve} disabled={!complete}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
            <Plus size={15} /> {t('comun:acciones.agregar')}
          </button>
        </div>
      </div>
    </div>
  )
}
