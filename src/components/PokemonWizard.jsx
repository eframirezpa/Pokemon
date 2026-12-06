import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { X, ChevronLeft, Venus, Mars } from 'lucide-react'
import PokemonList from '../pages/PokemonList'
import { apiFetch } from '../api'
import { claveMove } from '../lib/moveName'
import { DEFAULT_BOND, MAX_MOVES, STAT_FIELDS, STEPS, STRUGGLE_ID, fmtMod, nonHiddenAbilities, splitList } from '../lib/pokemonWizard'
import { IniRow, MoveRow, NatureBadges, NatureSelect } from './pokemonWizard/FilasAsistente'
import PasoConfirmacion from './pokemonWizard/PasoConfirmacion'

export default function PokemonWizard({ personajeId, onClose, onCreated }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [pokemon, setPokemon] = useState(null)
  const [apodo, setApodo] = useState('')
  const [genero, setGenero] = useState('N')
  const [nature, setNature] = useState(null)
  const [natures, setNatures] = useState([])
  const [movesMap, setMovesMap] = useState({}) // name → move
  const [struggle, setStruggle] = useState(null)
  const [selectedMoves, setSelectedMoves] = useState([]) // ids (aparte de Struggle)
  const [skillsList, setSkillsList] = useState([])
  const [shiny, setShiny] = useState(false)
  const [abilities, setAbilities] = useState({}) // id → ability (name/desc)
  const [pasiva, setPasiva] = useState(null)     // ability id seleccionada
  const [bond, setBond] = useState(null)         // vínculo por defecto (Neutral)
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isLast = step === STEPS.length - 1

  const handleSubmit = async () => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const move_ids = [struggle?.move_id, ...selectedMoves].filter(Boolean)
      const res = await apiFetch(`/personaje/${personajeId}/pokemon`, {
        method: 'POST',
        body: JSON.stringify({
          id_pokemon: pokemon.pokemon_id,
          apodo: apodo || pokemon.pokemon_name,
          genero,
          id_nature: nature?.nature_id ?? null,
          id_bond: DEFAULT_BOND,
          move_ids,
          is_shiny: shiny,
          id_abilitie: pasiva,
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || t('pokemon.errorAgregar'))
      }
      onCreated?.()
    } catch (e) {
      setError(e.message || t('pokemon.errorAgregar'))
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    apiFetch('/natures?limit=100')
      .then(r => r.json())
      .then(d => setNatures(Array.isArray(d) ? d : (Array.isArray(d.data) ? d.data : [])))
      .catch(() => {})
    apiFetch('/moves?limit=1000')
      .then(r => r.json())
      .then(d => {
        const list = Array.isArray(d.data) ? d.data : []
        const map = {}
        for (const m of list) map[claveMove(m.move_name)] = m
        setMovesMap(map)
        setStruggle(list.find(m => m.move_id === STRUGGLE_ID) || null)
      })
      .catch(() => {})
    apiFetch('/skills')
      .then(r => r.json())
      .then(d => setSkillsList(Array.isArray(d) ? d : (Array.isArray(d.data) ? d.data : [])))
      .catch(() => {})
    apiFetch(`/bonds/${DEFAULT_BOND}`)
      .then(r => r.json())
      .then(d => setBond(d && d.bond_id ? d : null))
      .catch(() => {})
  }, [])

  // Al elegir el Pokémon: cargar sus habilidades pasivas (no ocultas) y seleccionar la primera
  useEffect(() => {
    const ids = nonHiddenAbilities(pokemon)
    if (ids.length === 0) { setPasiva(null); return }
    setPasiva(ids[0])
    Promise.all(ids.map(aid => apiFetch(`/abilities/${aid}`).then(r => r.json())))
      .then(res => { const m = {}; res.forEach(a => { if (a && a.ability_id) m[a.ability_id] = a }); setAbilities(m) })
      .catch(() => {})
     
  }, [pokemon])

  const toggleMove = (m) => {
    setSelectedMoves(prev => {
      if (prev.includes(m.move_id)) return prev.filter(x => x !== m.move_id)
      if (prev.length >= MAX_MOVES) return prev
      return [...prev, m.move_id]
    })
  }

  // Antes de nada: seleccionar el Pokémon desde la pokédex (starters)
  if (!pokemon) {
    return (
      <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 animate-velo"
        onClick={e => { if (e.target === e.currentTarget) onClose() }}>
        <div className="animate-hoja relative bg-fondo rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-5xl h-[94dvh] sm:h-[85vh] flex flex-col shadow-hoja">
          <button onClick={onClose}
            aria-label={t('comun:acciones.cerrar')} className="absolute top-3 right-3 z-20 w-[30px] h-[30px] grid place-items-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2">
            <X size={18} />
          </button>
          <PokemonList title={t('pokemon.elige')} starter onChoose={(pk) => {
            setPokemon(pk)
            setApodo(pk.pokemon_name || '')
            const [f, m] = (pk.pokemon_gender || '0:0').split(':').map(Number)
            setGenero(f > 0 ? 'F' : (m > 0 ? 'M' : 'N'))
          }} />
        </div>
      </div>
    )
  }

  const sprite = pokemon.pokemon_media_sprite || pokemon.pokemon_media_main

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 animate-velo">
      <div className="animate-hoja bg-fondo text-texto rounded-t-hoja sm:rounded-hoja w-full max-w-2xl h-[94dvh] sm:h-[85vh] flex flex-col shadow-hoja overflow-hidden">

        {/* Header + progreso */}
        <div className="px-5 py-4 border-b border-separador shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-bold text-texto shrink-0">{t('pokemon.titulo')}</h2>
              {sprite && <img src={sprite} alt={pokemon.pokemon_name} className="w-8 h-8 object-contain shrink-0" />}
              <span className="text-sm font-semibold text-texto-2 truncate">
                {step === 0 ? (
                  pokemon.pokemon_name
                ) : (
                  <>{apodo || pokemon.pokemon_name} <span className="text-texto-2 font-normal">({pokemon.pokemon_name})</span></>
                )}
              </span>
              {nature && (
                <span className="flex items-center gap-1 shrink-0">
                  <span className="text-xs font-semibold text-texto-2">{txt(nature, 'nature_name')}</span>
                  <NatureBadges n={nature} />
                </span>
              )}
            </div>
            <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0"><X size={16} strokeWidth={2.4} /></button>
          </div>
          <div className="flex items-center gap-2">
            {STEPS.map((clave, i) => (
              <div key={clave} className="flex-1">
                <div className={`h-1 rounded-full transition-colors ${i <= step ? 'bg-acento' : 'bg-relleno-2'}`} />
                <p className={`hidden sm:block text-[12px] mt-1 font-medium truncate ${i === step ? 'text-tinte' : 'text-texto-2'}`}>
                  {i + 1}. {t(`pokemon.pasos.${clave}`)}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-texto-2 mt-1.5">{t('paso', { n: step + 1, total: STEPS.length })}<span className="sm:hidden"> · <span className="font-semibold text-tinte">{t(`pokemon.pasos.${STEPS[step]}`)}</span></span></p>
        </div>

        {/* Contenido del paso */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {step === 0 && (() => {
            const [f, m] = (pokemon.pokemon_gender || '0:0').split(':').map(Number)
            const genderOptions = []
            if (f > 0) genderOptions.push({ value: 'F', label: t('pokemon.hembra'), Icon: Venus, on: 'bg-pink-500 border-pink-500', off: 'text-pink-500' })
            if (m > 0) genderOptions.push({ value: 'M', label: t('pokemon.macho'), Icon: Mars, on: 'bg-blue-500 border-blue-500', off: 'text-blue-500' })
            return (
              <div className="py-6 max-w-md mx-auto">
                <label className="block text-sm font-semibold text-texto mb-1">{t('pokemon.nombre')}</label>
                <p className="text-xs text-texto-2 mb-2">{t('pokemon.ayudaNombre')}</p>
                <input
                  value={apodo}
                  onChange={e => setApodo(e.target.value)}
                  placeholder={pokemon.pokemon_name}
                  autoFocus
                  className="w-full px-4 py-2.5 text-sm text-texto border border-separador rounded-xl bg-superficie
                             focus:outline-none focus:ring-2 focus:ring-tinte/50"
                />

                <label className="block text-sm font-semibold text-texto mb-2 mt-5">{t('pokemon.genero')}</label>
                {genderOptions.length === 0 ? (
                  <p className="text-sm text-texto-2 italic">{t('pokemon.sinGenero')}</p>
                ) : (
                  <div className="flex gap-3">
                    {genderOptions.map(o => {
                      const sel = genero === o.value
                      return (
                        <button key={o.value} onClick={() => setGenero(o.value)}
                          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-colors ${
                            sel ? `${o.on} text-white` : `border-separador ${o.off} hover:border-separador bg-superficie`}`}>
                          <o.Icon size={22} strokeWidth={2.5} />
                          {o.label}
                        </button>
                      )
                    })}
                  </div>
                )}

                <label className="block text-sm font-semibold text-texto mb-2 mt-5">{t('pokemon.naturaleza')}</label>
                <NatureSelect natures={natures} value={nature} onChange={setNature} />
              </div>
            )
          })()}
          {step === 1 && (
            <div className="max-w-md mx-auto py-2">
              <p className="text-xs text-texto-2 text-center mb-4">{t('pokemon.ayudaStats')}</p>
              <div className="space-y-2">
                {STAT_FIELDS.map(f => {
                  const val = pokemon[`pokemon_${f.key}`] ?? 10
                  const mod = Math.floor((val - 10) / 2)
                  return (
                    <div key={f.key} className="flex items-center justify-between gap-3 bg-superficie border border-separador rounded-xl px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-bold text-texto">{f.label}</span>
                          <span className="text-sm font-semibold text-texto-2">{f.name}</span>
                        </div>
                        <p className="text-[12px] text-texto-2 leading-snug mt-0.5">{t(`stats.${f.label}`)}</p>
                      </div>
                      <div className="flex flex-col items-center shrink-0 w-12">
                        <span className="text-lg font-black text-texto leading-none">{val}</span>
                        <span className={`text-[12px] font-bold ${mod < 0 ? 'text-tinte' : 'text-ok'}`}>{fmtMod(mod)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {step === 2 && (() => {
            const competencias = (pokemon.pokemon_proficient_skills || '')
              .split(',').map(s => s.trim()).filter(Boolean)
            return (
              <div className="max-w-md mx-auto py-2 space-y-2">
                <IniRow label={t('pokemon.nivel')} value={pokemon.pokemon_min_level ?? 1} />
                <IniRow label={i18next.t('modales:PokemonWizard.hitDice')}      value={pokemon.pokemon_hit_dice} />
                <IniRow label={i18next.t('modales:PokemonWizard.hitPoints')}    value={pokemon.pokemon_hit_points} />
                <IniRow label={i18next.t('modales:PokemonWizard.armorClass')}   value={pokemon.pokemon_armor_class} />
                <IniRow label={i18next.t('modales:PokemonWizard.savingThrows')} value={pokemon.pokemon_saving_throws} />

                <div className="pt-2">
                  <p className="text-xs font-bold text-texto uppercase tracking-wide">{t('pokemon.competencias')}</p>
                  <p className="text-[12px] text-texto-2 mb-2">{t('pokemon.ayudaCompetencias')}</p>
                  {competencias.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {competencias.map((s, i) => (
                        <span key={i} className="text-[12px] font-bold text-ok bg-ok/15 rounded px-1.5 py-0.5">{s}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-texto-2 italic">{t('pokemon.sinCompetencias')}</p>
                  )}
                </div>
              </div>
            )
          })()}
          {step === 3 && (() => {
            const nombres = splitList(pokemon.pokemon_moves_start)
            const seen = new Set()
            const moves = nombres
              .map(n => movesMap[claveMove(n)])
              .filter(m => m && m.move_id !== STRUGGLE_ID && !seen.has(m.move_id) && seen.add(m.move_id))
            return (
              <div className="max-w-lg mx-auto py-2">
                <p className="text-xs text-texto-2 text-center mb-3">
                  {t('pokemon.eligeMovimientos', { max: MAX_MOVES })} <span className="font-semibold text-texto">{selectedMoves.length}/{MAX_MOVES}</span>
                </p>
                <div className="space-y-1.5">
                  {struggle && <MoveRow m={struggle} selected disabled />}
                  {moves.map(m => (
                    <MoveRow key={m.move_id} m={m}
                      selected={selectedMoves.includes(m.move_id)}
                      onClick={() => toggleMove(m)} />
                  ))}
                  {moves.length === 0 && <p className="text-sm text-texto-2 italic text-center py-6">{t('pokemon.sinMovimientos')}</p>}
                </div>
              </div>
            )
          })()}
          {step === 4 && (() => {
            const ids = nonHiddenAbilities(pokemon)
            return (
              <div className="max-w-lg mx-auto py-2">
                <p className="text-xs text-texto-2 text-center mb-3">{t('pokemon.eligePasiva')}</p>
                <div className="space-y-2">
                  {ids.map(aid => {
                    const ab = abilities[aid]
                    const selected = pasiva === aid
                    return (
                      <button key={aid} type="button" onClick={() => setPasiva(aid)}
                        className={`w-full text-left rounded-xl border px-3 py-2 transition-colors ${
                          selected ? 'bg-ok/15 border-ok/40' : 'border-separador hover:border-separador bg-superficie'}`}>
                        <span className="text-sm font-bold text-texto">{ab ? ab.ability_name : `#${aid}`}</span>
                        {ab?.ability_description && <p className="text-xs text-texto-2 leading-relaxed mt-0.5">{txt(ab, 'ability_description')}</p>}
                      </button>
                    )
                  })}
                  {ids.length === 0 && <p className="text-sm text-texto-2 italic text-center py-6">{t('pokemon.sinPasivas')}</p>}
                </div>
              </div>
            )
          })()}
          <PasoConfirmacion abilities={abilities} apodo={apodo} bond={bond} genero={genero} movesMap={movesMap} nature={nature} pasiva={pasiva} pokemon={pokemon} selectedMoves={selectedMoves} setShiny={setShiny} shiny={shiny} skillsList={skillsList} sprite={sprite} step={step} struggle={struggle} />
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-separador shrink-0 flex items-center justify-between">
          <button
            onClick={() => step === 0 ? onClose() : setStep(s => s - 1)}
            className="flex items-center gap-0.5 text-[15px] text-tinte hover:opacity-75 -ml-2 px-2 h-10 transition-opacity"
          >
            <ChevronLeft size={15} /> {step === 0 ? t('comun:acciones.cancelar') : t('atras')}
          </button>

          {isLast ? (
            <div className="flex items-center gap-3">
              {error && <span className="text-xs text-peligro font-medium">{error}</span>}
              <button
                onClick={handleSubmit}
                disabled={saving}
                className="bg-acento hover:bg-acento-hover disabled:opacity-60 text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors"
              >
                {saving ? t('pokemon.agregando') : t('pokemon.titulo')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {step === 0 && !nature && <span className="text-xs text-aviso font-medium">{t('pokemon.eligeNaturaleza')}</span>}
              <button
                onClick={() => setStep(s => s + 1)}
                disabled={step === 0 && !nature}
                className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-acento text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors"
              >
                {t('siguiente')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
