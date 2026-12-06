import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { X, Sword, Shield, FlaskConical } from 'lucide-react'
import { apiFetch } from '../api'
import { featPrereqStatus, buildPrereqContext } from '../lib/featPrereq'
import { buildProfs, titleCase } from '../lib/profs'
import ItemDetailPanel from './ItemDetailPanel'
import PokeballSpinner from './PokeballSpinner'

const FEAT_MEDIUM_ARMOR_MASTER = 33 // sube a +3 el tope del modificador de DEX en la armadura

/* Etiqueta de proficiencia junto al nombre del arma / la armadura */
function ProfTag({ prof }) {
  return prof
    ? <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5 shrink-0">{i18next.t('ficha:Equipamiento.prof')}</span>
    : <span className="text-[12px] font-bold text-texto-2 bg-relleno-2 rounded px-1.5 py-0.5 shrink-0">{i18next.t('ficha:Equipamiento.noProf')}</span>
}

function Bono({ label, value }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <span className="text-[12px] font-bold text-ok bg-ok/15 rounded px-1.5 py-0.5">
      {label}: {value}
    </span>
  )
}

export default function Equipamiento({ personajeId, onClose }) {
  const [weapons, setWeapons] = useState([])       // solo las equipadas (pestaña Equipamiento)
  const [allWeapons, setAllWeapons] = useState([]) // todas las del personaje (pestaña Proficiencias)
  const [armors, setArmors]   = useState([])
  const [propMap, setPropMap] = useState({})
  const [propDetail, setPropDetail] = useState(null) // propiedad seleccionada (tooltip)
  const [dexCapFeat, setDexCapFeat] = useState(false) // tiene Medium Armor Master (tope de DEX +3)
  const [profs, setProfs] = useState(() => buildProfs(null)) // proficiencias de armas / armaduras
  const [tab, setTab] = useState('equipo')
  const [loading, setLoading] = useState(true)
  // Detalle emergente desde los nombres de la pestaña de proficiencias
  const [weaponInfo, setWeaponInfo] = useState(null)   // fila de personaje_weapon
  const [armorCatInfo, setArmorCatInfo] = useState(null) // categoría de armadura
  const [itemInfoId, setItemInfoId] = useState(null)   // id de item para ItemDetailPanel
  const [armorCatalog, setArmorCatalog] = useState([]) // armor_types completo
  const [toolItemIds, setToolItemIds] = useState({})   // nombre de herramienta → item_id

  useEffect(() => {
    Promise.all([
      apiFetch(`/personaje/${personajeId}/weapon`).then(r => r.json()),
      apiFetch(`/personaje/${personajeId}/armor`).then(r => r.json()),
      apiFetch('/weapon-properties?limit=200').then(r => r.json()),
      // Medium Armor Master eleva el tope del modificador de DEX (solo si cumple prerequisitos)
      apiFetch(`/personaje/${personajeId}/full`).then(r => r.json()).then(full => {
        const ctx = buildPrereqContext(full)
        setDexCapFeat((full?.extra_feats || []).some(f =>
          Number(f.feat_id) === FEAT_MEDIUM_ARMOR_MASTER && (!ctx || featPrereqStatus(f.prereqs, ctx).met)))
        setProfs(buildProfs(full))
      }).catch(() => {}),
    ]).then(([w, a, p]) => {
      const listaArmas = Array.isArray(w) ? w : []
      setAllWeapons(listaArmas)
      setWeapons(listaArmas.filter(x => x.personaje_weapon_in_use))
      setArmors((Array.isArray(a) ? a : []).filter(x => x.personaje_armor_in_use))
      const map = {}
      for (const pr of (p.data || [])) map[pr.weapon_property_id] = { name: pr.weapon_property_name, description: pr.weapon_property_description }
      setPropMap(map)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [personajeId])

  // Catálogo de armaduras: para detallar qué armaduras cubre cada categoría proficiente
  useEffect(() => {
    apiFetch('/armor-types?limit=200').then(r => r.json())
      .then(d => setArmorCatalog(Array.isArray(d) ? d : (d.data ?? [])))
      .catch(() => setArmorCatalog([]))
  }, [])

  // Resuelve cada herramienta contra la tabla items. Solo las que existen
  // llevan link; el resto son texto plano (p. ej. un instrumento que no está
  // catalogado como ítem).
  useEffect(() => {
    const nombres = profs.tools.map(t => t.name)
    if (nombres.length === 0) return
    Promise.all(nombres.map(n =>
      apiFetch(`/items?search=${encodeURIComponent(n)}&limit=10`).then(r => r.json())
        .then(d => {
          const lista = Array.isArray(d) ? d : (d.data ?? [])
          const exacto = lista.find(i => (i.item_name || '').toLowerCase().trim() === n.toLowerCase().trim())
          return [n, exacto ? exacto.item_id : null]
        })
        .catch(() => [n, null])
    )).then(pares => setToolItemIds(Object.fromEntries(pares)))
  }, [profs])

  const weaponProps = (w) => [
    w.weapon_type_property_1, w.weapon_type_property_2, w.weapon_type_property_3,
    w.weapon_type_property_4, w.weapon_type_property_5, w.weapon_type_property_6,
  ].filter(Boolean).map(id => propMap[id] || { name: String(id), description: '' })

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-lg max-h-[88vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto">{i18next.t('ficha:Equipamiento.equipamiento')}</h3>
          <button onClick={onClose} aria-label={i18next.t('ficha:Equipamiento.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
        </div>

        {/* Pestañas */}
        {/* Dos pestañas se llaman "Proficiencias": los iconos de la derecha las
            distinguen — armas/armaduras en una, herramientas en la otra. */}
        <div className="flex items-center gap-0.5 px-3 pt-3 border-b border-separador shrink-0">
          {[
            ['equipo', i18next.t('comun:nombres.equipo'), null],
            ['profs',  i18next.t('comun:nombres.proficiencias'), <><Sword size={14} /><Shield size={14} /></>],
            ['tools',  i18next.t('comun:nombres.proficiencias'), <FlaskConical size={14} />],
          ].map(([key, label, icons]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-2 py-2 text-sm font-semibold rounded-t-lg border-b-2 -mb-px transition-colors ${
                tab === key ? 'border-acento text-tinte' : 'border-transparent text-texto-2 hover:text-texto'}`}>
              {label}
              {icons && <span className="flex items-center gap-0.5 shrink-0">{icons}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-texto-2">
            <PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('ficha:Equipamiento.cargando')}
          </div>
        ) : tab === 'tools' ? (
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div className="flex items-center gap-2 mb-2">
              <FlaskConical size={16} className="text-tinte" />
              <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:Equipamiento.herramientasProficientes')}</p>
            </div>
            {profs.tools.length === 0 ? (
              <p className="text-sm text-texto-2 italic">{i18next.t('ficha:Equipamiento.sinProficienciasDeHerramienta')}</p>
            ) : (
              <div className="space-y-1.5">
                {profs.tools.map(t => {
                  const itemId = toolItemIds[t.name] // null si no está catalogada como ítem
                  return (
                    <div key={t.name} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-xl px-3 py-2">
                      <div className="min-w-0">
                        {itemId ? (
                          <button onClick={() => setItemInfoId(itemId)}
                            className="font-bold text-tinte hover:text-tinte hover:underline text-sm truncate text-left max-w-full">
                            {t.name}
                          </button>
                        ) : (
                          <p className="font-bold text-texto text-sm truncate">{t.name}</p>
                        )}
                        {t.source && <p className="text-[12px] text-texto-2 truncate">{t.source}</p>}
                      </div>
                      <ProfTag prof />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : tab === 'profs' ? (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

            {/* Armas con proficiencia */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Sword size={16} className="text-tinte" />
                <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:Equipamiento.armasProficientes')}</p>
              </div>
              {/* Las armas proficientes salen de personaje_weapon, no de los feats:
                  así también aparece la elegida al crear el personaje. */}
              {(() => {
                const profWeapons = allWeapons.filter(w => profs.isWeaponProf(w))
                if (profWeapons.length === 0) {
                  return <p className="text-sm text-texto-2 italic">{i18next.t('ficha:Equipamiento.sinProficienciasDeArma')}</p>
                }
                return (
                  <div className="space-y-1.5">
                    {profWeapons
                      .slice()
                      .sort((a, b) => (a.weapon_type_name || '').localeCompare(b.weapon_type_name || ''))
                      .map(w => (
                        <div key={w.id_personaje_weapon} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-xl px-3 py-2">
                          <button onClick={() => setWeaponInfo(w)}
                            className="font-bold text-tinte hover:text-tinte hover:underline text-sm truncate text-left min-w-0">
                            {w.weapon_type_name}
                          </button>
                          <ProfTag prof />
                        </div>
                      ))}
                  </div>
                )
              })()}
            </div>

            {/* Tipos de armadura con proficiencia */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Shield size={16} className="text-tinte" />
                <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:Equipamiento.tiposDeArmaduraProficientes')}</p>
              </div>
              {profs.armors.size === 0 ? (
                <p className="text-sm text-texto-2 italic">{i18next.t('ficha:Equipamiento.sinProficienciasDeArmadura')}</p>
              ) : (
                <div className="space-y-1.5">
                  {[...profs.armors].sort().map(a => (
                    <div key={a} className="flex items-center justify-between gap-2 bg-superficie border border-separador rounded-xl px-3 py-2">
                      <button onClick={() => setArmorCatInfo(a)}
                        className="font-bold text-tinte hover:text-tinte hover:underline text-sm truncate text-left min-w-0">
                        {titleCase(a)}
                      </button>
                      <ProfTag prof />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

            {/* Armas */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Sword size={16} className="text-tinte" />
                <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:Equipamiento.armasEquipadas')}</p>
              </div>
              {weapons.length === 0 ? (
                <p className="text-sm text-texto-2 italic">{i18next.t('ficha:Equipamiento.ningunaArmaEquipada')}</p>
              ) : (
                <div className="space-y-3">
                  {weapons.map(w => (
                    <div key={w.id_personaje_weapon} className="bg-superficie border border-separador rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-texto text-sm truncate">{w.weapon_type_name}</span>
                          <ProfTag prof={profs.isWeaponProf(w)} />
                        </div>
                        <span className="text-[10px] font-bold text-texto-2 uppercase shrink-0">{w.weapon_type_dnd_category}</span>
                      </div>
                      {w.weapon_type_description && (
                        <p className="text-xs text-texto-2 leading-relaxed mt-1">{txt(w, 'weapon_type_description')}</p>
                      )}
                      <div className="flex flex-wrap gap-1 mt-2">
                        <Bono label={i18next.t('ficha:Equipamiento.dano')} value={[w.weapon_type_damage_dice, w.weapon_type_damage_type].filter(Boolean).join(' ')} />
                        <Bono label={i18next.t('ficha:Equipamiento.rango')} value={w.weapon_type_range} />
                        <Bono label={i18next.t('ficha:Equipamiento.uso')} value={w.weapon_type_hand_use} />
                        {weaponProps(w).map((p, i) => (
                          <button key={i} onClick={() => setPropDetail(p)}
                            className="text-[12px] font-bold text-texto-2 bg-relleno-2 rounded px-1.5 py-0.5 hover:bg-elevada transition-colors"
                            title={i18next.t('ficha:Equipamiento.verDescripcion')}>
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Armaduras */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Shield size={16} className="text-tinte" />
                <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:Equipamiento.armadurasEquipadas')}</p>
              </div>
              {armors.length === 0 ? (
                <p className="text-sm text-texto-2 italic">{i18next.t('ficha:Equipamiento.ningunaArmaduraEquipada')}</p>
              ) : (
                <div className="space-y-3">
                  {armors.map(a => (
                    <div key={a.id_personaje_armor} className="bg-superficie border border-separador rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-texto text-sm truncate">{a.armor_type_name}</span>
                          <ProfTag prof={profs.isArmorProf(a.armor_type_category)} />
                        </div>
                        <span className="text-[10px] font-bold text-texto-2 uppercase shrink-0">{a.armor_type_category}</span>
                      </div>
                      {a.armor_type_description && (
                        <p className="text-xs text-texto-2 leading-relaxed mt-1">{txt(a, 'armor_type_description')}</p>
                      )}
                      <div className="flex flex-wrap gap-1 mt-2">
                        <Bono label={i18next.t('ficha:Equipamiento.acBase')} value={a.armor_type_base_ac} />
                        {a.armor_type_uses_dex_modifier === 1 && (() => {
                          const base = a.armor_type_max_dex_modifier
                          // Medium Armor Master sube el tope de la armadura (de +2 a +3)
                          const cap  = base != null && dexCapFeat ? Math.max(base, 3) : base
                          const up   = cap !== base
                          return (
                            <span className={`text-[12px] font-bold rounded px-1.5 py-0.5 ${
                              up ? 'text-blue-800 bg-blue-100 border border-blue-300' : 'text-ok bg-ok/15'}`}
                              title={up ? i18next.t('ficha:Equipamiento.mediumArmorMasterEl') : undefined}>
                              + DEX{cap != null ? i18next.t('ficha:Equipamiento.max', { cap }) : ''}{up ? i18next.t('ficha:Equipamiento.mediumArmorMaster') : ''}
                            </span>
                          )
                        })()}
                        <Bono label={i18next.t('ficha:Equipamiento.bonoAc')} value={a.armor_type_ac_bonus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tooltip: descripción de la propiedad del arma */}
      {propDetail && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setPropDetail(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <h4 className="font-bold text-texto text-sm">{propDetail.name}</h4>
              <button onClick={() => setPropDetail(null)} aria-label={i18next.t('ficha:Equipamiento.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-texto-2 leading-relaxed">{propDetail.description || i18next.t('ficha:Equipamiento.sinDescripcion')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Detalle del arma (los datos ya vienen en la fila, no hace falta consultar) */}
      {weaponInfo && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setWeaponInfo(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2 shrink-0">
              <h4 className="font-bold text-texto text-sm truncate">{weaponInfo.weapon_type_name}</h4>
              <button onClick={() => setWeaponInfo(null)} aria-label={i18next.t('ficha:Equipamiento.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 py-3 overflow-y-auto space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <Bono label={i18next.t('ficha:Equipamiento.dano')}  value={[weaponInfo.weapon_type_damage_dice, weaponInfo.weapon_type_damage_type].filter(Boolean).join(' ')} />
                <Bono label={i18next.t('ficha:Equipamiento.rango')} value={weaponInfo.weapon_type_range} />
                <Bono label={i18next.t('ficha:Equipamiento.manos')} value={weaponInfo.weapon_type_hand_use} />
                <Bono label={i18next.t('ficha:Equipamiento.peso')}  value={weaponInfo.weapon_type_weight_lb} />
              </div>
              {weaponProps(weaponInfo).length > 0 && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-texto-2 mb-1">{i18next.t('ficha:Equipamiento.propiedades')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {weaponProps(weaponInfo).map((p, i) => (
                      <span key={i} className="text-[12px] font-bold text-texto bg-relleno border border-separador rounded px-1.5 py-0.5">{p.name}</span>
                    ))}
                  </div>
                </div>
              )}
              {weaponInfo.weapon_type_description && (
                <p className="text-xs text-texto-2 leading-relaxed">{txt(weaponInfo, 'weapon_type_description')}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detalle de una categoría de armadura: qué armaduras cubre y sus valores */}
      {armorCatInfo && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setArmorCatInfo(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2 shrink-0">
              <h4 className="font-bold text-texto text-sm truncate">{titleCase(armorCatInfo)}</h4>
              <button onClick={() => setArmorCatInfo(null)} aria-label={i18next.t('ficha:Equipamiento.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 py-3 overflow-y-auto space-y-2">
              {(() => {
                const lista = armorCatalog.filter(a =>
                  (a.armor_type_category || '').toLowerCase().trim() === String(armorCatInfo).toLowerCase().trim())
                if (lista.length === 0) {
                  return <p className="text-xs text-texto-2 italic">{i18next.t('ficha:Equipamiento.sinArmadurasDeEsta')}</p>
                }
                return lista.map(a => (
                  <div key={a.armor_type_id} className="border border-separador rounded-xl p-2.5">
                    <p className="font-bold text-texto text-sm">{a.armor_type_name}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      <Bono label={i18next.t('ficha:Equipamiento.acBase')} value={a.armor_type_base_ac} />
                      {a.armor_type_uses_dex_modifier === 1 && (
                        <Bono label="DEX" value={a.armor_type_max_dex_modifier != null ? `máx +${a.armor_type_max_dex_modifier}` : 'sí'} />
                      )}
                      <Bono label={i18next.t('ficha:Equipamiento.bonoAc')} value={a.armor_type_ac_bonus} />
                    </div>
                    {a.armor_type_description && (
                      <p className="text-xs text-texto-2 leading-relaxed mt-1">{txt(a, 'armor_type_description')}</p>
                    )}
                  </div>
                ))
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Detalle del ítem de una herramienta catalogada */}
      {itemInfoId && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setItemInfoId(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <ItemDetailPanel id={itemInfoId} onClose={() => setItemInfoId(null)} />
          </div>
        </div>
      )}
    </div>
  )
}
