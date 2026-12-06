import { useState, useEffect } from 'react'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { X, Search, Plus, Trash2 } from 'lucide-react'
import { apiFetch } from '../api'
import { featPrereqStatus } from '../lib/featPrereq'
import { ResolvedBonusBadges } from './featBonoBadges'
import FeatInfoModal from './FeatInfoModal'
import { analyzeAbility, analyzeElement, analyzeKnownMoves, analyzeSkill, analyzeStat, analyzeTerrain, analyzeTerrainSelect, bonusList, displayBonos, lower, previewBonos } from '../lib/masterPokemonFeats'
import { ConfirmFeat } from './masterPokemon/ConfirmFeat'

/* Sección de feats (tipo Pokemon) del creador/editor de Pokémon del master */
// `tipos` decide qué feats se ofrecen. Por defecto los del Pokémon, que es de
// donde viene este componente; el ASI del entrenador le pasa 'Origin,General'.
export default function MasterPokemonFeats({ feats, setFeats, level, stats, skills, skillsList,
  maxFeats = Infinity, ownedFeatIds = [], movePool = [], learnedMoves = [], hiddenAbilities = [],
  tipos = 'Pokemon', maxMovesActual = null, elementosExcluidos = [] }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [catalog, setCatalog] = useState([])
  const [search, setSearch]   = useState('')
  const [confirm, setConfirm] = useState(null)
  const [info, setInfo]       = useState(null)

  useEffect(() => {
    apiFetch(`/feats?type=${encodeURIComponent(tipos)}&limit=200`).then(r => r.json())
      .then(d => setCatalog(d.data ?? [])).catch(() => setCatalog([]))
  }, [tipos])

  // Skills en los que el Pokémon ya es proficiente (para colorear el picker como el lápiz)
  const proficientNames = new Set()
  for (const s of (skills || [])) if (s.pref || s.expert) proficientNames.add(lower(s.skill_name))

  // Tipos de Elemental Adept ya elegidos: los que vengan explícitos (la
  // ventana de subida de nivel, que guarda las tomas anteriores aparte) MÁS
  // los que ya estén entre los `feats` de esta misma pantalla -el
  // creador/editor del master no separa "antes" de "ahora", todo vive en el
  // mismo arreglo-. Son VARIOS, no uno solo: con dos o más Elemental Adept ya
  // agregados en esta misma ventana, cada uno aporta el suyo.
  const elementosYaElegidos = [
    ...elementosExcluidos,
    ...feats.flatMap(f => (f.bonos || []).filter(x => lower(x.type) === 'element').map(x => x.value)),
  ].filter(Boolean)

  // Un feat repetible puede llegar a su tope y entonces ya no aporta nada:
  // tomarlo sería tirar la mejora del nivel. Extra Move dice en el catálogo que
  // el límite son 6 movimientos, así que al llegar ahí deja de ofrecerse.
  const topeAlcanzado = (f) => {
    if (maxMovesActual == null) return null
    for (const b of (f.feat_bonuses || [])) {
      if (lower(b.type) !== 'known_moves') continue
      const tope = parseInt(b.limit, 10)
      if (Number.isFinite(tope) && maxMovesActual >= tope) {
        return i18next.t('sala:MasterPokemonFeats.yaLlegaAMovimientos', { tope })
      }
    }
    return null
  }

  const prereqCtx = { level, statTotal: k => Number(stats?.[k]) || 0, armorProfs: new Set() }
  const featStatus = (f) => featPrereqStatus(
    (f.feat_bonuses || []).filter(b => b.prereq).map(b => ({ prereq: b.prereq, valor: b.prereqValor })), prereqCtx)

  // Ya tomados: los elegidos en esta ventana más los que el Pokémon tiene guardados
  const added = new Set([...feats.map(f => f.feat_id), ...ownedFeatIds])
  // Los Epic Boon van primero: son lo excepcional del nivel 19 y quedarían
  // enterrados entre decenas de Origin y General ordenados por nombre.
  const esBoon = (f) => lower(f.feat_type).trim() === 'epic boon'
  const available = catalog
    .filter(f => Number(f.feat_is_repeatable) === 1 || !added.has(f.feat_id))
    .filter(f => !search || f.feat_name?.toLowerCase().includes(search.toLowerCase()))
    .slice()
    .sort((a, b) => (esBoon(b) ? 1 : 0) - (esBoon(a) ? 1 : 0))

  const openAdd = (feat) => {
    const bonos = bonusList(feat)
    const needsChoice = bonos.some(b => analyzeStat(b)?.mode === 'choose' || analyzeSkill(b)?.mode === 'choose'
      || analyzeTerrain(b) || analyzeTerrainSelect(b) || analyzeElement(b) || analyzeKnownMoves(b) || analyzeAbility(b))
    if (needsChoice) { setConfirm(feat); return }
    addFeat(feat, bonos.map(b => {
      const st = analyzeStat(b); const sk = analyzeSkill(b)
      if (st) return { type: 'stat', llave: st.llave, value: String(st.value) }
      if (sk) return { type: 'skill', llave: sk.llave, value: sk.kind }
      return { type: b.type, llave: b.llave, value: b.valor }
    }))
  }
  const addFeat = (feat, bonos) => {
    setFeats(list => [...list, { key: `${feat.feat_id}-${Date.now()}`, feat_id: feat.feat_id, feat_name: feat.feat_name, feat_bonuses: feat.feat_bonuses, bonos }])
    setConfirm(null)
  }
  const removeFeat = (key) => setFeats(list => list.filter(f => f.key !== key))

  return (
    <div>
      <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{i18next.t('sala:MasterPokemonFeats.feats')}</label>

      {/* 1. Feats agregados (arriba) */}
      {feats.length > 0 && (
        <div className="space-y-1.5 mb-3">
          {feats.map((f, i) => (
            <div key={f.key} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-lg px-3 py-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <span className="text-sm font-semibold text-texto truncate">
                  <span className="text-texto-2 font-normal mr-1.5">{t('dm.feats.rasgo', { n: i + 1 })}</span>{f.feat_name}
                </span>
                <ResolvedBonusBadges bonos={displayBonos(f.bonos, level)} />
              </div>
              <button onClick={() => removeFeat(f.key)} title={t('quitar')} className="shrink-0 text-texto-2 hover:text-tinte"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}

      {/* Panel para agregar (oculto al alcanzar el máximo de feats) */}
      {feats.length < maxFeats && (
      <><div className="relative mb-2">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('dm.feats.buscar')}
          className="w-full pl-8 pr-7 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        {search && <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2"><X size={13} /></button>}
      </div>
      <div className="border border-separador rounded-xl divide-y divide-separador max-h-48 overflow-y-auto">
        {available.length === 0 ? (
          <p className="text-xs text-texto-2 italic px-3 py-3">{t('dm.feats.vacio')}</p>
        ) : available.map(f => {
          const tope = topeAlcanzado(f)
          const prereq = featStatus(f)
          const status = tope ? { met: false, reason: tope } : prereq
          const boon = esBoon(f)
          return (
            <div key={f.feat_id} className={`flex items-center justify-between gap-2 px-3 py-2 ${
              boon ? 'bg-ok/10 hover:bg-ok/15' : 'hover:bg-relleno'}`}>
              <button onClick={() => setInfo(f)} title={t('verDetalle')}
                className="text-left min-w-0 flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-medium text-texto truncate underline decoration-dotted decoration-gray-300 underline-offset-2 hover:text-tinte">{f.feat_name}</span>
                {boon && (
                  <span className="text-[12px] font-bold text-green-800 bg-ok/15 border border-ok/40 rounded px-1 shrink-0">
                    {i18next.t('sala:MasterPokemonFeats.epicBoon')}
                  </span>
                )}
                <ResolvedBonusBadges bonos={displayBonos(previewBonos(f), level)} />
                {!status.met && <span className="text-[12px] font-bold text-peligro bg-peligro/10 border border-peligro/30 rounded px-1 shrink-0">{status.reason}</span>}
              </button>
              <button onClick={() => openAdd(f)} disabled={!status.met}
                title={status.met ? undefined : status.reason}
                className="shrink-0 flex items-center gap-1 text-xs font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1 rounded-md transition-colors">
                <Plus size={13} /> {t('comun:acciones.agregar')}
              </button>
            </div>
          )
        })}
      </div></>
      )}

      {confirm && (
        <ConfirmFeat feat={confirm} skillsList={skillsList} proficientNames={proficientNames} level={level}
          movePool={movePool} learnedMoves={learnedMoves} hiddenAbilities={hiddenAbilities} elementosExcluidos={elementosYaElegidos}
          onCancel={() => setConfirm(null)} onConfirm={(bonos) => addFeat(confirm, bonos)} />
      )}
      {info && <FeatInfoModal feat={info} theme="light" onClose={() => setInfo(null)} />}
    </div>
  )
}
