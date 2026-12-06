// Pasos de origen y background del asistente del entrenador, con sus ventanas de elección.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown } from 'lucide-react'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'
import { cap } from '../../lib/characterWizard'

function FeatBonusBadges({ bonuses, isSel, selectedSkills = [] }) {
  let anyIdx = 0
  return (bonuses || []).map((b, i) => {
    const type = (b.type || '').toLowerCase()
    if (type === 'healing') {
      return (
        <span key={i} className="text-[12px] font-bold text-ok bg-ok/10 border border-ok/30 rounded-md px-1.5 py-0.5">
          {(b.llave || '').toUpperCase()} +{b.valor}
        </span>
      )
    }
    if (type === 'skill') {
      const isAny = (b.llave || '').toLowerCase() === 'any'
      let skillName
      if (isAny) { skillName = isSel ? selectedSkills[anyIdx] : null; anyIdx++ }
      else skillName = b.llave
      return (
        <span key={i} className="inline-flex items-center gap-1">
          <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:PasosOrigen.profIn')}</span>
          <span className="text-[12px] font-semibold text-texto">{skillName ? cap(skillName) : i18next.t('wizard:elegir')}</span>
        </span>
      )
    }
    return null
  })
}

/* ── Paso 1: selección de origen (acordeón) ── */
export function OriginStep({ selected, selectedSkills, onSelect }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [origins, setOrigins] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [openId,  setOpenId]  = useState(null)
  const [intento, setIntento] = useState(0)

  // Mismo motivo que en BackgroundStep: sin origin_feat_id no se sabe qué
  // otorga el origen, y el fallo se disfrazaría de funcionalidad rota.
  useEffect(() => {
    let vivo = true
    apiFetch('/origins/character-creation')
      .then(r => { if (!r.ok) throw new Error(i18next.t('wizard:servidorRespondio', { status: r.status })); return r.json() })
      .then(d => { if (vivo) setOrigins(Array.isArray(d) ? d : []) })
      .catch(e => { if (vivo) { setOrigins([]); setLoadError(e.message || i18next.t('wizard:personaje.origen.errorCarga')) } })
      .finally(() => { if (vivo) setLoading(false) })
    return () => { vivo = false }
  }, [intento])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-texto-2">
        <PokeballSpinner size={18} className="mr-2" /> {t('personaje.origen.cargando')}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="py-14 text-center space-y-3">
        <p className="text-sm font-semibold text-peligro">{t('personaje.origen.errorCarga')}</p>
        <p className="text-xs text-texto-2">{loadError}</p>
        <button onClick={() => { setLoading(true); setLoadError(''); setIntento(n => n + 1) }}
          className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">
          {t('comun:acciones.reintentar')}
        </button>
      </div>
    )
  }

  const Block = ({ title, text }) =>
    text?.trim() ? (
      <div>
        {title && <p className="text-xs font-bold text-tinte uppercase tracking-wide">{title}</p>}
        <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{text}</p>
      </div>
    ) : null

  return (
    <div className="space-y-2">
      {origins.map(o => {
        const isSel  = selected?.origin_id === o.origin_id
        const isOpen = openId === o.origin_id
        return (
          <div key={o.origin_id}
            className={`rounded-2xl border overflow-hidden transition-all ${
              isSel ? 'border-tinte/60 ring-1 ring-tinte/40' : 'border-separador'}`}>

            {/* Cabecera (toggle del acordeón) */}
            <div className={`px-4 py-3 ${isSel ? 'bg-tinte/10' : 'bg-superficie'}`}>
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setOpenId(isOpen ? null : o.origin_id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left"
                >
                  <ChevronDown size={16} className={`shrink-0 text-texto-2 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  <h3 className="text-base font-bold text-texto truncate">{o.origin_name}</h3>
                </button>
                <button
                  onClick={() => onSelect(o)}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isSel ? 'bg-acento text-white' : 'bg-relleno text-tinte hover:bg-relleno-2'}`}
                >
                  {isSel ? <><Check size={13} /> {t('seleccionado')}</> : t('seleccionar')}
                </button>
              </div>

              {/* Bonos de ability + skill proficiency */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2 pl-6">
                {o.origin_ability_scores_value_1 && (
                  <span className="text-[12px] font-bold text-ok bg-ok/10 border border-ok/30 rounded-md px-1.5 py-0.5">
                    {o.origin_ability_scores_value_1.toUpperCase()} +2
                  </span>
                )}
                {o.origin_ability_scores_value_2 && (
                  <span className="text-[12px] font-bold text-ok bg-ok/10 border border-ok/30 rounded-md px-1.5 py-0.5">
                    {o.origin_ability_scores_value_2.toUpperCase()} +1
                  </span>
                )}
                {o.origin_skill_proficiencies_value_1 && (
                  <span className="inline-flex items-center gap-1 ml-1">
                    <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:PasosOrigen.profIn')}</span>
                    <span className="text-[12px] font-semibold text-texto">{cap(o.origin_skill_proficiencies_value_1)}</span>
                  </span>
                )}
                <FeatBonusBadges bonuses={o.feat_bonuses} isSel={isSel} selectedSkills={selectedSkills} />
              </div>
            </div>

            {/* Detalle (solo cuando está abierto) */}
            {isOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-separador bg-superficie">
                <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{txt(o, 'origin_description')}</p>
                <div className="mt-3 space-y-3 border-t border-separador pt-3">
                  <Block title={o.origin_ability_scores_name}      text={o.origin_ability_scores_instruction} />
                  <Block title={o.origin_skill_proficiencies_name} text={o.origin_skill_proficiencies_instruction} />
                  <Block title={o.origin_feat_name}                text={o.origin_feat_benefits} />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* Bloque de proficiencia: título rojo + descripción + lista de beneficios */
function ProfBlock({ name, description, items }) {
  const list = (items || []).map(x => (x || '').trim()).filter(Boolean)
  if (!name && !description?.trim() && list.length === 0) return null
  return (
    <div className="space-y-1">
      {name && <p className="text-xs font-bold text-tinte uppercase tracking-wide">{name}</p>}
      {description?.trim() && <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{description}</p>}
      {list.length > 0 && (
        <ul className="list-disc list-inside text-sm text-texto-2 space-y-0.5">
          {list.map((it, i) => <li key={i}>{it}</li>)}
        </ul>
      )}
    </div>
  )
}

/* ── Paso 3: selección de background (acordeón) ── */
export function BackgroundStep({ selected, selectedSkills, onSelect }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [backgrounds, setBackgrounds] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [openId,  setOpenId]  = useState(null)
  const [intento, setIntento] = useState(0)

  // Un fallo aquí NO se puede tragar en silencio: sin background_feat_id el
  // wizard no sabe que el background otorga Skilled y se salta su ventana, con
  // el aspecto de un bug de la funcionalidad y no de una carga fallida.
  useEffect(() => {
    let vivo = true
    apiFetch('/backgrounds/character-creation')
      .then(r => { if (!r.ok) throw new Error(i18next.t('wizard:servidorRespondio', { status: r.status })); return r.json() })
      .then(d => { if (vivo) setBackgrounds(Array.isArray(d) ? d : []) })
      .catch(e => { if (vivo) { setBackgrounds([]); setLoadError(e.message || i18next.t('wizard:personaje.background.errorCarga')) } })
      .finally(() => { if (vivo) setLoading(false) })
    return () => { vivo = false }
  }, [intento])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-texto-2">
        <PokeballSpinner size={18} className="mr-2" /> {t('personaje.background.cargando')}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="py-14 text-center space-y-3">
        <p className="text-sm font-semibold text-peligro">{t('personaje.background.errorCarga')}</p>
        <p className="text-xs text-texto-2">{loadError}</p>
        <button onClick={() => { setLoading(true); setLoadError(''); setIntento(n => n + 1) }}
          className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">
          {t('comun:acciones.reintentar')}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {backgrounds.map(b => {
        const isSel  = selected?.background_id === b.background_id
        const isOpen = openId === b.background_id
        const abilities = [b.background_ability_scores_value_1, b.background_ability_scores_value_2, b.background_ability_scores_value_3].filter(Boolean)
        const skills    = [b.background_skill_proficiencies_value_1, b.background_skill_proficiencies_value_2].filter(Boolean)
        return (
          <div key={b.background_id}
            className={`rounded-2xl border overflow-hidden transition-all ${
              isSel ? 'border-tinte/60 ring-1 ring-tinte/40' : 'border-separador'}`}>

            <div className={`px-4 py-3 ${isSel ? 'bg-tinte/10' : 'bg-superficie'}`}>
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setOpenId(isOpen ? null : b.background_id)} className="flex items-center gap-2 min-w-0 flex-1 text-left">
                  <ChevronDown size={16} className={`shrink-0 text-texto-2 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  <h3 className="text-base font-bold text-texto truncate">{b.background_name}</h3>
                </button>
                <button onClick={() => onSelect(b)}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isSel ? 'bg-acento text-white' : 'bg-relleno text-tinte hover:bg-relleno-2'}`}>
                  {isSel ? <><Check size={13} /> {t('seleccionado')}</> : t('seleccionar')}
                </button>
              </div>

              {/* Bonos de ability + skill proficiencies */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2 pl-6">
                {abilities.map((a, i) => (
                  <span key={i} className="text-[12px] font-bold text-ok bg-ok/10 border border-ok/30 rounded-md px-1.5 py-0.5">
                    +{a.toUpperCase()}
                  </span>
                ))}
                {skills.length > 0 && (
                  <span className="inline-flex items-center gap-1 ml-1">
                    <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:PasosOrigen.profIn')}</span>
                    {skills.map((s, i) => (
                      <span key={i} className="text-[12px] font-semibold text-texto">{cap(s)}</span>
                    ))}
                  </span>
                )}
                <FeatBonusBadges bonuses={b.feat_bonuses} isSel={isSel} selectedSkills={selectedSkills} />
              </div>
            </div>

            {isOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-separador bg-superficie">
                <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{txt(b, 'background_description')}</p>
                <div className="mt-3 border-t border-separador pt-3 space-y-3">
                  {/* Feat */}
                  {(b.background_feat_description?.trim() || b.background_feat_benefits?.trim()) && (
                    <div className="space-y-1">
                      {b.background_feat_name && (
                        <p className="text-xs font-bold text-tinte uppercase tracking-wide">{b.background_feat_name}</p>
                      )}
                      {b.background_feat_description?.trim() && (
                        <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{txt(b, 'background_feat_description')}</p>
                      )}
                      {b.background_feat_benefits?.trim() && (
                        <p className="text-sm text-texto-2 leading-relaxed whitespace-pre-line">{b.background_feat_benefits}</p>
                      )}
                    </div>
                  )}

                  {/* Tool proficiencies */}
                  <ProfBlock
                    name={b.background_tool_proficiencies_name}
                    description={txt(b, 'background_tool_proficiencies_description')}
                    items={(b.background_tool_proficiencies_values || '').split(',')}
                  />

                  {/* Armor proficiencies */}
                  <ProfBlock
                    name={b.background_armor_proficiencies_name}
                    description={txt(b, 'background_armor_proficiencies_description')}
                    items={[
                      b.background_armor_proficiencies_value_1,
                      b.background_armor_proficiencies_value_2,
                      b.background_armor_proficiencies_value_3,
                      b.background_armor_proficiencies_value_4,
                    ]}
                  />

                  {/* Weapon proficiencies */}
                  <ProfBlock
                    name={b.background_weapon_proficiencies_name}
                    description={txt(b, 'background_weapon_proficiencies_description')}
                  />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
