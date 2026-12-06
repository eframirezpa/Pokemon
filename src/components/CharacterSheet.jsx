import Sigla from './ui/Sigla'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { useState, useEffect } from 'react'
import { X, ChevronDown } from 'lucide-react'
import { apiFetch } from '../api'
import { featPrereqStatus, buildPrereqContext } from '../lib/featPrereq'
import { buildProfs, titleCase } from '../lib/profs'
import { hpValues } from '../lib/hp'
import PokeballSpinner from './PokeballSpinner'
import BarraHP from './ui/BarraHP'
import LoadingOverlay from './LoadingOverlay'
import { FEAT_MEDIUM_ARMOR_MASTER, STATS, fmtMod } from '../lib/characterSheet'
import { FichaNarrativa } from './characterSheet/FichaNarrativa'
import DetallesFicha from './characterSheet/DetallesFicha'
import InfoGeneral from './characterSheet/InfoGeneral'
import AtributosYHabilidades from './characterSheet/AtributosYHabilidades'
import { InfoBox, Row } from './characterSheet/FilasFicha'

export default function CharacterSheet({ id, onClose, partyVersion = 0, onChanged, narrativo = false }) {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [showDetalles, setShowDetalles] = useState(false)
  const [showMochila, setShowMochila]   = useState(false)
  const [featInfo, setFeatInfo]         = useState(null) // rasgo cuyo detalle se muestra
  const [pathInfo, setPathInfo] = useState(null)   // ruta cuyo detalle se muestra
  const [specInfo, setSpecInfo]         = useState(null) // especialidad cuyo detalle se muestra

  // Sube para volver a leer la ficha tras un cambio hecho desde una ventana suya
  const [recarga, setRecarga] = useState(0)

  // Carga inicial + re-carga cuando cambia la party (para reflejar cambios en vivo del otro panel)
  useEffect(() => {
    apiFetch(`/personaje/${id}/full`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(prev => prev || null))
      .finally(() => setLoading(false))
  }, [id, partyVersion, recarga])

  // Alterna la disponibilidad de un rasgo extra (optimista + persiste + difunde a la party)
  const toggleFeat = async (feat) => {
    const next = !feat.personaje_feat_is_available
    const apply = (val) => setData(d => d && ({
      ...d,
      extra_feats: (d.extra_feats || []).map(f => f.personaje_feat_id === feat.personaje_feat_id ? { ...f, personaje_feat_is_available: val } : f),
    }))
    apply(next)
    try {
      const res = await apiFetch(`/personaje/${id}/feats/${feat.personaje_feat_id}/available`, { method: 'PATCH', body: JSON.stringify({ is_available: next }) })
      if (!res.ok) throw new Error()
      onChanged?.()
    } catch {
      apply(!next) // revierte si falla
    }
  }

  const stats = data?.stats

  // ¿El feat extra cumple sus prerequisitos? (para omitir sus bonos y marcarlo como deshabilitado)
  const prereqCtx = data ? buildPrereqContext(data) : null
  const featMet = (f) => !prereqCtx || featPrereqStatus(f.prereqs, prereqCtx).met

  // Efectos de los feats extra (personaje_feat_bonus), aplicados SOLO al visualizar (no se persisten).
  // Se omiten los feats cuyos prerequisitos no se cumplen (regla todo-o-nada, re-evaluada al mostrar).
  const featFx = (() => {
    const statAdd = {}, savingProf = new Set(), skillProf = new Set(), skillExpert = new Set(), armorList = []
    let hp = 0, maxDexCap = null
    for (const ef of (data?.extra_feats || [])) {
      if (!featMet(ef)) continue
      // Medium Armor Master: el tope del modificador de DEX de la armadura sube de +2 a +3
      if (Number(ef.feat_id) === FEAT_MEDIUM_ARMOR_MASTER) maxDexCap = 3
      for (const b of (ef.bonos || [])) {
        const type  = (b.type || '').toLowerCase()
        const llave = (b.llave || '').toLowerCase()
        if (type === 'stat') statAdd[llave] = (statAdd[llave] || 0) + (Number(b.value) || 0)
        else if (type === 'skill') { const v = (b.value || '').toLowerCase(); if (v === 'expert') skillExpert.add(llave); else if (v === 'prof') skillProf.add(llave) }
        else if (type === 'saving') savingProf.add(llave)
        else if (type === 'healing') hp += Number(b.value) || 0
      }
      for (const a of (ef.armor_profs || [])) armorList.push(a)
    }
    // Los feats de origen y background no se insertan en personaje_feat, y la
    // creación tampoco aplica sus bonos de 'saving' (solo hornea el healing en
    // personaje_hp y las skills en personaje_skill). Se aplican aquí, igual que
    // el resto: sin prerequisitos, porque origen y background son fijos.
    for (const f of [data?.origin_feat, data?.background_feat]) {
      for (const b of (f?.bonos || [])) {
        if ((b.type || '').toLowerCase() === 'saving') savingProf.add((b.llave || '').toLowerCase())
      }
    }
    return { statAdd, savingProf, skillProf, skillExpert, hp, armorList, maxDexCap }
  })()

  // Tiradas de salvación proficientes, separadas por coma. Se derivan de los
  // booleanos personaje_stats_<stat>_prof (más las que otorgan los feats), la
  // misma condición que marca el check en Atributos: así la fila y los checks
  // no pueden contradecirse. El texto de personaje.saving_throw_prof solo
  // guarda la elegida al crear el personaje, por eso no se usa aquí.
  const savingThrows = STATS
    .filter(([, key]) => stats?.[`personaje_stats_${key}_prof`] || featFx.savingProf.has(key))
    .map(([label]) => label)
    .join(', ')

  // Proficiencias de arma (bonos 'text') y de tipo de armadura (feats + background)
  const profs = buildProfs(data)

  // El feat que otorgan el origen o el background también vive en personaje_feat
  // cuando necesita elecciones (Skilled se inserta así al crear el personaje),
  // pero la hoja ya lo muestra en su fila de "Rasgo origen" / "Rasgo background".
  // Se oculta UNA instancia por cada uno para no listarlo dos veces. Si el feat
  // es repetible y además se tomó con el lápiz, esa segunda copia sí se lista:
  // extra_feats viene ordenado por personaje_feat_id, así que la que se descarta
  // es siempre la de la creación.
  // Ojo: esto solo afecta el listado. Los bonos siguen saliendo de
  // data.extra_feats completo, que es lo que leen featFx y buildProfs.
  const extraFeatsVisibles = (() => {
    const porOcultar = [data?.origin_feat?.feat_id, data?.background_feat?.feat_id]
      .filter(Boolean).map(Number)
    return (data?.extra_feats || []).filter(f => {
      const i = porOcultar.indexOf(Number(f.feat_id))
      if (i === -1) return true
      porOcultar.splice(i, 1)
      return false
    })
  })()

  // Efectos de las especialidades (personaje_specializations_bonus), también solo al visualizar.
  // Se aplican DESPUÉS de los feats (importa para la regla prof → expert).
  const specFx = (() => {
    const statAdd = {}, skillProf = new Set(), skillExpert = new Set()
    let hp = 0
    for (const sp of (data?.specializations || [])) {
      for (const b of (sp.bonos || [])) {
        const type  = (b.type || '').toLowerCase()
        const llave = (b.llave || '').toLowerCase()
        if (type === 'stat') statAdd[llave] = (statAdd[llave] || 0) + (Number(b.value) || 0)
        else if (type === 'skill') { const v = (b.value || '').toLowerCase(); if (v === 'expert' || v === 'exp') skillExpert.add(llave); else if (v === 'prof') skillProf.add(llave) }
        else if (type === 'healing') hp += Number(b.value) || 0
      }
    }
    return { statAdd, skillProf, skillExpert, hp }
  })()

  // Bonos de la ruta (personaje_path_bonus). Se aplican como los de feats:
  // value 'prof' da proficiencia y 'expert' da experticia. Los de target
  // all_pokemon no tocan al entrenador: son para sus Pokémon.
  const pathFx = (() => {
    const skillProf = new Set(), skillExpert = new Set()
    for (const b of (data?.path_bonos || [])) {
      if ((b.type || '').toLowerCase() !== 'skill') continue
      if ((b.target || '').toLowerCase() !== 'trainer') continue
      const llave = (b.llave || '').toLowerCase()
      const v = (b.value || '').toLowerCase()
      if (v === 'expert') skillExpert.add(llave)
      else if (v === 'prof') skillProf.add(llave)
    }
    return { skillProf, skillExpert }
  })()

  // Modificador del ability: FLOOR((base + bonus + feat + especialidad - 10) / 2)
  const abilMod = (key) => {
    if (!stats) return 0
    const final = (stats[`personaje_${key}`] || 0) + (stats[`personaje_${key}_bonus`] || 0)
      + (featFx.statAdd[key] || 0) + (specFx.statAdd[key] || 0)
    return Math.floor((final - 10) / 2)
  }

  // Proficiencia/expertise de una skill: primero los feats extra, luego las especialidades
  const skillFlags = (s) => {
    const name = (s.skill_name || '').toLowerCase()
    let pref = !!s.personaje_skill_pref
    let expert = !!s.personaje_skill_expert
    if (featFx.skillProf.has(name)) pref = true
    if (featFx.skillExpert.has(name)) { if (pref) expert = true; else pref = true }
    if (specFx.skillProf.has(name)) pref = true
    if (specFx.skillExpert.has(name)) { if (pref) expert = true; else pref = true }
    if (pathFx.skillProf.has(name)) pref = true
    if (pathFx.skillExpert.has(name)) { if (pref) expert = true; else pref = true }
    return { pref, expert }
  }

  // Mientras llega la ficha se ve solo la pokébola, no la ventana a medio
  // llenar. `loading` solo sube en la primera carga, así que las re-consultas
  // por partyVersion no la hacen desaparecer.
  if (loading) return <LoadingOverlay label={i18next.t('ficha:CharacterSheet.personaje')} onClose={onClose} z="z-[70]" />

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="animate-hoja bg-fondo text-texto rounded-t-hoja sm:rounded-hoja w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 shrink-0" aria-hidden><span className="w-9 h-[5px] rounded-full bg-texto-2/40" /></div>
        <div className="px-5 pt-2 pb-3 sm:pt-4 border-b border-separador flex items-center justify-between shrink-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="text-[17px] font-bold tracking-[-.02em] text-texto truncate">{data?.nombre_personaje || i18next.t('ficha:CharacterSheet.personaje')}</h3>
            {data && <span className="text-sm font-semibold text-texto-2 shrink-0">{i18next.t('ficha:CharacterSheet.nivel', { v: data.personaje_level ?? 1 })}</span>}
            {/* Los pokelvls solo se ven en la ficha: el panel de combate no los
                lleva, así que en la vista narrativa suben a la cabecera. */}
            {data && narrativo && (
              <span className="text-xs font-semibold text-texto-2 shrink-0">{data.personaje_pokelvls ?? 0} <Sigla de="POKE LVS">{i18next.t('ficha:CharacterSheet.pokeLvs')}</Sigla></span>
            )}
            {data && <span className="text-sm font-bold text-ok shrink-0">{(data.pokedollars_personaje || 0).toLocaleString()} ₽</span>}
          </div>
          <button onClick={onClose} aria-label={i18next.t('ficha:CharacterSheet.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0 ml-2"><X size={16} strokeWidth={2.4} /></button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-texto-2">
            <PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('ficha:CharacterSheet.cargando')}
          </div>
        ) : !data ? (
          <div className="py-20 text-center text-texto-2 text-sm">{i18next.t('ficha:CharacterSheet.noSePudoCargar')}</div>
        ) : narrativo ? (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            <FichaNarrativa data={data} profs={profs} feats={extraFeatsVisibles} featMet={featMet}
              onFeat={setFeatInfo} onPath={setPathInfo} onSpec={setSpecInfo} onToggleFeat={toggleFeat} />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* HP (barra de solo lectura) + AC + Prof */}
            {(() => {
              // Máximo = base guardada (6 + healing de origen/background) + modificador de CON
              // + healing de feats/especialidades (mismo cálculo que el control de combate).
              // El HP actual es un valor absoluto de combate, no se le suman los bonos.
              const { max, cur } = hpValues(data)
              // AC recalculado: armadura + modificador de DEX (con los bonos de feats). Sin armadura → 10 + DEX.
              const ac = (() => {
                const a = data.armor
                if (!a) return 10 + abilMod('dex')
                let v = a.armor_type_base_ac || 0
                if (a.armor_type_uses_dex_modifier === 1) {
                  const dexMod = abilMod('dex')
                  if (a.armor_type_max_dex_modifier != null) {
                    // Medium Armor Master eleva el tope de la armadura (de +2 a +3)
                    const cap = featFx.maxDexCap != null
                      ? Math.max(a.armor_type_max_dex_modifier, featFx.maxDexCap)
                      : a.armor_type_max_dex_modifier
                    v += Math.min(dexMod, cap)
                  } else {
                    v += dexMod
                  }
                }
                if (a.armor_type_ac_bonus != null) v += a.armor_type_ac_bonus
                return v
              })()
              return (
                <div className="space-y-3">
                  {/* Barra de vida + AC / Prof / Init */}
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <div className="flex justify-between text-[12px] font-semibold text-texto-2 mb-1">
                        <span className="uppercase tracking-wide">{i18next.t('ficha:CharacterSheet.hitPoints')}</span>
                        <span className="text-texto tabular-nums">{cur} / {max}</span>
                      </div>
                      <BarraHP valor={cur} max={max} />
                    </div>
                    <InfoBox label="AC"   value={ac} />
                    {/* SR: el rango que puede llevar. Mismo orden que el panel
                        de combate, donde va con PROF y AC. */}
                    <InfoBox label="SR"   value={data.personaje_sr} />
                    <InfoBox label={i18next.t('ficha:CharacterSheet.prof')}
                      value={data.personaje_prof != null ? fmtMod(data.personaje_prof) : '—'}
                      danger={(data.personaje_prof ?? 0) < 0} />
                    <InfoBox label={i18next.t('ficha:CharacterSheet.init')} value={fmtMod(abilMod('dex'))} />
                  </div>

                  {/* EXH / DSTS / DSTF */}
                  <div className="grid grid-cols-3 gap-2">
                    <InfoBox label="EXH"  value={data.personaje_exahust_lvl} />
                    <InfoBox label="DSTS" value={data.personaje_dsts} green />
                    <InfoBox label="DSTF" value={data.personaje_dstf} red />
                  </div>

                  {/* Hit dice / Hit dice pool / Speed / Poke lvs */}
                  <div className="grid grid-cols-4 gap-2">
                    <InfoBox label={i18next.t('ficha:CharacterSheet.hitDice')}      value={data.personaje_hit_dice} />
                    {/* Los disponibles sobre el total, cada uno en su columna */}
                    <InfoBox label={i18next.t('ficha:CharacterSheet.hitDicePool')} value={`${data.personaje_hit_dice_left ?? 0}/${data.hit_dice_pool ?? 0}`} />
                    <InfoBox label={i18next.t('ficha:CharacterSheet.speed')}         value={data.velocidades_ruta
                      ? [`${data.velocidades_ruta.caminar} ft`, ...data.velocidades_ruta.extra.map(([n, v]) => `${n} ${v}`)].join(' · ')
                      : (data.personaje_speed != null ? `${data.personaje_speed} ft` : '')} />
                    <InfoBox label={i18next.t('ficha:CharacterSheet.pokeLvs2')}      value={data.personaje_pokelvls} />
                  </div>

                  {/* Armor Prof: las de los feats (con prereq cumplido) más las que
                      otorga el background. buildProfs ya combina ambas fuentes. */}
                  {profs.armors.size > 0 && (
                    <Row label={i18next.t('ficha:CharacterSheet.armorProf')} value={[...profs.armors].sort().map(titleCase).join(', ')} />
                  )}
                </div>
              )
            })()}

            <AtributosYHabilidades abilMod={abilMod} data={data} featFx={featFx} skillFlags={skillFlags} specFx={specFx} stats={stats} />

            {/* TRAINER PATH: va justo debajo de las habilidades. A la izquierda los
                bonos que ya otorgó, como las proficiencias de feats; el valor es
                el nombre de la ruta, y al pulsarlo se abre su detalle completo. */}
            {data.path && (
              <div className="pt-1 border-t border-separador">
                <div className="flex justify-between gap-3 py-1">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="text-xs font-semibold text-tinte uppercase tracking-wide shrink-0">{i18next.t('ficha:CharacterSheet.trainerPath')}</span>
                    {(data.path_bonos || []).map(b => (
                      <span key={b.id}
                        className={`text-[12px] font-bold rounded px-1.5 py-0.5 border ${
                          (b.value || '').toLowerCase() === 'expert'
                            ? 'text-blue-700 bg-blue-50 border-blue-200'
                            : 'text-ok bg-ok/10 border-ok/30'}`}
                        title={`Nivel ${b.level}${(b.target || '') !== 'trainer' ? ` · ${b.target}` : ''}`}>
                        {b.llave}{(b.value || '').toLowerCase() === 'expert' ? i18next.t('ficha:CharacterSheet.exp') : ''}
                        {(b.target || '') === 'all_pokemon' && <span className="font-normal"> {' '}{i18next.t('ficha:CharacterSheet.pkmn')}</span>}
                      </span>
                    ))}
                  </div>
                  <button onClick={() => setPathInfo(data.path)}
                    className="text-sm text-right text-texto hover:text-tinte underline decoration-dotted decoration-texto-2/50 underline-offset-2 shrink-0 transition-colors">
                    {data.path.path_name}
                  </button>
                </div>
              </div>
            )}

            <InfoGeneral data={data} extraFeatsVisibles={extraFeatsVisibles} featMet={featMet} profs={profs} savingThrows={savingThrows} setFeatInfo={setFeatInfo} setSpecInfo={setSpecInfo} toggleFeat={toggleFeat} />

            {/* Equipo */}
            <div>
              <button
                onClick={() => setShowMochila(o => !o)}
                className="flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-tinte hover:text-tinte transition-colors"
              >
                <ChevronDown size={14} className={`transition-transform ${showMochila ? 'rotate-180' : ''}`} />
                {i18next.t('ficha:CharacterSheet.mochila')}
              </button>
              {showMochila && (
                <div className="mt-1.5">
                  {(data.equipo || []).map((e, i) => (
                    <Row key={i} label={txt(e, 'item_name')} value={`x${e.cantidad}`} />
                  ))}
                </div>
              )}
            </div>

            {/* Detalles narrativos (desplegable) */}
            <div>
              <button
                onClick={() => setShowDetalles(o => !o)}
                className="flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-tinte hover:text-tinte transition-colors"
              >
                <ChevronDown size={14} className={`transition-transform ${showDetalles ? 'rotate-180' : ''}`} />
                {i18next.t('ficha:CharacterSheet.detallesNarrativos')}
              </button>
              {showDetalles && (
                <div className="mt-1.5">
                  {data.personaje_ideales    && <Row label={i18next.t('ficha:CharacterSheet.ideales')}    value={data.personaje_ideales} />}
                  {data.personaje_falencias  && <Row label={i18next.t('ficha:CharacterSheet.falencias')}  value={data.personaje_falencias} />}
                  {data.personaje_conexiones && <Row label={i18next.t('ficha:CharacterSheet.conexiones')} value={data.personaje_conexiones} />}
                  {(data.details || []).map((d, i) => (
                    <Row key={i} label={d.nombre_personaje_detail} value={d.descripcion_personaje_detail} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <DetallesFicha data={data} featInfo={featInfo} pathInfo={pathInfo} setFeatInfo={setFeatInfo} setPathInfo={setPathInfo} setSpecInfo={setSpecInfo} specInfo={specInfo} onRecargar={() => setRecarga(n => n + 1)} />
    </div>
  )
}
