import { useState, useEffect, useCallback } from 'react'
import i18next from 'i18next'
import { X, Plus, Search, Info, AlertTriangle, Trash2 } from 'lucide-react'
import { apiFetch } from '../api'
import FeatInfoModal from './FeatInfoModal'
import SpecializationInfoModal from './SpecializationInfoModal'
import { featPrereqStatus, buildPrereqContext } from '../lib/featPrereq'
import { ResolvedBonusBadges, ArmorProfBadges } from './featBonoBadges'
import SkilledModal from './SkilledModal'
import { specPreviewBonos } from '../lib/specBonus'
import PokeballSpinner from './PokeballSpinner'
import { WEAPON_FEATS, analyzeTextBonus, lower } from '../lib/editarPersonaje'
import { CaptureTextModal, ConfirmAddFeat, ConfirmDeleteFeat, ConfirmSpec, FeatBonusBadges, WeaponPickModal } from './editarPersonaje/Confirmaciones'

export default function EditarPersonajeModal({ personajeId, nombre, onClose, onChanged, onFeatAgregado = null }) {
  const [full, setFull]       = useState(null)   // personaje completo (feats asignados)
  const [catalog, setCatalog] = useState([])     // catálogo de feats (General + Origin) con feat_bonuses
  const [allSkills, setAllSkills] = useState([]) // catálogo de skills
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [busy, setBusy]       = useState(false)   // guardando (confirmación)
  const [error, setError]     = useState('')
  const [featInfo, setFeatInfo] = useState(null)  // detalle de un feat
  const [confirm, setConfirm]   = useState(null)  // feat pendiente de confirmar (agregar)
  const [skilled, setSkilled]   = useState(null)  // feat Skilled (manejo especial)
  const [capture, setCapture]   = useState(null)  // { feat, steps } captura de texto en curso
  const [weaponPick, setWeaponPick] = useState(null) // { feat, bi, llave, count } selector de armas Martial
  const [textChoices, setTextChoices] = useState({}) // { bonusIndex: [{text}] }
  const [confirmDel, setConfirmDel] = useState(null) // feat extra pendiente de eliminar
  // ── Especialidades ──
  const [specCatalog, setSpecCatalog] = useState([]) // catálogo de juego.specializations
  const [specSearch, setSpecSearch]   = useState('')
  const [specInfo, setSpecInfo]       = useState(null)    // detalle de una especialidad
  const [confirmSpec, setConfirmSpec] = useState(null)    // especialización a agregar
  const [confirmSpecDel, setConfirmSpecDel] = useState(null) // especialización a eliminar
  const [busySpec, setBusySpec]       = useState(false)
  const [errorSpec, setErrorSpec]     = useState('')
  const [busyDel, setBusyDel]   = useState(false)
  const [errorDel, setErrorDel] = useState('')
  const [tab, setTab]         = useState('feats') // pestaña activa

  const loadFull = useCallback(() => {
    return apiFetch(`/personaje/${personajeId}/full`)
      .then(r => r.json())
      .then(setFull)
      .catch(() => {})
  }, [personajeId])

  useEffect(() => {
    setLoading(true)
    Promise.all([
      loadFull(),
      apiFetch('/feats?type=General,Origin&limit=300').then(r => r.json())
        .then(d => setCatalog(d.data ?? [])).catch(() => setCatalog([])),
      apiFetch('/skills').then(r => r.json())
        .then(d => setAllSkills(Array.isArray(d) ? d : [])).catch(() => setAllSkills([])),
      apiFetch('/specializations?limit=200').then(r => r.json())
        .then(d => setSpecCatalog(d.data ?? [])).catch(() => setSpecCatalog([])),
    ]).finally(() => setLoading(false))
  }, [loadFull])

  // Skills proficientes del personaje (base personaje_skill + las otorgadas por feats)
  const proficientNames = new Set()
  for (const s of (full?.skills || [])) if (s.personaje_skill_pref || s.personaje_skill_expert) proficientNames.add(lower(s.skill_name))
  for (const ef of (full?.extra_feats || [])) for (const bo of (ef.bonos || [])) {
    if (lower(bo.type) === 'skill') proficientNames.add(lower(bo.llave))
  }

  // Feats ya asignados (origen + background + extra); los no repetibles se ocultan del selector
  const assigned = new Set([
    full?.origin_feat?.feat_id,
    full?.background_feat?.feat_id,
    ...(full?.extra_feats || []).map(f => f.feat_id),
  ].filter(Boolean))

  const available = catalog
    .filter(f => Number(f.feat_is_repeatable) === 1 || !assigned.has(f.feat_id))
    .filter(f => !search || f.feat_name?.toLowerCase().includes(search.toLowerCase()))

  const extraFeats = full?.extra_feats || []

  // Instancia que vino del origen o del background: no se puede quitar, porque
  // el personaje no eligió tenerla y no habría cómo reclamarla de nuevo. El
  // backend la rechaza con 409; aquí solo se evita ofrecer el botón.
  // Si el feat es repetible y hay varias filas, la protegida es la más antigua
  // (extra_feats viene ordenado por personaje_feat_id), que es la de la creación.
  const featCreacionId = (() => {
    const otorgados = [full?.origin_feat?.feat_id, full?.background_feat?.feat_id]
      .filter(Boolean).map(Number)
    const ids = new Set()
    for (const f of extraFeats) {
      const i = otorgados.indexOf(Number(f.feat_id))
      if (i === -1) continue
      otorgados.splice(i, 1)
      ids.add(Number(f.personaje_feat_id))
    }
    return ids
  })()

  // Prerequisitos: contexto del personaje + estado por feat (para deshabilitar "Agregar")
  const prereqCtx = buildPrereqContext(full)
  const featStatus = (f) => featPrereqStatus(
    (f.feat_bonuses || []).filter(b => b.prereq).map(b => ({ prereq: b.prereq, valor: b.prereqValor })),
    prereqCtx
  )

  const doAdd = async (feat, choices) => {
    setBusy(true); setError('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/feats`, {
        method: 'POST', body: JSON.stringify({ feat_id: feat.feat_id, choices }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setError(j.error || i18next.t('ficha:EditarPersonajeModal.noSePudoAgregar'))
        return
      }
      await loadFull()
      onChanged?.()
      onFeatAgregado?.(feat.feat_name || i18next.t('ficha:EditarPersonajeModal.unFeat'))   // queda en el registro de la partida
      setConfirm(null); setSkilled(null)
    } catch {
      setError(i18next.t('ficha:EditarPersonajeModal.noSePudoAgregar'))
    } finally {
      setBusy(false)
    }
  }

  const openConfirm = (feat) => {
    setError(''); setTextChoices({})
    // Feat Skilled (id 10): modal combinado especial
    if (Number(feat.feat_id) === 10) { setSkilled(feat); return }
    // Feats de armas (Martial Weapon Training / Weapon Master): selector de armas en vez de cajas de texto
    const martialOnly = WEAPON_FEATS[Number(feat.feat_id)]
    if (martialOnly !== undefined) {
      const bi = (feat.feat_bonuses || []).findIndex(b => analyzeTextBonus(b))
      if (bi >= 0) {
        const tx = analyzeTextBonus(feat.feat_bonuses[bi])
        setWeaponPick({ feat, bi, llave: tx.llave, count: tx.count, martialOnly })
        return
      }
    }
    // Si el feat tiene bonos de tipo 'text', primero se capturan (popups secuenciales)
    const steps = []
    ;(feat.feat_bonuses || []).forEach((b, bi) => {
      const tx = analyzeTextBonus(b)
      if (tx) for (let n = 1; n <= tx.count; n++) steps.push({ bi, llave: tx.llave, num: n })
    })
    if (steps.length > 0) setCapture({ feat, steps })
    else setConfirm(feat)
  }

  // Al terminar la captura de texto, agrupa por bono y pasa a la confirmación
  const finishCapture = (vals) => {
    const tc = {}
    capture.steps.forEach((s, i) => { (tc[s.bi] = tc[s.bi] || []).push({ text: vals[i] }) })
    setTextChoices(tc)
    setConfirm(capture.feat)
    setCapture(null)
  }

  const doDelete = async (f) => {
    setBusyDel(true); setErrorDel('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/feats/${f.personaje_feat_id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setErrorDel(j.error || i18next.t('ficha:EditarPersonajeModal.noSePudoEliminar'))
        return
      }
      await loadFull()
      onChanged?.()
      setConfirmDel(null)
    } catch {
      setErrorDel(i18next.t('ficha:EditarPersonajeModal.noSePudoEliminar'))
    } finally {
      setBusyDel(false)
    }
  }

  // ── Especialidades: catálogo disponible (sin las ya agregadas) y acciones ──
  const specs = full?.specializations || []
  const specAssigned = new Set(specs.map(s => s.specialization_id))
  const specAvailable = specCatalog
    .filter(s => !specAssigned.has(s.specialization_id))
    .filter(s => !specSearch || s.specialization_name?.toLowerCase().includes(specSearch.toLowerCase()))

  // Máximo de especialidades por nivel: 1..6 → 1, 7..17 → 2, 18+ → sin tope
  const charLevel = Number(full?.personaje_level ?? 1)
  const specMax   = charLevel <= 6 ? 1 : charLevel <= 17 ? 2 : Infinity
  const specLimit = specs.length >= specMax
  const specLimitMsg = charLevel <= 6 ? 'Nivel 7 requerido' : 'Nivel 18 requerido'

  const doAddSpec = async (spec) => {
    setBusySpec(true); setErrorSpec('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/specializations`, {
        method: 'POST', body: JSON.stringify({ id_specialization: spec.specialization_id }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setErrorSpec(j.error || i18next.t('ficha:EditarPersonajeModal.noSePudoAgregar2'))
        return
      }
      await loadFull()
      onChanged?.()
      setConfirmSpec(null)
    } catch {
      setErrorSpec(i18next.t('ficha:EditarPersonajeModal.noSePudoAgregar2'))
    } finally {
      setBusySpec(false)
    }
  }

  const doDeleteSpec = async (spec) => {
    setBusySpec(true); setErrorSpec('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/specializations/${spec.specialization_id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setErrorSpec(j.error || i18next.t('ficha:EditarPersonajeModal.noSePudoEliminar2'))
        return
      }
      await loadFull()
      onChanged?.()
      setConfirmSpecDel(null)
    } catch {
      setErrorSpec(i18next.t('ficha:EditarPersonajeModal.noSePudoEliminar2'))
    } finally {
      setBusySpec(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-lg max-h-[90vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto truncate">{i18next.t('ficha:EditarPersonajeModal.editarJugador', { v: nombre ? ` — ${nombre}` : '' })}</h3>
          <button onClick={onClose} className="text-texto-2 hover:text-texto shrink-0 ml-2"><X size={18} /></button>
        </div>

        {/* Pestañas */}
        <div className="flex items-center gap-1 px-3 pt-3 border-b border-separador shrink-0">
          {[['feats', 'Feats'], ['especialidades', i18next.t('comun:nombres.especialidades')]].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 -mb-px transition-colors ${
                tab === key ? 'border-acento text-tinte' : 'border-transparent text-texto-2 hover:text-texto'}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'especialidades' ? (
          loading ? (
            <div className="flex items-center justify-center py-20 text-texto-2">
              <PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('ficha:EditarPersonajeModal.cargando')}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Agregar una especialidad */}
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:EditarPersonajeModal.agregarEspecialidad')}</p>
                <div className="relative mb-2">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
                  <input value={specSearch} onChange={e => setSpecSearch(e.target.value)} placeholder={i18next.t('ficha:EditarPersonajeModal.buscarEspecialidad')}
                    className="w-full pl-8 pr-7 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                  {specSearch && <button onClick={() => setSpecSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2"><X size={13} /></button>}
                </div>
                {errorSpec && !confirmSpec && !confirmSpecDel && <p className="text-xs text-peligro font-medium mb-2">{errorSpec}</p>}
                <div className="border border-separador rounded-xl divide-y divide-separador max-h-64 overflow-y-auto">
                  {specAvailable.length === 0 ? (
                    <p className="text-xs text-texto-2 italic px-3 py-3">{i18next.t('ficha:EditarPersonajeModal.sinEspecialidadesDisponibles')}</p>
                  ) : specAvailable.map(s => (
                    <div key={s.specialization_id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-relleno">
                      <div className="text-left min-w-0 flex items-center gap-1.5 flex-wrap">
                        <button onClick={() => setSpecInfo(s)} title={i18next.t('ficha:EditarPersonajeModal.verDetalle')}
                          className="text-sm font-medium text-texto truncate underline decoration-dotted decoration-gray-300 underline-offset-2 hover:text-tinte">
                          {s.specialization_name}
                        </button>
                        {s.specialization_pokemon_type_name &&<span className="text-[12px] font-bold text-purple-700 bg-purple-50 border border-purple-200 rounded px-1 shrink-0">{s.specialization_pokemon_type_name}</span>}
                        <ResolvedBonusBadges bonos={specPreviewBonos(s)} />
                      </div>
                      <button onClick={() => { setErrorSpec(''); setConfirmSpec(s) }} disabled={busySpec || specLimit}
                        title={specLimit ? specLimitMsg : undefined}
                        className="shrink-0 flex items-center gap-1 text-xs font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1 rounded-md transition-colors">
                        <Plus size={13} /> {' '}{i18next.t('ficha:EditarPersonajeModal.agregar')}
                      </button>
                    </div>
                  ))}
                </div>
                {specLimit && (
                  <div className="mt-2 flex items-center gap-2 bg-yellow-50 border border-yellow-300 rounded-lg px-3 py-2">
                    <AlertTriangle size={15} className="text-aviso shrink-0" />
                    <p className="text-xs font-bold text-aviso">{specLimitMsg}</p>
                  </div>
                )}
              </div>

              {/* Especialidades ya agregadas */}
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:EditarPersonajeModal.especialidades')}</p>
                {specs.length === 0 ? (
                  <p className="text-xs text-texto-2 italic">{i18next.t('ficha:EditarPersonajeModal.aunNoHayEspecialidades')}</p>
                ) : (
                  <div className="space-y-1.5">
                    {specs.map((s, i) => (
                      <div key={s.specialization_id} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-lg px-3 py-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="text-sm font-semibold text-texto truncate">
                            <span className="text-texto-2 font-normal mr-1.5">{i18next.t('ficha:EditarPersonajeModal.especialidad', { v: i + 1 })}</span>
                            <button onClick={() => setSpecInfo(s)} title={i18next.t('ficha:EditarPersonajeModal.verDetalle')}
                              className="underline decoration-dotted decoration-gray-400 underline-offset-2 hover:text-tinte">
                              {s.specialization_name}
                            </button>
                          </span>
                          <ResolvedBonusBadges bonos={s.bonos} />
                        </div>
                        <button onClick={() => { setErrorSpec(''); setConfirmSpecDel(s) }} title={i18next.t('ficha:EditarPersonajeModal.eliminarEspecialidad')}
                          className="shrink-0 text-texto-2 hover:text-tinte">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        ) : loading ? (
          <div className="flex items-center justify-center py-20 text-texto-2">
            <PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('ficha:EditarPersonajeModal.cargando')}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Agregar un rasgo (feats General / Origin) */}
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:EditarPersonajeModal.agregarRasgo')}</p>
              <div className="relative mb-2">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder={i18next.t('ficha:EditarPersonajeModal.buscarRasgo')}
                  className="w-full pl-8 pr-7 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                {search && <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2"><X size={13} /></button>}
              </div>
              {error && !confirm && <p className="text-xs text-peligro font-medium mb-2">{error}</p>}
              <div className="border border-separador rounded-xl divide-y divide-separador max-h-64 overflow-y-auto">
                {available.length === 0 ? (
                  <p className="text-xs text-texto-2 italic px-3 py-3">{i18next.t('ficha:EditarPersonajeModal.sinRasgosDisponibles')}</p>
                ) : available.map(f => {
                  const status = featStatus(f)
                  return (
                  <div key={f.feat_id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-relleno">
                    <button onClick={() => setFeatInfo(f)} title={i18next.t('ficha:EditarPersonajeModal.verDetalle')}
                      className="text-left min-w-0 flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-medium text-texto truncate underline decoration-dotted decoration-gray-300 underline-offset-2 hover:text-tinte">{f.feat_name}</span>
                      {Number(f.feat_is_repeatable) === 1 && <span className="text-[12px] font-bold text-ok bg-ok/10 border border-green-200 rounded px-1 shrink-0">{i18next.t('ficha:EditarPersonajeModal.repetible')}</span>}
                      <FeatBonusBadges bonuses={f.feat_bonuses} />
                      {!status.met && <span className="text-[12px] font-bold text-peligro bg-peligro/10 border border-peligro/30 rounded px-1 shrink-0">{status.reason}</span>}
                    </button>
                    <button onClick={() => openConfirm(f)} disabled={busy || !status.met}
                      title={status.met ? undefined : status.reason}
                      className="shrink-0 flex items-center gap-1 text-xs font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1 rounded-md transition-colors">
                      <Plus size={13} /> {' '}{i18next.t('ficha:EditarPersonajeModal.agregar')}
                    </button>
                  </div>
                  )
                })}
              </div>
            </div>

            {/* Rasgos extra ya agregados */}
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:EditarPersonajeModal.rasgosExtra')}</p>
              {extraFeats.length === 0 ? (
                <p className="text-xs text-texto-2 italic">{i18next.t('ficha:EditarPersonajeModal.aunNoHayRasgos')}</p>
              ) : (
                <div className="space-y-1.5">
                  {extraFeats.map((f, i) => {
                    const deCreacion = featCreacionId.has(Number(f.personaje_feat_id))
                    return (
                    <div key={f.personaje_feat_id} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-lg px-3 py-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="text-sm font-semibold text-texto truncate">
                          <span className="text-texto-2 font-normal mr-1.5">{i18next.t('ficha:EditarPersonajeModal.rasgoExtra', { v: i + 1 })}</span>{f.feat_name}
                        </span>
                        {deCreacion && (
                          <span className="text-[12px] font-bold text-texto-2 bg-relleno-2 border border-separador rounded px-1.5 py-0.5">
                            {i18next.t('ficha:EditarPersonajeModal.deLaCreacion')}
                          </span>
                        )}
                        <ResolvedBonusBadges bonos={f.bonos} />
                        <ArmorProfBadges profs={f.armor_profs} />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => setFeatInfo(f)} title={i18next.t('ficha:EditarPersonajeModal.verDetalle')} className="text-texto-2 hover:text-tinte">
                          <Info size={16} />
                        </button>
                        <button onClick={() => { setErrorDel(''); setConfirmDel(f) }} disabled={deCreacion}
                          title={deCreacion ? i18next.t('ficha:EditarPersonajeModal.loOtorganElOrigen') : i18next.t('ficha:EditarPersonajeModal.eliminarRasgo')}
                          className="text-texto-2 hover:text-tinte disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-texto-2">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Detalle de la especialidad */}
      {specInfo && (
        <SpecializationInfoModal spec={specInfo}
          bonos={specInfo.bonos ?? specPreviewBonos(specInfo)}
          onClose={() => setSpecInfo(null)} />
      )}

      {/* Confirmaciones de especialidades */}
      {confirmSpec && (
        <ConfirmSpec spec={confirmSpec} mode="add" busy={busySpec} error={errorSpec}
          onCancel={() => { if (!busySpec) { setConfirmSpec(null); setErrorSpec('') } }}
          onConfirm={() => doAddSpec(confirmSpec)} />
      )}
      {confirmSpecDel && (
        <ConfirmSpec spec={confirmSpecDel} mode="delete" busy={busySpec} error={errorSpec}
          onCancel={() => { if (!busySpec) { setConfirmSpecDel(null); setErrorSpec('') } }}
          onConfirm={() => doDeleteSpec(confirmSpecDel)} />
      )}

      {/* Skilled (feat 10): modal combinado especial */}
      {skilled && (
        <SkilledModal
          allSkills={allSkills}
          proficientNames={proficientNames}
          busy={busy}
          error={error}
          onCancel={() => { if (!busy) { setSkilled(null); setError('') } }}
          onConfirm={(payload) => doAdd(skilled, { skilled: payload })}
        />
      )}

      {/* Selector de armas Martial (feat Martial Weapon Training) */}
      {weaponPick && (
        <WeaponPickModal
          llave={weaponPick.llave}
          count={weaponPick.count}
          martialOnly={weaponPick.martialOnly}
          onCancel={() => setWeaponPick(null)}
          onDone={(names) => {
            setTextChoices({ [weaponPick.bi]: names.map(n => ({ text: n })) })
            setConfirm(weaponPick.feat)
            setWeaponPick(null)
          }}
        />
      )}

      {/* Captura de textos (bonos tipo 'text') antes de confirmar */}
      {capture && (
        <CaptureTextModal
          steps={capture.steps}
          onCancel={() => setCapture(null)}
          onDone={finishCapture}
        />
      )}

      {/* Confirmación de agregado */}
      {confirm && (
        <ConfirmAddFeat
          feat={confirm}
          allSkills={allSkills}
          proficientNames={proficientNames}
          textChoices={textChoices}
          busy={busy}
          error={error}
          onCancel={() => { if (!busy) { setConfirm(null); setError('') } }}
          onConfirm={(choices) => doAdd(confirm, choices)}
        />
      )}

      {/* Confirmación de eliminación */}
      {confirmDel && (
        <ConfirmDeleteFeat
          feat={confirmDel}
          busy={busyDel}
          error={errorDel}
          onCancel={() => { if (!busyDel) { setConfirmDel(null); setErrorDel('') } }}
          onConfirm={() => doDelete(confirmDel)}
        />
      )}

      {/* Detalle de un rasgo */}
      {featInfo && <FeatInfoModal feat={featInfo} theme="light" onClose={() => setFeatInfo(null)} />}
    </div>
  )
}
