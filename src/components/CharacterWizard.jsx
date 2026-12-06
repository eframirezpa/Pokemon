import { useState, useEffect } from 'react'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { X, ChevronLeft } from 'lucide-react'
import { apiFetch } from '../api'
import { healingBase } from '../lib/hp'
import { AZAR_MIN, STANDARD_ARRAY, EMPTY_STATS, MIN_DETALLES, STAT_FIELDS, STEPS, cap, fmtMod, grantsSkilled, opcionesDeTerreno } from '../lib/characterWizard'
import { BackgroundStep, OriginStep } from './characterWizard/PasosOrigen'
import { DetallesStep, EquipoStep, IniciativesStep, NameStep, SpecStep, StatsStep } from './characterWizard/Pasos'
import VerificarPersonaje from './characterWizard/VerificarPersonaje'
import ElegirArmaduraYArma from './characterWizard/ElegirArmaduraYArma'
import VentanasDeEleccion from './characterWizard/VentanasDeEleccion'

export default function CharacterWizard({ idPartida, onClose, onCreated }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [step,        setStep]        = useState(0)
  const [origin,      setOrigin]      = useState(null)
  const [originStats, setOriginStats] = useState({}) // bonos elegidos si el origen es "any"
  const [originPopup, setOriginPopup] = useState(null) // origen "any" con popup de ability abierto
  const [originSkills, setOriginSkills] = useState([]) // skills elegidas para feat_bonus skill "any"
  const [skillPopup,  setSkillPopup]  = useState(null) // origen pendiente de elegir skills
  const [pendingOrigin, setPendingOrigin] = useState(null) // { o, abilityDist }
  const [skillsList,  setSkillsList]  = useState([])
  const [nombre,      setNombre]      = useState('')
  const [stats,       setStats]       = useState(EMPTY_STATS)
  const [statsMode,   setStatsMode]   = useState(null) // 'azar' | 'predeterminados'
  const [specList,    setSpecList]    = useState([])
  const [specLoading, setSpecLoading] = useState(true)
  const [spec,        setSpec]        = useState(null) // especialización elegida
  const [iniSkillsRaw, setIniSkills]   = useState([]) // 2 skill proficiencies iniciales
  const [animalHandling, setAnimalHandling] = useState(false) // prof base al entrar a Iniciales
  const [equipoChoice, setEquipoChoice] = useState(null) // paquete elegido (361/362/363)
  const [pokedollarsRoll, setPokedollarsRoll] = useState('') // resultado 4d4
  const [detalles,    setDetalles]    = useState([]) // [{ tipo, texto }] → personaje_details
  const [narrativa,   setNarrativa]   = useState({ ideales: '', falencias: '', conexiones: '' })
  const [showVerify,  setShowVerify]  = useState(false)
  const [background,  setBackground]  = useState(null)
  const [bgStats,     setBgStats]     = useState({}) // bonos de ability del background
  const [bgPopup,     setBgPopup]     = useState(null) // background con popup de ability abierto
  const [bgSkills,    setBgSkills]    = useState([]) // skills elegidas para feat_bonus skill "any"
  const [skilledChoices, setSkilledChoices] = useState(null)  // { skills, texts } del feat Skilled
  const [skilledPopup,   setSkilledPopup]   = useState(false)
  const [terrainOpts,    setTerrainOpts]    = useState([])   // terrenos elegibles del rasgo de cuna
  const [terrainChoice,  setTerrainChoice]  = useState('')
  const [bgSkillPopup, setBgSkillPopup] = useState(false)
  const [pendingBg,   setPendingBg]   = useState(null) // { b, abilityDist }
  const [armorList,    setArmorList]    = useState([])
  const [armorSelected, setArmorSelected] = useState(null)
  const [showArmorPicker, setShowArmorPicker] = useState(false)
  const [weaponList,   setWeaponList]   = useState([])
  const [weaponSelected, setWeaponSelected] = useState(null)
  const [showWeaponPicker, setShowWeaponPicker] = useState(false)
  const [weaponSearch, setWeaponSearch] = useState('')
  const [saving,      setSaving]      = useState(false)
  const [error,       setError]       = useState('')

  useEffect(() => {
    apiFetch('/specializations?limit=200').then(r => r.json()).then(d => setSpecList(d.data ?? []))
      .catch(() => {}).finally(() => setSpecLoading(false))
  }, [])

  useEffect(() => {
    apiFetch('/skills').then(r => r.json()).then(d => setSkillsList(Array.isArray(d) ? d : [])).catch(() => {})
    apiFetch('/armor-types?limit=200').then(r => r.json()).then(d => setArmorList(Array.isArray(d.data) ? d.data : [])).catch(() => {})
    apiFetch('/weapon-types?limit=500').then(r => r.json()).then(d => setWeaponList(Array.isArray(d.data) ? d.data : [])).catch(() => {})
  }, [])

  // Validación de stats según el método elegido
  const statVals = STAT_FIELDS.map(f => stats[f.key])
  const statsValid =
    statsMode === 'azar' ? statVals.every(v => v >= AZAR_MIN) :
    statsMode === 'predeterminados'
      ? [...statVals].sort((a, b) => a - b).join() === [...STANDARD_ARRAY].sort((a, b) => a - b).join()
      : false

  const isLast  = step === STEPS.length - 1

  const isAnyOrigin = (o) =>
    (o.origin_ability_scores_value_1 || '').toLowerCase() === 'any' ||
    (o.origin_ability_scores_value_2 || '').toLowerCase() === 'any'

  // nº de feat_bonus de skill "any" → cuántas skills hay que elegir
  const anySkillCount = (src) =>
    (src.feat_bonuses || []).filter(b => (b.type || '').toLowerCase() === 'skill' && (b.llave || '').toLowerCase() === 'any').length

  const finalizeOrigin = (o, abilityDist, skills) => {
    setOrigin(o); setOriginStats(abilityDist); setOriginSkills(skills)
    // Cambiar de origen invalida las elecciones de Skilled: puede dejar de
    // otorgarlo, o hacerlo cuando antes no.
    setSkilledChoices(null)
    if (grantsSkilled(o, background)) setSkilledPopup(true)
  }

  // Tras resolver el bono de ability, si falta elegir skills se abre el segundo popup
  const proceedAfterAbility = (o, abilityDist) => {
    if (anySkillCount(o) > 0) { setPendingOrigin({ o, abilityDist }); setSkillPopup(o); return }
    finalizeOrigin(o, abilityDist, [])
  }

  // Origen: si los ability son "any" se abre el popup de ability; si no, sigue directo
  const handleSelectOrigin = (o) => {
    if (isAnyOrigin(o)) { setOriginPopup(o); return }
    proceedAfterAbility(o, {})
  }
  const handleAcceptOrigin = (dist) => {
    const o = originPopup
    setOriginPopup(null)
    proceedAfterAbility(o, dist)
  }
  const handleConfirmOriginSkills = (skills) => {
    finalizeOrigin(pendingOrigin.o, pendingOrigin.abilityDist, skills)
    setSkillPopup(null); setPendingOrigin(null)
  }

  // Background: Seleccionar abre el popup de ability; luego (si aplica) el de skills
  const finalizeBackground = (b, abilityDist, skills) => {
    setBackground(b); setBgStats(abilityDist); setBgSkills(skills)
    setArmorSelected(null); setWeaponSelected(null) // al cambiar de background se vuelve a elegir
    setSkilledChoices(null)
    if (grantsSkilled(origin, b)) setSkilledPopup(true)
  }

  // Armaduras cuyo armor_type_category coincide con la proficiencia del background
  const armorOptions = (b) => {
    if (!b) return []
    const cats = [
      b.background_armor_proficiencies_value_1, b.background_armor_proficiencies_value_2,
      b.background_armor_proficiencies_value_3, b.background_armor_proficiencies_value_4,
    ].filter(Boolean).map(c => c.toLowerCase())
    if (!cats.length) return []
    return armorList.filter(a => cats.includes((a.armor_type_category || '').toLowerCase()))
  }

  const handleSelectArmor = (armor) => {
    setArmorSelected(armor)
    setShowArmorPicker(false)
    if (!weaponSelected) setShowWeaponPicker(true) // continuar con arma
    else setStep(s => s + 1)
  }

  const handleSelectWeapon = (weapon) => {
    setWeaponSelected(weapon)
    setShowWeaponPicker(false)
    setStep(s => s + 1) // avanza a Stats
  }

  const handleSelectBackground = (b) => setBgPopup(b)
  const handleAcceptBg = (dist) => {
    const b = bgPopup
    setBgPopup(null)
    if (anySkillCount(b) > 0) { setPendingBg({ b, abilityDist: dist }); setBgSkillPopup(true); return }
    finalizeBackground(b, dist, [])
  }
  const handleConfirmBgSkills = (skills) => {
    finalizeBackground(pendingBg.b, pendingBg.abilityDist, skills)
    setBgSkillPopup(false); setPendingBg(null)
  }

  // Bono combinado: origen + background
  const bonus = {}
  if (origin) {
    if (isAnyOrigin(origin)) {
      for (const k of Object.keys(originStats)) if (k in EMPTY_STATS) bonus[k] = (bonus[k] || 0) + originStats[k]
    } else {
      for (const [val, amount] of [
        [origin.origin_ability_scores_value_1, 2],
        [origin.origin_ability_scores_value_2, 1],
      ]) {
        const k = `personaje_${(val || '').toLowerCase()}`
        if (k in EMPTY_STATS) bonus[k] = (bonus[k] || 0) + amount
      }
    }
  }
  for (const k of Object.keys(bgStats)) {
    if (k in EMPTY_STATS) bonus[k] = (bonus[k] || 0) + bgStats[k]
  }
  // El bono de la especialidad se muestra pero no entra en `bonus`: el backend
  // lo persiste como bono de la especialidad, no como stats_bonus.
  const specStatKey = spec?.specialization_ability_score_increase
    ? `personaje_${spec.specialization_ability_score_increase.toLowerCase().slice(0, 3)}` : null
  const displayStats = Object.fromEntries(
    Object.keys(EMPTY_STATS).map(k => [k, stats[k] + (bonus[k] || 0)
      + (k === specStatKey ? Number(spec.specialization_ability_score_increase_value ?? 1) : 0)])
  )

  // Modifier por habilidad: FLOOR((Ability Score - 10) / 2), sobre la base asignada
  const modifiers = Object.fromEntries(
    Object.keys(EMPTY_STATS).map(k => [k, Math.floor((stats[k] - 10) / 2)])
  )
  // Modifier del score final (base + bonos) para el header
  const displayModifiers = Object.fromEntries(
    Object.keys(EMPTY_STATS).map(k => [k, Math.floor((displayStats[k] - 10) / 2)])
  )

  // AC = base_ac + (DEX mod, tope max_dex) si usa modificador + ac_bonus
  const armorAC = (() => {
    if (!armorSelected) return null
    const dexMod = displayModifiers.personaje_dex ?? 0
    let ac = armorSelected.armor_type_base_ac || 0
    if (armorSelected.armor_type_uses_dex_modifier === 1) {
      const max = armorSelected.armor_type_max_dex_modifier
      ac += (max != null) ? Math.min(dexMod, max) : dexMod
    }
    if (armorSelected.armor_type_ac_bonus != null) ac += armorSelected.armor_type_ac_bonus
    return ac
  })()

  // Intercepta "Siguiente": en Background, pide armadura y luego arma antes de avanzar
  const handleNext = () => {
    if (step === 2 && background) {
      if (!armorSelected && armorOptions(background).length > 0) { setShowArmorPicker(true); return }
      if (!weaponSelected) { setShowWeaponPicker(true); return }
    }
    setStep(s => s + 1)
  }

  // Skill proficiencies de los feat_bonus del origen seleccionado
  const originFeatProfSkills = []
  if (origin) {
    for (const b of (origin.feat_bonuses || [])) {
      if ((b.type || '').toLowerCase() !== 'skill') continue
      if ((b.llave || '').toLowerCase() !== 'any') originFeatProfSkills.push(b.llave)
    }
    originFeatProfSkills.push(...originSkills)
  }

  // Bonos de healing (HP) del origen + background → se muestran en el header
  const healingBonuses = []
  for (const src of [origin, background]) {
    if (!src) continue
    for (const b of (src.feat_bonuses || [])) {
      if ((b.type || '').toLowerCase() === 'healing') healingBonuses.push(b)
    }
  }
  // Bono total de HP (llave 'hp') para sumar a los Hit Points.
  // El personaje nace a nivel 1, así que de un bono "N per lvl" se hornea una
  // sola instancia; los niveles restantes los repone lib/hp.js al mostrar.
  const hpBonus = healingBonuses
    .filter(b => (b.llave || '').toLowerCase() === 'hp')
    .reduce((sum, b) => sum + healingBase(b.valor), 0)

  // Skill proficiencies de los feat_bonus del background seleccionado
  const bgFeatProfSkills = []
  if (background) {
    for (const b of (background.feat_bonuses || [])) {
      if ((b.type || '').toLowerCase() !== 'skill') continue
      if ((b.llave || '').toLowerCase() !== 'any') bgFeatProfSkills.push(b.llave)
    }
    bgFeatProfSkills.push(...bgSkills)
  }

  // Skill proficiencies: origen + background (+ feat_bonus) + iniciales
  const profSkillsPrevias = [
    ...(origin ? [origin.origin_skill_proficiencies_value_1] : []),
    ...originFeatProfSkills,
    ...(background ? [background.background_skill_proficiencies_value_1, background.background_skill_proficiencies_value_2] : []),
    ...bgFeatProfSkills,
    ...(animalHandling ? ['Animal Handling'] : []),
    // Las skills elegidas dentro de Skilled NO van aquí: quedan como bono del
    // feat, igual que cuando se agrega por lápiz. La hoja hace el OR entre
    // personaje_skill_pref y las skills de los feats, así que se ven igual y
    // no queda el mismo dato en dos sitios.
  ].filter(Boolean)

  // Lo que ya tiene ANTES de elegir las 2 iniciales: origen, background y Skilled. La
  // especialidad va DESPUÉS a propósito: su expertise puede caer en una skill que ya se tiene. El paso Iniciales las pinta y no deja repetirlas.
  const profPrevias = new Set([
    ...profSkillsPrevias.map(s => s.toLowerCase()),
    ...(skilledChoices?.skills || []).map(s => (s || '').toLowerCase()),
  ])
  // Si cambiar origen/background vuelve "previa" una inicial ya
  // elegida, deja de contar: no puede quedar la misma proficiencia dos veces.
  const iniSkills = iniSkillsRaw.filter(n => !profPrevias.has(n.toLowerCase()))

  const profSkills = [...profSkillsPrevias, ...iniSkills]

  const canNext =
    step === 0 ? nombre.trim().length > 0 :
    step === 1 ? !!origin :
    step === 2 ? !!background :
    step === 3 ? statsValid :
    step === 4 ? iniSkills.length === 2 :
    step === 5 ? !!spec :
    step === 6 ? (equipoChoice !== null && pokedollarsRoll !== '' && Number(pokedollarsRoll) > 0) :
    detalles.length >= MIN_DETALLES // Detalles (último)

  // ¿El origen o el background otorgan Skilled? Entonces hay que elegir sus 3
  // opciones antes de poder crear.
  const needsSkilled = grantsSkilled(origin, background)
  const featDeCuna = Number(background?.background_feat_id) || Number(origin?.origin_feat_id) || null
  // Las opciones salen del catálogo del rasgo, no de una lista fija: si mañana
  // se agrega o quita un terreno, el selector lo refleja solo.
  // Todo el setState va dentro de la promesa: la regla de lint no distingue el
  // caso "sin rasgo" de un setState suelto en el efecto, y el resultado es el
  // mismo. Sin rasgo se resuelve con la lista vacía.
  useEffect(() => {
    let vivo = true
    const cargar = featDeCuna
      ? apiFetch(`/feats/${featDeCuna}`).then(r => r.json()).then(f => opcionesDeTerreno(f?.feat_bonuses || []))
      : Promise.resolve([])
    cargar
      .then(opts => { if (vivo) { setTerrainOpts(opts); setTerrainChoice('') } })
      .catch(() => { if (vivo) { setTerrainOpts([]); setTerrainChoice('') } })
    return () => { vivo = false }
  }, [featDeCuna])
  const needsTerrain = terrainOpts.length > 0
  const terrainListo = !needsTerrain || !!terrainChoice
  const skilledListo = !needsSkilled || !!skilledChoices
  // Las que ya tiene ANTES de Skilled: es lo que el selector marca en verde.
  const profSkillNames = new Set(profSkills.map(s => (s || '').toLowerCase()))

  // Para MOSTRAR proficiencias hay que sumar las elegidas dentro de Skilled.
  // No van en profSkills porque no se persisten en personaje_skill (quedan como
  // bono del feat), pero al usuario le cuentan igual: es el mismo OR que hace la
  // hoja entre personaje_skill_pref y las skills de los feats.
  const profSkillsVisibles = new Set([
    ...profSkillNames,
    ...(skilledChoices?.skills || []).map(s => (s || '').toLowerCase()),
    ...(spec?.specialization_skill_proficiency ? [spec.specialization_skill_proficiency.toLowerCase()] : []),
  ])

  const handleCreate = async () => {
    setSaving(true); setError('')
    try {
      const baseStats   = Object.fromEntries(STAT_FIELDS.map(f => [f.key, stats[f.key] || 0]))
      const bonusStats  = Object.fromEntries(STAT_FIELDS.map(f => [f.key, bonus[f.key] || 0]))
      const hitPoints   = 6 + hpBonus
      const pokedollars = pokedollarsRoll === '' ? 0 : 1000 + 100 * Number(pokedollarsRoll)
      const equipo = [
        { id_item: 1,  cantidad: 5 },
        { id_item: 25, cantidad: 1 },
        ...(equipoChoice ? [{ id_item: equipoChoice, cantidad: 1 }] : []),
        { id_item: 322, cantidad: 1 },
        { id_item: 323, cantidad: 1 },
      ]

      const res = await apiFetch('/personaje', {
        method: 'POST',
        body: JSON.stringify({
          id_partida: idPartida,
          nombre_personaje: nombre.trim(),
          personaje_origin: origin?.origin_id ?? null,
          personaje_background: background?.background_id ?? null,
          id_armor: armorSelected?.armor_type_id ?? null,
          personaje_ac: armorAC,
          id_weapon: weaponSelected?.weapon_type_id ?? null,
          stats_base: baseStats,
          stats_bonus: bonusStats,
          personaje_level: 1,
          personaje_hit_dice: '1d6',
          personaje_hp: hitPoints,
          saving_throw_prof: 'CHA',
          prof_skills: profSkills,
          specialization_id: spec?.specialization_id ?? null,
          pokedollars,
          equipo,
          ideales: narrativa.ideales,
          falencias: narrativa.falencias,
          conexiones: narrativa.conexiones,
          detalles,
          // El backend lo persiste como un feat agregado al personaje
          skilled_choices: needsSkilled ? skilledChoices : null,
          // El terreno del rasgo de cuna: el backend lo valida y lo persiste
          terrain_choice: needsTerrain ? terrainChoice : null,
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || t('personaje.errorCrear'))
      }
      const personaje = await res.json()
      onCreated?.(personaje)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/40 animate-velo">
      <div className="animate-hoja bg-fondo text-texto rounded-t-hoja sm:rounded-hoja w-full max-w-2xl h-[94dvh] sm:h-[85vh] flex flex-col shadow-hoja overflow-hidden">

        {/* Header + progreso */}
        <div className="px-5 py-4 border-b border-separador shrink-0">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-bold text-texto shrink-0">{t('personaje.titulo')}</h2>
                <div className="flex items-center gap-1 flex-wrap">
                  {STAT_FIELDS.map(f => {
                    const hasBonus = (bonus[f.key] || 0) > 0
                    return (
                      <span key={f.key}
                        className={`text-[12px] font-bold rounded px-1.5 py-0.5 ${hasBonus ? 'bg-ok/15 text-ok' : 'bg-relleno text-texto-2'}`}>
                        {f.label} <span className={hasBonus ? 'text-ok' : 'text-texto'}>{displayStats[f.key]}</span>
                        <span className={`text-[12px] ml-0.5 rounded px-0.5 ${
                          displayModifiers[f.key] < 0 ? 'bg-peligro text-white' : 'text-texto-2'}`}>
                          {fmtMod(displayModifiers[f.key])}
                        </span>
                      </span>
                    )
                  })}
                </div>
              </div>
              {/* Bonos de healing / HP */}
              {healingBonuses.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap mt-1.5">
                  {healingBonuses.map((b, i) => (
                    <span key={i} className="text-[12px] font-bold text-ok bg-ok/15 rounded px-1.5 py-0.5">
                      {(b.llave || '').toUpperCase()} +{b.valor}
                    </span>
                  ))}
                </div>
              )}

              {/* Skill proficiencies (origen + background) */}
              {profSkills.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap mt-1.5">
                  <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:CharacterWizard.profIn')}</span>
                  {profSkills.map((s, i) => (
                    <span key={i} className="text-[12px] font-bold text-ok bg-ok/15 rounded px-1.5 py-0.5">{cap(s)}</span>
                  ))}
                </div>
              )}
            </div>
            <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0"><X size={16} strokeWidth={2.4} /></button>
          </div>
          <div className="flex items-center gap-2">
            {STEPS.map((clave, i) => (
              <div key={clave} className="flex-1">
                <div className={`h-1 rounded-full transition-colors ${i <= step ? 'bg-acento' : 'bg-relleno-2'}`} />
                <p className={`hidden sm:block text-[12px] mt-1 font-medium truncate ${i === step ? 'text-tinte' : 'text-texto-2'}`}>
                  {i + 1}. {t(`personaje.pasos.${clave}`)}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-texto-2 mt-1.5">{t('paso', { n: step + 1, total: STEPS.length })}<span className="sm:hidden"> · <span className="font-semibold text-tinte">{t(`personaje.pasos.${STEPS[step]}`)}</span></span></p>
        </div>

        {/* Contenido del paso */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {step === 0 && <NameStep nombre={nombre} setNombre={setNombre} />}
          {step === 1 && <OriginStep selected={origin} selectedSkills={originSkills} onSelect={handleSelectOrigin} />}
          {step === 2 && <BackgroundStep selected={background} selectedSkills={bgSkills} onSelect={handleSelectBackground} />}
          {step === 3 && <StatsStep mode={statsMode} setMode={setStatsMode} stats={stats} setStats={setStats} modifiers={modifiers} />}
          {step === 4 && (
            <IniciativesStep
              hpBonus={hpBonus}
              conMod={Math.floor(((displayStats.personaje_con ?? 0) - 10) / 2)}
              skills={skillsList}
              iniSkills={iniSkills}
              setIniSkills={setIniSkills}
              previas={profPrevias}
              onMount={() => setAnimalHandling(true)}
            />
          )}
          {step === 5 && <SpecStep specs={specList} loading={specLoading} valor={spec?.specialization_id ?? ''} onPick={setSpec} />}
          {step === 6 && (
            <EquipoStep
              choice={equipoChoice}
              setChoice={setEquipoChoice}
              roll={pokedollarsRoll}
              setRoll={setPokedollarsRoll}
            />
          )}
          {step === 7 && <DetallesStep detalles={detalles} setDetalles={setDetalles} narrativa={narrativa} setNarrativa={setNarrativa} />}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-separador shrink-0 flex items-center justify-between">
          <button
            onClick={() => step === 0 ? onClose() : setStep(s => s - 1)}
            className="flex items-center gap-0.5 text-[15px] text-tinte hover:opacity-75 -ml-2 px-2 h-10 transition-opacity"
          >
            <ChevronLeft size={15} /> {step === 0 ? t('comun:acciones.cancelar') : t('atras')}
          </button>

          {error && <span className="text-xs text-peligro">{error}</span>}

          {isLast ? (
            <button
              onClick={() => setShowVerify(true)}
              disabled={!canNext}
              className="flex items-center gap-2 bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                         text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors"
            >
              {t('personaje.titulo')}
            </button>
          ) : (
            <button
              onClick={handleNext}
              disabled={!canNext}
              className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                         text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors"
            >
              {t('siguiente')}
            </button>
          )}
        </div>
      </div>

      <VentanasDeEleccion anySkillCount={anySkillCount} bgPopup={bgPopup} bgSkillPopup={bgSkillPopup} handleAcceptBg={handleAcceptBg} handleAcceptOrigin={handleAcceptOrigin} handleConfirmBgSkills={handleConfirmBgSkills} handleConfirmOriginSkills={handleConfirmOriginSkills} originPopup={originPopup} pendingBg={pendingBg} profSkillNames={profSkillNames} setBgPopup={setBgPopup} setBgSkillPopup={setBgSkillPopup} setOriginPopup={setOriginPopup} setPendingBg={setPendingBg} setPendingOrigin={setPendingOrigin} setSkillPopup={setSkillPopup} setSkilledChoices={setSkilledChoices} setSkilledPopup={setSkilledPopup} skillPopup={skillPopup} skilledChoices={skilledChoices} skilledPopup={skilledPopup} skillsList={skillsList} />
      <ElegirArmaduraYArma armorOptions={armorOptions} background={background} handleSelectArmor={handleSelectArmor} handleSelectWeapon={handleSelectWeapon} setShowArmorPicker={setShowArmorPicker} setShowWeaponPicker={setShowWeaponPicker} setWeaponSearch={setWeaponSearch} showArmorPicker={showArmorPicker} showWeaponPicker={showWeaponPicker} weaponList={weaponList} weaponSearch={weaponSearch} />

      <VerificarPersonaje armorAC={armorAC} armorSelected={armorSelected} background={background} detalles={detalles} displayModifiers={displayModifiers} displayStats={displayStats} equipoChoice={equipoChoice} error={error} handleCreate={handleCreate} hpBonus={hpBonus} narrativa={narrativa} needsSkilled={needsSkilled} needsTerrain={needsTerrain} nombre={nombre} origin={origin} pokedollarsRoll={pokedollarsRoll} profSkillsVisibles={profSkillsVisibles} saving={saving} setShowVerify={setShowVerify} setSkilledPopup={setSkilledPopup} setTerrainChoice={setTerrainChoice} showVerify={showVerify} skilledChoices={skilledChoices} skilledListo={skilledListo} skillsList={skillsList} spec={spec} terrainChoice={terrainChoice} terrainListo={terrainListo} terrainOpts={terrainOpts} weaponSelected={weaponSelected} />
    </div>
  )
}
