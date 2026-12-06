// Ventanas de confirmación al editar el personaje: agregar o quitar feats, especialidad, texto y armas.
// Salió de EditarPersonajeModal.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { X, Plus, Minus, Search, AlertTriangle, Trash2 } from 'lucide-react'
import { apiFetch } from '../../api'
import { ResolvedBonusBadges } from '../featBonoBadges'
import { SkillPickMany } from '../SkilledModal'
import { specPreviewBonos } from '../../lib/specBonus'
import PokeballSpinner from '../PokeballSpinner'
import { analyzeArmorProfBonus, analyzeSkillBonus, analyzeStatBonus, analyzeTerrainBonus, analyzeTextBonus, bonusResolved, lower, statLabel } from '../../lib/editarPersonaje'

/* Badge de un feat_bonus (mismo criterio que el wizard de creación) */
function BonusBadge({ b }) {
  const type = lower(b.type)
  if (type === 'healing') {
    return <span className="text-[12px] font-bold text-ok bg-ok/10 border border-green-200 rounded px-1 shrink-0">{(b.llave || '').toUpperCase()} +{b.valor}</span>
  }
  if (type === 'stat') {
    const st = analyzeStatBonus(b)
    let text
    if (st?.mode === 'fixed') text = `${statLabel(st.llave)} +${st.value}`
    else if (st?.mode === 'single' && lower(b.llave) === 'any') text = `any stat +${st.value}`
    else if (st?.mode === 'single') text = `${st.options.map(statLabel).join(' o ')} +${st.value}`
    else if (st?.mode === 'distribute') text = `any stat ${st.raw}`
    else text = `stat: ${b.llave}`
    return <span className="text-[12px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1 shrink-0">{text}</span>
  }
  const sk = analyzeSkillBonus(b)
  if (sk) {
    const isExpert = sk.kind === 'expert'
    const text = sk.mode === 'choose'
      ? `${isExpert ? 'expert' : 'prof'} a elección`
      : `${isExpert ? 'expert' : 'prof'} en: ${b.llave}`
    const cls = isExpert ? 'text-blue-800 bg-blue-100 border-blue-300' : 'text-green-800 bg-ok/15 border-ok/40'
    return <span className={`text-[12px] font-bold rounded px-1 shrink-0 border ${cls}`}>{text}</span>
  }
  const ap = analyzeArmorProfBonus(b)
  if (ap) {
    const text = ap.mode === 'or' ? `armadura: ${ap.options.join(' o ')}`
      : ap.mode === 'and' ? `armadura: ${ap.items.join(', ')}`
      : `armadura: ${ap.items[0]}`
    return <span className="text-[12px] font-bold text-slate-700 bg-slate-100 border border-slate-300 rounded px-1 shrink-0">{text}</span>
  }
  if (analyzeTextBonus(b)) {
    return <span className="text-[12px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1 shrink-0">{b.llave} X {b.valor}</span>
  }
  return <span className="text-[12px] font-bold text-texto-2 bg-relleno border border-separador rounded px-1 shrink-0">{b.type}{b.llave ? `: ${b.llave}` : ''}</span>
}

/* Badges de todos los bonos de un feat (definición, en el listado de disponibles) */
export function FeatBonusBadges({ bonuses }) {
  return (bonuses || []).map((b, i) => <BonusBadge key={i} b={b} />)
}

/* Selector de un stat (elige 1 entre options) */
function StatSingleSelect({ options, selected, onPick, disabled }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {options.map(k => {
        const sel = selected === k
        return (
          <button key={k} onClick={() => onPick(k)} disabled={disabled}
            className={`text-xs font-bold px-2 py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
              sel ? 'border-acento bg-tinte/10 text-tinte ring-1 ring-tinte/50' : 'border-separador text-texto hover:bg-relleno'}`}>
            {statLabel(k)}
          </button>
        )
      })}
    </div>
  )
}

/* Distribuidor de puntos entre stats (según total/maxPer) */
function StatDistribute({ options, total, maxPer, dist, setDist, disabled }) {
  const used = Object.values(dist).reduce((a, c) => a + c, 0)
  const remaining = total - used
  const inc = k => { if (remaining > 0 && (dist[k] || 0) < maxPer) setDist({ ...dist, [k]: (dist[k] || 0) + 1 }) }
  const dec = k => { if ((dist[k] || 0) > 0) setDist({ ...dist, [k]: dist[k] - 1 }) }
  return (
    <div>
      <p className="text-[12px] text-texto-2 mb-1.5">{i18next.t('ficha:Confirmaciones.puntosPorRepartir')}{' '} <span className={`font-bold ${remaining === 0 ? 'text-texto-2' : 'text-tinte'}`}>{remaining}</span></p>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map(k => (
          <div key={k} className="flex items-center justify-between bg-superficie border border-separador rounded-lg px-2 py-1">
            <span className="text-xs font-bold text-texto">{statLabel(k)}</span>
            <div className="flex items-center gap-1.5">
              <button onClick={() => dec(k)} disabled={disabled || (dist[k] || 0) === 0}
                className="w-6 h-6 rounded bg-superficie border border-separador text-texto hover:bg-relleno disabled:opacity-30 flex items-center justify-center"><Minus size={13} /></button>
              <span className="w-5 text-center text-sm font-bold tabular-nums text-texto">{dist[k] || 0}</span>
              <button onClick={() => inc(k)} disabled={disabled || remaining === 0 || (dist[k] || 0) >= maxPer}
                className="w-6 h-6 rounded bg-superficie border border-separador text-texto hover:bg-relleno disabled:opacity-30 flex items-center justify-center"><Plus size={13} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* Selector OR de armadura (elige 1 entre las opciones separadas por 'or') */
function ArmorOrSelect({ options, selected, onPick, disabled }) {
  return (
    <div className="flex flex-col gap-1.5">
      {options.map(opt => {
        const sel = selected === opt
        return (
          <button key={opt} onClick={() => onPick(sel ? null : opt)} disabled={disabled}
            className={`text-left text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
              sel ? 'border-slate-500 bg-slate-100 text-slate-800 ring-1 ring-slate-400' : 'border-separador text-texto hover:bg-relleno'}`}>
            {opt}
          </button>
        )
      })}
    </div>
  )
}

export function ConfirmAddFeat({ feat, allSkills, proficientNames, textChoices = {}, busy, error, onCancel, onConfirm }) {
  const bonuses = feat.feat_bonuses || []
  // Análisis de cada bono (por índice)
  const stats  = bonuses.map(analyzeStatBonus)
  const skillsB = bonuses.map(analyzeSkillBonus)
  const armors = bonuses.map(analyzeArmorProfBonus)
  const terrains = bonuses.map(analyzeTerrainBonus)
  const [single, setSingle] = useState({})     // stat single: { i: llave }
  const [dist, setDist]     = useState({})     // stat distribute: { i: {key: pts} }
  const [skillSel, setSkillSel] = useState({}) // skill choose por tipo: { kind: [skillNames] }
  const [armorSel, setArmorSel] = useState({}) // armor or: { i: option }
  const [terrainSel, setTerrainSel] = useState({}) // terreno elegido: { i: option }

  // Agrupa los bonos skill/choose por tipo → un solo selector por tipo (N habilidades)
  const skillGroups = {} // kind → [bonusIndex,...]
  skillsB.forEach((sk, i) => { if (sk && sk.mode === 'choose') (skillGroups[sk.kind] = skillGroups[sk.kind] || []).push(i) })

  const statPicks = (i) => {
    const st = stats[i]
    if (!st) return []
    if (st.mode === 'single') return single[i] ? [{ llave: single[i], value: st.value }] : []
    if (st.mode === 'distribute') return Object.entries(dist[i] || {}).filter(([, v]) => v > 0).map(([llave, value]) => ({ llave, value }))
    return []
  }

  // choices por índice para el backend
  const choices = {}
  stats.forEach((st, i) => { if (st && st.mode !== 'fixed') choices[i] = statPicks(i) })
  Object.entries(skillGroups).forEach(([kind, idxs]) => {
    const picks = skillSel[kind] || []
    idxs.forEach((bi, j) => { choices[bi] = picks[j] ? [{ llave: picks[j] }] : [] })
  })
  armors.forEach((ap, i) => { if (ap && ap.mode === 'or') choices[i] = armorSel[i] ? [{ llave: armorSel[i] }] : [] })
  // El terreno viaja como texto suelto: es una sola opción, no una lista
  terrains.forEach((tr, i) => { if (tr) choices[i] = terrainSel[i] || '' })
  // Textos capturados antes de la confirmación (bonos tipo 'text')
  Object.entries(textChoices).forEach(([bi, arr]) => { choices[bi] = arr })

  const toggleSkill = (kind, name, count) => setSkillSel(s => {
    const cur = s[kind] || []
    if (cur.includes(name)) return { ...s, [kind]: cur.filter(x => x !== name) }
    if (cur.length >= count) return s
    return { ...s, [kind]: [...cur, name] }
  })

  const statsResolved  = stats.every((st, i) => bonusResolved(st, statPicks(i)))
  const skillsResolved = Object.entries(skillGroups).every(([kind, idxs]) => (skillSel[kind] || []).length === idxs.length)
  const armorsResolved = armors.every((ap, i) => !ap || ap.mode !== 'or' || !!armorSel[i])
  const terrainsResolved = terrains.every((tr, i) => !tr || !!terrainSel[i])
  const allResolved    = statsResolved && skillsResolved && armorsResolved && terrainsResolved

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[88vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto truncate">{i18next.t('ficha:Confirmaciones.agregarRasgo')}</h3>
          <button onClick={onCancel} disabled={busy} className="text-texto-2 hover:text-texto shrink-0 ml-2 disabled:opacity-40"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Rasgo + bonos */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-texto">{feat.feat_name}</span>
            <FeatBonusBadges bonuses={bonuses} />
          </div>

          {/* Selección de stats para cada bono que lo requiera */}
          {stats.map((st, i) => {
            if (!st || st.mode === 'fixed') return null
            return (
              <div key={`stat-${i}`} className="border border-separador rounded-xl px-3 py-2.5">
                {st.mode === 'single' ? (
                  <>
                    <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">
                      {i18next.t('ficha:Confirmaciones.eligeUnAtributo')}{' '} <span className="text-texto-2 normal-case font-semibold">(+{st.value})</span>
                    </p>
                    <StatSingleSelect options={st.options} selected={single[i]} disabled={busy}
                      onPick={k => setSingle(s => ({ ...s, [i]: k }))} />
                  </>
                ) : (
                  <>
                    <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">
                      {i18next.t('ficha:Confirmaciones.reparteLosPuntos')}{' '} <span className="text-texto-2 normal-case font-semibold">({st.raw})</span>
                    </p>
                    <StatDistribute options={st.options} total={st.total} maxPer={st.maxPer}
                      dist={dist[i] || {}} setDist={d => setDist(s => ({ ...s, [i]: d }))} disabled={busy} />
                  </>
                )}
              </div>
            )
          })}

          {/* Selección de skills: un solo selector por tipo (N habilidades) */}
          {Object.entries(skillGroups).map(([kind, idxs]) => {
            const count = idxs.length
            const chosen = skillSel[kind] || []
            return (
              <div key={`skill-${kind}`} className="border border-separador rounded-xl px-3 py-2.5">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2">
                    {count === 1 ? i18next.t('ficha:Confirmaciones.eligeUnaHabilidad') : i18next.t('ficha:Confirmaciones.eligeHabilidades', { count })} <span className={`normal-case font-semibold ${kind === 'expert' ? 'text-blue-700' : 'text-ok'}`}>({kind === 'expert' ? i18next.t('ficha:Confirmaciones.expertise') : i18next.t('ficha:Confirmaciones.proficiencia')})</span>
                  </p>
                  <span className="text-[12px] text-texto-2">{chosen.length}/{count}</span>
                </div>
                <p className="text-[12px] text-texto-2 mb-2">{i18next.t('ficha:Confirmaciones.lasQueYaTienes')}</p>
                <SkillPickMany skills={allSkills} proficientNames={proficientNames} kind={kind} count={count}
                  chosen={chosen} onToggle={name => toggleSkill(kind, name, count)} disabled={busy} />
              </div>
            )
          })}

          {/* Selección de armadura para cada bono armor prof con 'or' */}
          {armors.map((ap, i) => {
            if (!ap || ap.mode !== 'or') return null
            return (
              <div key={`armor-${i}`} className="border border-separador rounded-xl px-3 py-2.5">
                <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">
                  {i18next.t('ficha:Confirmaciones.eligeUnaProficienciaDe')}
                </p>
                <ArmorOrSelect options={ap.options} selected={armorSel[i]} disabled={busy}
                  onPick={opt => setArmorSel(s => ({ ...s, [i]: opt }))} />
              </div>
            )
          })}

          {/* Terreno del rasgo: una sola opción de la lista del catálogo */}
          {terrains.map((tr, i) => {
            if (!tr) return null
            return (
              <div key={`terrain-${i}`} className="border border-separador rounded-xl px-3 py-2.5">
                <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">
                  {i18next.t('ficha:Confirmaciones.eligeUnTerreno')}
                </p>
                <select value={terrainSel[i] || ''} disabled={busy}
                  onChange={e => setTerrainSel(s => ({ ...s, [i]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie
                             focus:outline-none focus:ring-2 focus:ring-tinte/50 disabled:opacity-50">
                  <option value="">{i18next.t('ficha:Confirmaciones.elegir')}</option>
                  {tr.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            )
          })}

          {/* Aviso irreversible */}
          <div className="flex items-start gap-2 bg-aviso/10 border border-aviso/30 rounded-lg px-3 py-2">
            <AlertTriangle size={16} className="text-aviso shrink-0 mt-0.5" />
            <p className="text-xs text-aviso">
              {i18next.t('ficha:Confirmaciones.estaAccion')}{' '} <span className="font-bold">{i18next.t('ficha:Confirmaciones.noSePuedeDeshacer')}</span>{i18next.t('ficha:Confirmaciones.elRasgoQuedaraAgregado')}
            </p>
          </div>

          {error && <p className="text-xs text-peligro font-medium">{error}</p>}
        </div>

        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
          <button onClick={onCancel} disabled={busy}
            className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">
            {i18next.t('ficha:Confirmaciones.cancelar')}
          </button>
          <button onClick={() => onConfirm(choices)} disabled={busy || !allResolved}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
            {busy ? <PokeballSpinner size={15} /> : <Plus size={15} />} {' '}{i18next.t('ficha:Confirmaciones.confirmar')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* Confirmación de borrado de un feat extra (irreversible) */
export function ConfirmDeleteFeat({ feat, busy, error, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto truncate">{i18next.t('ficha:Confirmaciones.eliminarRasgo')}</h3>
          <button onClick={onCancel} disabled={busy} className="text-texto-2 hover:text-texto shrink-0 ml-2 disabled:opacity-40"><X size={18} /></button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-texto">
            {i18next.t('ficha:Confirmaciones.eliminarElRasgo')}{' '} <span className="font-bold text-texto">{feat.feat_name}</span> {' '}{i18next.t('ficha:Confirmaciones.delPersonaje')}
          </p>
          <div className="flex items-start gap-2 bg-aviso/10 border border-aviso/30 rounded-lg px-3 py-2">
            <AlertTriangle size={16} className="text-aviso shrink-0 mt-0.5" />
            <p className="text-xs text-aviso">{i18next.t('ficha:Confirmaciones.estaAccion')}{' '} <span className="font-bold">{i18next.t('ficha:Confirmaciones.noSePuedeDeshacer')}</span>.</p>
          </div>
          {error && <p className="text-xs text-peligro font-medium">{error}</p>}
        </div>

        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
          <button onClick={onCancel} disabled={busy}
            className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">
            {i18next.t('ficha:Confirmaciones.cancelar')}
          </button>
          <button onClick={onConfirm} disabled={busy}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
            {busy ? <PokeballSpinner size={15} /> : <Trash2 size={15} />} {' '}{i18next.t('ficha:Confirmaciones.eliminar')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* Bonos que otorgará una especialización del catálogo (aún no agregada) */

/* Confirmación de agregado / eliminación de una especialización */
export function ConfirmSpec({ spec, mode, busy, error, onCancel, onConfirm }) {
  const del = mode === 'delete'
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto truncate">{del ? i18next.t('ficha:Confirmaciones.eliminarEspecialidad') : i18next.t('ficha:Confirmaciones.agregarEspecialidad')}</h3>
          <button onClick={onCancel} disabled={busy} className="text-texto-2 hover:text-texto shrink-0 ml-2 disabled:opacity-40"><X size={18} /></button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-texto">
            {del ? i18next.t('ficha:Confirmaciones.eliminarLaEspecialidad') : i18next.t('ficha:Confirmaciones.agregarLaEspecialidad')}
            <span className="font-bold text-texto">{spec.specialization_name}</span>
            {del ? i18next.t('ficha:Confirmaciones.delPersonaje2') : i18next.t('ficha:Confirmaciones.alPersonaje')}
          </p>
          {spec.specialization_description && (
            <p className="text-xs text-texto-2 leading-relaxed">{txt(spec, 'specialization_description')}</p>
          )}
          <div className="flex items-center gap-1.5 flex-wrap">
            <ResolvedBonusBadges bonos={del ? spec.bonos : specPreviewBonos(spec)} />
          </div>
          <div className="flex items-start gap-2 bg-aviso/10 border border-aviso/30 rounded-lg px-3 py-2">
            <AlertTriangle size={16} className="text-aviso shrink-0 mt-0.5" />
            <p className="text-xs text-aviso">{i18next.t('ficha:Confirmaciones.estaAccion')}{' '} <span className="font-bold">{i18next.t('ficha:Confirmaciones.noSePuedeDeshacer')}</span>.</p>
          </div>
          {error && <p className="text-xs text-peligro font-medium">{error}</p>}
        </div>

        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
          <button onClick={onCancel} disabled={busy}
            className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">
            {i18next.t('ficha:Confirmaciones.cancelar')}
          </button>
          <button onClick={onConfirm} disabled={busy}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
            {busy ? <PokeballSpinner size={15} />
              : del ? <Trash2 size={15} /> : <Plus size={15} />}
            {del ? i18next.t('ficha:Confirmaciones.eliminar') : i18next.t('ficha:Confirmaciones.agregar')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* Captura secuencial de textos (bonos tipo 'text'): una caja a la vez, título = llave + número */
export function CaptureTextModal({ steps, onCancel, onDone }) {
  const [idx, setIdx]   = useState(0)
  const [vals, setVals] = useState(() => steps.map(() => ''))
  const step = steps[idx]
  const cur  = vals[idx]
  const setCur = (v) => setVals(a => a.map((x, i) => (i === idx ? v : x)))
  const canNext = cur.trim() !== ''
  const isLast  = idx === steps.length - 1
  const next = () => { if (!canNext) return; if (isLast) onDone(vals.map(v => v.trim())); else setIdx(i => i + 1) }

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between">
          <div>
            <h4 className="font-bold text-texto text-sm">{step.llave} {step.num}</h4>
            {steps.length > 1 && <p className="text-[12px] text-texto-2 mt-0.5">{idx + 1} de {steps.length}</p>}
          </div>
          <button onClick={onCancel} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>
        <div className="px-5 py-4">
          <input value={cur} onChange={e => setCur(e.target.value)} autoFocus
            onKeyDown={e => { if (e.key === 'Enter') next() }} placeholder={i18next.t('ficha:Confirmaciones.escribeAqui')}
            className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        </div>
        <div className="px-5 py-3 border-t border-separador flex items-center justify-between">
          <button onClick={idx === 0 ? onCancel : () => setIdx(i => i - 1)}
            className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{idx === 0 ? i18next.t('ficha:Confirmaciones.cancelar') : i18next.t('ficha:Confirmaciones.atras')}</button>
          <button onClick={next} disabled={!canNext}
            className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors">
            {isLast ? i18next.t('ficha:Confirmaciones.listo') : i18next.t('ficha:Confirmaciones.siguiente')}
          </button>
        </div>
      </div>
    </div>
  )
}

export function WeaponPickModal({ llave, count, martialOnly = false, onCancel, onDone }) {
  const [weapons, setWeapons] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [chosen, setChosen]   = useState([])

  useEffect(() => {
    apiFetch('/weapon-types?limit=500').then(r => r.json())
      .then(d => {
        const all = Array.isArray(d.data) ? d.data : []
        setWeapons(martialOnly ? all.filter(w => /martial/i.test(w.weapon_type_dnd_category || '')) : all)
      })
      .catch(() => setWeapons([]))
      .finally(() => setLoading(false))
  }, [martialOnly])

  const isFull = chosen.length >= count
  const toggle = (name) => setChosen(c => c.includes(name) ? c.filter(x => x !== name) : (c.length < count ? [...c, name] : c))
  const list = weapons.filter(w => !search || w.weapon_type_name?.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[88vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <div>
            <h4 className="font-bold text-texto text-sm">{llave}</h4>
            <p className="text-[12px] text-texto-2 mt-0.5">{i18next.t('ficha:Confirmaciones.elige', { count })} {count === 1 ? i18next.t('ficha:Confirmaciones.arma') : i18next.t('ficha:Confirmaciones.armas')} · {chosen.length}/{count}</p>
          </div>
          <button onClick={onCancel} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>

        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={i18next.t('ficha:Confirmaciones.buscarArma')}
              className="w-full pl-8 pr-3 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('ficha:Confirmaciones.cargando')}</div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 pb-3">
            <div className="grid grid-cols-2 gap-1.5">
              {list.map(w => {
                const sel = chosen.includes(w.weapon_type_name)
                return (
                  <button key={w.weapon_type_id} onClick={() => toggle(w.weapon_type_name)} disabled={!sel && isFull}
                    className={`text-left text-xs px-2 py-1.5 rounded-lg border transition-colors disabled:opacity-40 ${
                      sel ? 'bg-ok text-white border-ok' : 'border-separador text-texto hover:bg-relleno'}`}>
                    <span className="font-semibold">{w.weapon_type_name}</span>
                    <span className={sel ? 'text-white/70' : 'text-texto-2'}> ({w.weapon_type_dnd_category?.replace(/ Weapons$/i, '')})</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="px-5 py-3 border-t border-separador flex items-center justify-between shrink-0">
          <button onClick={onCancel} className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{i18next.t('ficha:Confirmaciones.cancelar')}</button>
          <button onClick={() => onDone(chosen)} disabled={chosen.length !== count}
            className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors">
            {i18next.t('ficha:Confirmaciones.listo')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* Ventana de edición del jugador. Por ahora solo permite agregar feats (tipo General u Origin).
   onChanged: se llama tras agregar un feat (para refrescar la ficha / party). */
