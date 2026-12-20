import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { X, Search, Venus, Mars, ChevronDown } from 'lucide-react'
import PokemonList from '../pages/PokemonList'
import { apiFetch } from '../api'
import TypeEffectivenessView from './TypeEffectivenessView'
import MasterPokemonFeats from './MasterPokemonFeats'
import PokeballSpinner from './PokeballSpinner'
import { DEFAULT_BOND, PROF, STAT_FIELDS, STRUGGLE_ID, capStat, fmtMod, generoCode, maxMovesDe, natureAdjOf, nonHiddenAbilities, pick, splitList } from '../lib/masterPokemonWizard'
import { TypeSelect } from './masterPokemon/BuscarYTipo'
import PopupsMovimientos from './masterPokemon/PopupsMovimientos'
import StatsYSkills from './masterPokemon/StatsYSkills'
import MovimientosDm from './masterPokemon/MovimientosDm'
import HeldItemDm from './masterPokemon/HeldItemDm'

export default function MasterPokemonWizard({ mode = 'create', sourceId = null, onClose, onCreated }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [pokemon, setPokemon] = useState(null)
  const [loading, setLoading] = useState(mode !== 'create') // edit/clone cargan el detalle
  // catálogos
  const [types, setTypes]     = useState([])
  const [skillsList, setSkillsList] = useState([])
  const [natures, setNatures] = useState([])
  const [struggle, setStruggle] = useState(null)
  // estado editable
  const [apodo, setApodo]     = useState('')
  // Etiqueta de procedencia. Viaja con el Pokémon si se transfiere a un
  // entrenador, así que no queda como 'starter' en el destino.
  // Se rellena con el DEFAULT real de la columna, que llega en el preview
  const [tag, setTag]         = useState('')
  const [genero, setGenero]   = useState('N')
  const [nature, setNature]   = useState(null)
  const [heldItems, setHeldItems] = useState([])   // catálogo: item_type 'held item' o 'berry'
  const [heldItemOn, setHeldItemOn] = useState(false)
  const [heldItem, setHeldItem]     = useState(null) // { item_id, item_name }
  const [type1, setType1]     = useState(null)   // ids
  const [type2, setType2]     = useState(null)
  const [hp, setHp]           = useState(0)
  const [stats, setStats]     = useState({ dex:0, str:0, con:0, int:0, wis:0, cha:0 })   // score mostrado (con naturaleza y tope)
  const [rawStats, setRawStats] = useState({ dex:0, str:0, con:0, int:0, wis:0, cha:0 }) // score base sin naturaleza ni tope
  const [skills, setSkills]   = useState([])     // [{ id_skill, skill_name, related, pref, expert }]
  const [pasiva, setPasiva]   = useState(null)   // { ability_id, ability_name }
  const [moves, setMoves]     = useState([])     // movimientos aparte de struggle: [{ move_id, move_name, move_type }]
  const [feats, setFeats]     = useState([])     // feats agregados: [{ key, feat_id, feat_name, bonos }]
  // nivel / proficiencia / experiencia (no editables en la confirmación)
  const [level, setLevel]         = useState(1)
  const [levelDiff, setLevelDiff] = useState(0)   // niveles por encima del mínimo (para el bono de HP)
  const [proficiency, setProficiency] = useState(PROF)
  const [experiencia, setExperiencia] = useState(0)
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  // selección de nivel (paso previo a la confirmación, solo al crear)
  const [pendingPk, setPendingPk]   = useState(null)
  const [levelInput, setLevelInput] = useState('')
  const [levelBusy, setLevelBusy]   = useState(false)
  // popups
  const [abilityPicker, setAbilityPicker] = useState(false)
  const [movePicker, setMovePicker]       = useState(null) // { index } o { add: true }

  // Catálogos base
  useEffect(() => {
    apiFetch('/types').then(r => r.json()).then(d => setTypes(Array.isArray(d) ? d : [])).catch(() => {})
    apiFetch('/skills').then(r => r.json()).then(d => setSkillsList(Array.isArray(d) ? d : (d.data ?? []))).catch(() => {})
    apiFetch('/natures?limit=100').then(r => r.json()).then(d => setNatures(Array.isArray(d) ? d : (d.data ?? []))).catch(() => {})
    apiFetch('/items?type=held item,berry&limit=200').then(r => r.json())
      .then(d => setHeldItems(Array.isArray(d) ? d : (d.data ?? []))).catch(() => setHeldItems([]))
    // Solo para conocer el nombre de Struggle (movimiento fijo)
    apiFetch(`/moves/${STRUGGLE_ID}`).then(r => r.json())
      .then(m => setStruggle(m && m.move_id ? m : null)).catch(() => {})
  }, [])

  // Editar / clonar: precargar el estado desde el detalle del Pokémon existente
  useEffect(() => {
    if (mode === 'create' || !sourceId) return
    apiFetch(`/master/pokemon/${sourceId}`).then(r => r.json()).then(d => {
      if (!d || !d.id_master_pokemon) { setLoading(false); return }
      setPokemon({
        pokemon_id: d.id_pokemon, pokemon_name: d.pokemon_name, pokemon_gender: d.pokemon_gender,
        pokemon_media_sprite: d.pokemon_media_sprite, pokemon_media_main: d.pokemon_media_main,
      })
      setApodo((d.pokemon_apodo || d.pokemon_name || '') + (mode === 'clone' ? ' clon' : ''))
      setTag(d.pokemon_tag || 'created')
      setGenero(generoCode(d.personaje_pokemon_genero))
      setNature(d.personaje_pokemon_nature ? {
        nature_id: d.personaje_pokemon_nature, nature_name: d.nature_name,
        nature_effect_increase: d.nature_effect_increase, nature_effect_increase_value: d.nature_effect_increase_value,
        nature_effect_decrease: d.nature_effect_decrease, nature_effect_decrease_value: d.nature_effect_decrease_value,
      } : null)
      setHeldItemOn(!!d.personaje_pokemon_held_item)
      setHeldItem(d.personaje_pokemon_held_item
        ? { item_id: d.personaje_pokemon_held_item, item_name: d.held_item_name } : null)
      setType1(d.personaje_pokemon_type_1 ?? null); setType2(d.personaje_pokemon_type_2 ?? null)
      const lvl = Number(d.pokemon_level) || 1
      setLevel(lvl)
      setLevelDiff(Math.max(0, lvl - (Number(d.pokemon_min_level) || 1)))
      setProficiency(Number(d.pokemon_proficient) || PROF)
      setExperiencia(Number(d.pokemon_experiencia) || 0)
      setHp(Number(d.pokemon_hp) || 0)
      // Score total guardado (naturaleza horneada) → mostrado con tope; raw = total − naturaleza
      const loadedNat = d.personaje_pokemon_nature ? {
        nature_effect_increase: d.nature_effect_increase, nature_effect_increase_value: d.nature_effect_increase_value,
        nature_effect_decrease: d.nature_effect_decrease, nature_effect_decrease_value: d.nature_effect_decrease_value,
      } : null
      const lAdj = natureAdjOf(loadedNat)
      const total = Object.fromEntries(STAT_FIELDS.map(([k]) => [k, (Number(d.stats?.[`pokemon_${k}`]) || 0) + (Number(d.stats?.[`pokemon_${k}_bonus`]) || 0)]))
      setRawStats(Object.fromEntries(STAT_FIELDS.map(([k]) => [k, (total[k] || 0) - (lAdj[k] || 0)])))
      setStats(Object.fromEntries(STAT_FIELDS.map(([k]) => [k, capStat(total[k] || 0, lvl)])))
      setSkills((d.skills || []).map(s => ({
        id_skill: s.skill_id, skill_name: s.skill_name, related: s.skill_related_ability,
        pref: !!s.pokemon_skill_pref, expert: !!s.pokemon_skill_expert,
      })))
      const p0 = (d.pasivas || [])[0]
      setPasiva(p0 ? { ability_id: p0.ability_id, ability_name: p0.ability_name } : null)
      setMoves((d.moves || []).filter(m => m.move_id !== STRUGGLE_ID)
        .map(m => ({ move_id: m.move_id, move_name: m.move_name, move_type: m.move_type })))
      // Feats existentes (para editar/clonar; se recalcula el display con ellos)
      setFeats((d.feats || []).map((f, i) => ({
        key: `${f.feat_id}-${i}`, feat_id: f.feat_id, feat_name: f.feat_name,
        bonos: (f.bonos || []).map(b => ({ type: b.type, llave: b.llave, value: b.value })),
      })))
      setLoading(false)
    }).catch(() => setLoading(false))
     
  }, [mode, sourceId])

  // Paso 1: al elegir la especie se pide el nivel (por defecto el mínimo de la pokédex)
  const pickSpecies = (pk) => {
    setPendingPk(pk)
    setLevelInput(String(Number(pk.pokemon_min_level) || 1))
  }

  // Paso 2: con el nivel confirmado se consulta el preview y se calculan los valores
  const acceptLevel = async () => {
    const pk = pendingPk
    const minLevel = Number(pk.pokemon_min_level) || 1
    const lvl = Math.max(minLevel, Math.min(20, Number(levelInput) || minLevel))
    setLevelBusy(true)
    try {
      const pv = await apiFetch(`/master/pokemon/level-preview?id_pokemon=${pk.pokemon_id}&level=${lvl}`).then(r => r.json())
      // Solo si el usuario no escribió nada: no pisar lo que ya eligió
      setTag(t => t || pv?.pokemon_tag_default || '')
      // naturaleza al azar (editable después)
      const nat = natures.length ? pick(natures) : null
      // 10% de nacer con un held item; si no toca, se queda igual que hoy
      // (nada marcado, el máster lo agrega a mano si quiere).
      const conHeldItem = Math.random() < 0.10
      const heldPick = conHeldItem && heldItems.length ? pick(heldItems) : null
      // género al azar entre los posibles de la especie
      const [f, m] = (pk.pokemon_gender || '0:0').split(':').map(Number)
      const gOpt = [...(f > 0 ? ['F'] : []), ...(m > 0 ? ['M'] : [])]
      const tid = (name) => types.find(t => (t.pokemon_types_name || '').toLowerCase() === (name || '').toLowerCase())?.pokemon_types_id ?? null
      // Stats entrenados (raw) y el mostrado = raw + naturaleza, topado a 20 salvo nivel 20
      const nAdj = natureAdjOf(nat)
      const rawTrained = Object.fromEntries(STAT_FIELDS.map(([k]) => [k, Number(pv.stats?.[k]) || 0]))
      const bakedStats = Object.fromEntries(STAT_FIELDS.map(([k]) => [k, capStat((rawTrained[k] || 0) + (nAdj[k] || 0), pv.level)]))
      // HP = base + tiradas por nivel + (diferencia de niveles × mod de CON mostrado)
      const conMod = Math.floor((bakedStats.con - 10) / 2)
      const hpFinal = pv.hp_base + pv.hp_rolls + (pv.level - pv.min_level) * conMod
      // skills con las proficiencias de la pokédex
      const profSet = new Set(splitList(pk.pokemon_proficient_skills).map(s => s.toLowerCase()))

      setApodo(pk.pokemon_name || '')
      setGenero(gOpt.length ? pick(gOpt) : 'N')
      setNature(nat)
      setHeldItemOn(conHeldItem); setHeldItem(heldPick)
      setType1(tid(pk.pokemon_type_1)); setType2(tid(pk.pokemon_type_2))
      setLevel(pv.level); setLevelDiff(pv.level - pv.min_level)
      setProficiency(pv.proficiency); setExperiencia(pv.experiencia)
      setRawStats(rawTrained)
      setStats(bakedStats)
      setHp(hpFinal)
      setSkills(skillsList.map(s => ({
        id_skill: s.skill_id, skill_name: s.skill_name, related: s.skill_related_ability,
        pref: profSet.has((s.skill_name || '').toLowerCase()), expert: false,
      })))
      setMoves((pv.default_moves || []).map(m => ({ move_id: m.move_id, move_name: m.move_name, move_type: m.move_type })))
      // pasiva al azar (no oculta)
      const abIds = nonHiddenAbilities(pk)
      if (abIds.length) {
        const aid = pick(abIds)
        apiFetch(`/abilities/${aid}`).then(r => r.json())
          .then(a => setPasiva(a && a.ability_id ? { ability_id: a.ability_id, ability_name: a.ability_name } : null))
          .catch(() => setPasiva(null))
      } else setPasiva(null)

      setPokemon(pk)
      setPendingPk(null)
    } catch {
      setError(t('dm.errorNivel'))
    } finally { setLevelBusy(false) }
  }

  // Overlay de los feats agregados: se muestra en las estadísticas asociadas (display-only)
  const featFx = (() => {
    const statAdd = { dex: 0, str: 0, con: 0, int: 0, wis: 0, cha: 0 }
    const skillProf = new Set(), skillExpert = new Set()
    let healing = 0
    for (const f of (feats || [])) {
      for (const b of (f.bonos || [])) {
        const t = (b.type || '').toLowerCase(), llave = (b.llave || '').toLowerCase()
        if (t === 'stat' && statAdd[llave] !== undefined) statAdd[llave] += Number(b.value) || 0
        else if (t === 'skill') { const v = (b.value || '').toLowerCase(); if (v === 'expert') skillExpert.add(llave); else if (v === 'prof') skillProf.add(llave) }
        else if (t === 'healing') { const m = /(\d+)\s*per\s*l/i.exec(b.value || ''); healing += m ? Number(m[1]) * level : (Number(b.value) || 0) }
      }
    }
    return { statAdd, skillProf, skillExpert, healing }
  })()

  // Score mostrado = base (con naturaleza) + overlay de feats, topado a 20 (o 22 a nivel 20)
  const statShown = (k) => stats[k] === '' ? '' : capStat((Number(stats[k]) || 0) + (featFx.statAdd[k] || 0), level)
  const statModEff = (k) => Math.floor((capStat((Number(stats[k]) || 0) + (featFx.statAdd[k] || 0), level) - 10) / 2)
  // HP mostrado = base + healing de feats
  const hpShown = hp === '' ? '' : (Number(hp) || 0) + featFx.healing
  // Proficiencia/expertise efectiva de una skill (base + feats)
  const skillFlagsEff = (s) => {
    const name = (s.skill_name || '').toLowerCase()
    let pref = !!s.pref, expert = !!s.expert
    if (featFx.skillProf.has(name)) pref = true
    if (featFx.skillExpert.has(name)) { if (pref) expert = true; else pref = true }
    return { pref, expert }
  }
  // Modificador de la skill: mod del atributo (con feats) + competencia (doble si experto)
  const skillMod = (s) => {
    const { pref, expert } = skillFlagsEff(s)
    return statModEff((s.related || '').toLowerCase()) + (pref ? proficiency : 0) + (expert ? proficiency : 0)
  }

  const conMod = (con) => Math.floor(((Number(con) || 0) - 10) / 2)
  // Ajusta el HP por el cambio de modificador de CON (bono = diferencia de niveles × modCON)
  const adjustHpForCon = (oldCon, newCon) => {
    const d = conMod(newCon) - conMod(oldCon)
    if (d) setHp(h => Math.max(0, (Number(h) || 0) + levelDiff * d))
  }

  // Cambiar la naturaleza: recalcula el score mostrado desde el raw + nuevo bono (con tope) y ajusta el HP
  const changeNature = (newNat) => {
    const newAdj = natureAdjOf(newNat)
    const oldCon = Number(stats.con) || 0
    const newCon = capStat((Number(rawStats.con) || 0) + (newAdj.con || 0), level)
    adjustHpForCon(oldCon, newCon)
    setStats(Object.fromEntries(STAT_FIELDS.map(([k]) => [k, capStat((Number(rawStats[k]) || 0) + (newAdj[k] || 0), level)])))
    setNature(newNat)
  }

  // Al marcar la casilla se sortea un item de una vez (editable después con
  // el select); al desmarcarla el Pokémon se queda sin nada.
  const toggleHeldItem = (checked) => {
    setHeldItemOn(checked)
    setHeldItem(checked ? (heldItems.length ? pick(heldItems) : null) : null)
  }

  // El usuario edita el score MOSTRADO (con tope). Guardamos el mostrado y el raw (sin naturaleza).
  const setStat = (k, v) => {
    if (v === '') { setStats(s => ({ ...s, [k]: '' })); return }
    const shown = capStat(Math.max(0, Number(v) || 0), level)
    if (k === 'con') adjustHpForCon(stats.con, shown)
    const natVal = natureAdjOf(nature)[k] || 0
    setStats(s => ({ ...s, [k]: shown }))
    setRawStats(s => ({ ...s, [k]: shown - natVal }))
  }
  const toggleSkill = (id, field) => setSkills(list => list.map(s => {
    if (s.id_skill !== id) return s
    if (field === 'pref')   return { ...s, pref: !s.pref, expert: !s.pref ? s.expert : false }
    // expert requiere pref
    return { ...s, expert: !s.expert, pref: !s.expert ? true : s.pref }
  }))

  const replaceMove = (index, mv) => setMoves(list => {
    if (list.some((x, i) => i !== index && x.move_id === mv.move_id)) return list // evita duplicados
    const next = [...list]; next[index] = mv; return next
  })
  const maxMoves = maxMovesDe(feats)
  const addMove = (mv) => setMoves(list => (list.length >= maxMoves || list.some(x => x.move_id === mv.move_id)) ? list : [...list, mv])
  const removeMove = (index) => setMoves(list => list.filter((_, i) => i !== index))

  const gOpts = (() => {
    const [f, m] = (pokemon?.pokemon_gender || '0:0').split(':').map(Number)
    return [...(f > 0 ? [{ v:'F', L:t('pokemon.hembra'), Icon:Venus, on:'bg-pink-500 border-pink-500', off:'text-pink-500' }] : []),
            ...(m > 0 ? [{ v:'M', L:t('pokemon.macho'), Icon:Mars,  on:'bg-blue-500 border-blue-500', off:'text-blue-500' }] : [])]
  })()

  const save = async () => {
    if (saving) return
    // Quitó Extra Move con movimientos de más: que elija cuál se va
    if (moves.length > maxMoves) { setError(t('dm.sobranMovimientos', { max: maxMoves })); return }
    setSaving(true); setError('')
    try {
      // Siempre incluye Struggle (id fijo) además de los movimientos elegidos
      const move_ids = [STRUGGLE_ID, ...moves.map(m => m.move_id)]
      const payload = {
        id_pokemon: pokemon.pokemon_id,
        apodo: apodo || pokemon.pokemon_name,
        // En blanco viaja vacío y el backend aplica el DEFAULT de la tabla
        pokemon_tag: tag.trim(),
        genero, id_nature: nature?.nature_id ?? null, id_bond: DEFAULT_BOND, is_shiny: false,
        held_item_id: heldItemOn ? (heldItem?.item_id ?? null) : null,
        type_1: type1, type_2: type2,
        hp: Number(hp) || 0,
        stats: Object.fromEntries(STAT_FIELDS.map(([k]) => [k, Number(stats[k]) || 0])),
        skills: skills.map(s => ({ id_skill: s.id_skill, pref: s.pref, expert: s.expert })),
        move_ids,
        id_abilitie: pasiva?.ability_id ?? null,
        level, proficiency, experiencia,
        feats: feats.map(f => ({ feat_id: f.feat_id, bonos: f.bonos })),
      }
      // Editar = PATCH sobre el existente. Crear y clonar = POST (nuevo Pokémon).
      const res = mode === 'edit'
        ? await apiFetch(`/master/pokemon/${sourceId}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await apiFetch('/master/pokemon', { method: 'POST', body: JSON.stringify(payload) })
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || t('dm.errorGuardar')) }
      onCreated?.()
    } catch (e) {
      setError(e.message || t('dm.errorGuardar'))
    } finally { setSaving(false) }
  }

  // Cargando el detalle (editar / clonar)
  if (loading) {
    return (
      <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
        <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja px-8 py-6 shadow-hoja flex items-center gap-2 text-texto-2">
          <PokeballSpinner size={18} /> {' '}{i18next.t('sala:MasterPokemonWizard.cargando')}
        </div>
      </div>
    )
  }

  // ── Paso previo: elegir el nivel del Pokémon ──
  if (pendingPk) {
    const minLevel = Number(pendingPk.pokemon_min_level) || 1
    const val = Number(levelInput)
    const invalid = !Number.isInteger(val) || val < minLevel || val > 20
    return (
      <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
        onClick={e => { if (e.target === e.currentTarget && !levelBusy) { setPendingPk(null) } }}>
        <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs flex flex-col shadow-hoja overflow-hidden">
          <div className="px-5 py-4 border-b border-separador flex items-center justify-between">
            <h3 className="font-bold text-texto">{t('dm.nivelTitulo')}</h3>
            <button onClick={() => { if (!levelBusy) setPendingPk(null) }} className="text-texto-2 hover:text-texto"><X size={18} /></button>
          </div>
          <div className="px-5 py-4 space-y-2">
            <p className="text-xs text-texto-2">{t('dm.nivelMinimo', { nombre: pendingPk.pokemon_name, min: minLevel })}</p>
            <input type="number" min={minLevel} max={20} value={levelInput} autoFocus
              onChange={e => setLevelInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !invalid && !levelBusy) acceptLevel() }}
              className="w-full px-3 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
            {invalid && <p className="text-xs text-tinte">{t('dm.nivelRango', { min: minLevel })}</p>}
          </div>
          <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
            <button onClick={() => { if (!levelBusy) setPendingPk(null) }} disabled={levelBusy}
              className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">{t('comun:acciones.cancelar')}</button>
            <button onClick={acceptLevel} disabled={invalid || levelBusy}
              className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
              {levelBusy && <PokeballSpinner size={15} />} {t('aceptar')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Paso 1: elegir Pokémon (solo al crear; todos, sin filtro inicial) ──
  if (!pokemon) {
    return (
      <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
        onClick={e => { if (e.target === e.currentTarget) onClose() }}>
        <div className="relative bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-5xl h-[85vh] flex flex-col shadow-hoja">
          <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2">
            <X size={18} />
          </button>
          <PokemonList title={t('dm.elige')} onChoose={pickSpecies} />
        </div>
      </div>
    )
  }

  const sprite = pokemon.pokemon_media_sprite || pokemon.pokemon_media_main
  const heading = mode === 'edit' ? t('dm.editar') : mode === 'clone' ? t('dm.clonar') : t('dm.nuevo')

  // ── Paso 2: confirmación editable ──
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-2xl h-[88vh] flex flex-col shadow-hoja overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {sprite && <img src={sprite} alt="" className="w-8 h-8 object-contain shrink-0" />}
            <h2 className="font-bold text-texto truncate">{heading} <span className="text-texto-2 font-normal">({pokemon.pokemon_name})</span></h2>
          </div>
          <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto shrink-0"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Nivel, proficiencia y experiencia (no editables) */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] font-bold text-texto bg-relleno border border-separador rounded-lg px-2.5 py-1">{t('dm.nivel', { n: level })}</span>
            <span className="text-[12px] font-bold text-texto bg-relleno border border-separador rounded-lg px-2.5 py-1">{t('dm.proficiencia', { mod: fmtMod(proficiency) })}</span>
            <span className="text-[12px] font-bold text-texto bg-relleno border border-separador rounded-lg px-2.5 py-1">{t('dm.experiencia', { xp: experiencia.toLocaleString() })}</span>
          </div>

          {/* Nombre + etiqueta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('dm.nombre')}</label>
              <input value={apodo} onChange={e => setApodo(e.target.value)} placeholder={pokemon.pokemon_name}
                className="w-full px-3 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('dm.etiqueta')}</label>
              <input value={tag} onChange={e => setTag(e.target.value)} placeholder={i18next.t('sala:MasterPokemonWizard.created')}
                title={t('dm.ayudaEtiqueta')}
                className="w-full px-3 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
            </div>
          </div>

          {/* Tipos */}
          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('dm.tipos')}</label>
            <div className="grid grid-cols-2 gap-2">
              <TypeSelect types={types} value={type1} onChange={setType1} />
              <TypeSelect types={types} value={type2} onChange={setType2} allowEmpty />
            </div>
            <div className="mt-3">
              <TypeEffectivenessView typeId1={type1} typeId2={type2} />
            </div>
          </div>

          {/* Género + HP */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('pokemon.genero')}</label>
              {gOpts.length === 0 ? <p className="text-sm text-texto-2 italic">{t('pokemon.sinGenero')}</p> : (
                <div className="flex gap-2">
                  {gOpts.map(o => {
                    const sel = genero === o.v
                    return (
                      <button key={o.v} onClick={() => setGenero(o.v)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border-2 transition-colors ${
                          sel ? `${o.on} text-white` : `border-separador ${o.off} hover:border-separador bg-superficie`}`}>
                        <o.Icon size={17} strokeWidth={2.5} /> {o.L}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{i18next.t('sala:MasterPokemonWizard.hitPoints')}</label>
              <input type="number" min={0} value={hpShown}
                onChange={e => setHp(e.target.value === '' ? '' : Math.max(0, (Number(e.target.value) || 0) - featFx.healing))}
                className="w-full px-3 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              {featFx.healing > 0 && (
                <p className="text-[12px] font-semibold text-ok mt-0.5">{t('dm.incluyeFeats', { n: featFx.healing })}</p>
              )}
            </div>
          </div>

          {/* Naturaleza (editable; al cambiar actualiza los bonos de stats) */}
          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('pokemon.naturaleza')}</label>
            <div className="relative">
              <select value={nature?.nature_id ?? ''} onChange={e => changeNature(natures.find(n => String(n.nature_id) === e.target.value) || null)}
                className="appearance-none w-full pl-3 pr-8 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50">
                {natures.map(n => (
                  <option key={n.nature_id} value={n.nature_id}>
                    {txt(n, 'nature_name')}{n.nature_effect_increase && n.nature_effect_increase !== '-'
                      ? ` (${n.nature_effect_increase} +${n.nature_effect_increase_value} / ${n.nature_effect_decrease} ${n.nature_effect_decrease_value})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2 pointer-events-none" />
            </div>
          </div>

          <HeldItemDm heldItem={heldItem} heldItemOn={heldItemOn} heldItems={heldItems} setHeldItem={setHeldItem} toggleHeldItem={toggleHeldItem} />

          <StatsYSkills featFx={featFx} setStat={setStat} skillFlagsEff={skillFlagsEff} skillMod={skillMod} skills={skills} statModEff={statModEff} statShown={statShown} toggleSkill={toggleSkill} />

          {/* Pasiva */}
          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('pokemon.pasiva')}</label>
            <button onClick={() => setAbilityPicker(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm border border-separador rounded-xl bg-superficie hover:border-tinte/40 transition-colors text-left">
              <span className={pasiva ? 'font-semibold text-texto' : 'text-texto-2'}>{pasiva ? pasiva.ability_name : t('dm.eligePasiva')}</span>
              <Search size={15} className="text-texto-2 shrink-0" />
            </button>
          </div>

          <MovimientosDm maxMoves={maxMoves} moves={moves} removeMove={removeMove} setMovePicker={setMovePicker} struggle={struggle} />

          {/* Feats */}
          <MasterPokemonFeats feats={feats} setFeats={setFeats} level={level} stats={stats} skills={skills} skillsList={skillsList} maxMovesActual={maxMoves} />

          {error && <p className="text-sm text-peligro font-medium">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
          <button onClick={onClose} disabled={saving} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-2 rounded-lg disabled:opacity-40">{t('comun:acciones.cancelar')}</button>
          <button onClick={save} disabled={saving}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-5 py-2 rounded-lg transition-colors">
            {saving && <PokeballSpinner size={15} />} {t('comun:acciones.guardar')}
          </button>
        </div>
      </div>

      <PopupsMovimientos abilityPicker={abilityPicker} addMove={addMove} movePicker={movePicker} replaceMove={replaceMove} setAbilityPicker={setAbilityPicker} setMovePicker={setMovePicker} setPasiva={setPasiva} />
    </div>
  )
}
