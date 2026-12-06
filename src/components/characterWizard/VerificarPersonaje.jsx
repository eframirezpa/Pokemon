// Resumen «Verifica tu personaje» antes de crearlo.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { CasillaMarcada } from '../ui/CasillaLectura'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import PokeballSpinner from '../PokeballSpinner'
import { PACK_NAMES, PROF_INICIAL, STAT_FIELDS, fmtMod } from '../../lib/characterWizard'

export default function VerificarPersonaje({ armorAC, armorSelected, background, detalles, displayModifiers, displayStats, equipoChoice, error, handleCreate, hpBonus, narrativa, needsSkilled, needsTerrain, nombre, origin, pokedollarsRoll, profSkillsVisibles, saving, setShowVerify, setSkilledPopup, setTerrainChoice, showVerify, skilledChoices, skilledListo, skillsList, spec, terrainChoice, terrainListo, terrainOpts, weaponSelected }) {
  const { t } = useTranslation(['wizard', 'comun'])
  return (
    <>
      {/* Ventana de verificación antes de crear */}
      {showVerify && (() => {
        // 6 + healing horneado es solo la BASE que se persiste. El total con el
        // que nace el personaje le suma el modificador de CON, igual que la hoja.
        const hitPointsBase = 6 + hpBonus
        const hitPoints     = hitPointsBase + Math.floor(((displayStats.personaje_con ?? 0) - 10) / 2)
        const pokedollars = pokedollarsRoll === '' ? 0 : 1000 + 100 * Number(pokedollarsRoll)
        const VRow = ({ label, value }) => (
          <div className="flex justify-between gap-3 py-1 border-b border-separador">
            <span className="text-xs font-semibold text-tinte uppercase tracking-wide shrink-0">{label}</span>
            <span className="text-sm text-texto text-right">{value || '—'}</span>
          </div>
        )
        return (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 animate-velo">
            <div className="bg-fondo text-texto rounded-hoja w-full max-w-lg max-h-[90vh] flex flex-col shadow-hoja overflow-hidden">
              <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
                <h3 className="font-bold text-texto">{t('personaje.verificar.titulo')}</h3>
                <button onClick={() => setShowVerify(false)} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* General */}
                <div>
                  <VRow label={t('personaje.verificar.nombre')} value={nombre} />
                  <VRow label={t('personaje.verificar.especialidad')} value={spec?.specialization_name} />
                  <VRow label={t('personaje.verificar.origen')} value={origin?.origin_name} />
                  <VRow label={t('personaje.verificar.background')} value={background?.background_name} />
                  {background?.background_tool_proficiencies_values && (
                    <VRow label={t('personaje.verificar.herramientas')} value={background.background_tool_proficiencies_values} />
                  )}
                  {needsTerrain && (
                    <div className="flex justify-between items-start gap-3 py-1 border-b border-separador">
                      <span className="text-xs font-semibold text-tinte uppercase tracking-wide shrink-0">{t('personaje.verificar.terreno')}</span>
                      <select value={terrainChoice} onChange={e => setTerrainChoice(e.target.value)}
                        className={`text-sm text-right bg-transparent focus:outline-none ${
                          terrainChoice ? 'text-texto' : 'text-peligro font-semibold'}`}>
                        <option value="">{t('personaje.verificar.faltaElegirlo')}</option>
                        {terrainOpts.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  )}
                  {needsSkilled && (
                    <div className="flex justify-between items-start gap-3 py-1 border-b border-separador">
                      <span className="text-xs font-semibold text-tinte uppercase tracking-wide shrink-0">{i18next.t('modales:VerificarPersonaje.skilled')}</span>
                      <div className="text-right">
                        <span className={`text-sm ${skilledChoices ? 'text-texto' : 'text-tinte font-semibold'}`}>
                          {skilledChoices
                            ? [...skilledChoices.skills, ...skilledChoices.texts].join(', ')
                            : t('personaje.verificar.faltanSkilled')}
                        </span>
                        <button onClick={() => setSkilledPopup(true)}
                          className="block ml-auto text-[12px] font-bold text-tinte hover:text-tinte underline">
                          {skilledChoices ? t('personaje.verificar.cambiar') : t('personaje.verificar.elegir')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Atributos */}
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('personaje.verificar.atributos')}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {STAT_FIELDS.map(f => (
                      <div key={f.key} className="bg-superficie border border-separador rounded-lg px-2 py-1.5 text-center">
                        <p className="text-[12px] font-bold text-texto-2">{f.label}</p>
                        <p className="text-base font-bold text-texto leading-tight">{displayStats[f.key]}</p>
                        <p className={`text-[12px] font-bold ${displayModifiers[f.key] < 0 ? 'text-tinte' : 'text-ok'}`}>
                          {fmtMod(displayModifiers[f.key])}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Habilidades */}
                {skillsList.length > 0 && (() => {
                  // Incluye las elegidas en Skilled: no se persisten en
                  // personaje_skill, pero sí dan proficiencia (vía el feat).
                  const profSet = profSkillsVisibles
                  const skillVal = (sk) => {
                    const key = `personaje_${(sk.skill_related_ability || '').toLowerCase()}`
                    if (!(key in displayModifiers)) return null
                    let v = displayModifiers[key]
                    if (profSet.has((sk.skill_name || '').toLowerCase())) v += PROF_INICIAL
                    // La especialidad da expertise: el bono de proficiencia cuenta doble
                    if ((spec?.specialization_skill_proficiency || '').toLowerCase() === (sk.skill_name || '').toLowerCase()) v += PROF_INICIAL
                    return v
                  }
                  const half = Math.ceil(skillsList.length / 2)
                  const cols = [skillsList.slice(0, half), skillsList.slice(half)]
                  return (
                    <div>
                      <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('personaje.verificar.habilidades')}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                        {cols.map((col, ci) => (
                          <div key={ci}>
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="w-3.5 text-center text-[12px] font-bold text-texto-2">{t('personaje.verificar.expertise')}</span>
                              <span className="w-3.5 text-center text-[12px] font-bold text-texto-2">{t('personaje.verificar.proficiencia')}</span>
                            </div>
                            <div className="space-y-1.5">
                              {col.map((sk, i) => {
                                const v = skillVal(sk)
                                const pref = profSet.has((sk.skill_name || '').toLowerCase())
                                const expert = (spec?.specialization_skill_proficiency || '').toLowerCase() === (sk.skill_name || '').toLowerCase()
                                return (
                                  <div key={i} className="flex items-center gap-1.5">
                                    <CasillaMarcada checked={expert} />
                                    <CasillaMarcada checked={pref} />
                                    <span className={`w-7 text-center text-[12px] font-bold border-b border-texto-2/50 leading-tight ${
                                      v != null && v < 0 ? 'text-tinte' : 'text-texto'}`}>
                                      {v == null ? '' : fmtMod(v)}
                                    </span>
                                    <span className="text-[12px] leading-tight truncate">
                                      <span className="font-semibold text-texto">{sk.skill_name}</span>
                                      <span className="text-texto-2"> ({sk.skill_related_ability})</span>
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}

                {/* Iniciales */}
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('personaje.verificar.iniciales')}</p>
                  <VRow label={t('personaje.verificar.nivel')} value="1" />
                  <VRow label={t('personaje.iniciales.hitDice')} value={t('personaje.iniciales.hitDiceValor')} />
                  <VRow label={i18next.t('modales:VerificarPersonaje.hitPoints')}   value={hitPoints} />
                  <VRow label={t('personaje.verificar.velocidad')} value="30 ft" />
                  <VRow label={t('personaje.verificar.iniciativa')} value={fmtMod(displayModifiers.personaje_dex ?? 0)} />
                  <VRow label={i18next.t('modales:VerificarPersonaje.savingThrow')} value={t('personaje.iniciales.salvacionValor')} />
                  <VRow label={t('personaje.verificar.armadura')} value={armorSelected?.armor_type_name} />
                  <VRow label="AC"           value={armorAC} />
                  <VRow label={t('personaje.verificar.arma')} value={weaponSelected?.weapon_type_name} />
                </div>

                {/* Equipo */}
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('personaje.verificar.equipo')}</p>
                  <VRow label={i18next.t('modales:VerificarPersonaje.pokeBall')}          value="x5" />
                  <VRow label={i18next.t('modales:VerificarPersonaje.potion')}             value="x1" />
                  <VRow label={t('personaje.verificar.paquete')} value={equipoChoice ? PACK_NAMES[equipoChoice] : '—'} />
                  <VRow label={i18next.t('modales:VerificarPersonaje.trainerSLicense')}  value="x1" />
                  <VRow label={i18next.t('modales:VerificarPersonaje.pokedex')}            value="x1" />
                  <VRow label={i18next.t('modales:VerificarPersonaje.pokedollars')}        value={`${pokedollars.toLocaleString()} ₽`} />
                </div>

                {/* Narrativa + detalles */}
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('personaje.verificar.detalles')}</p>
                  {narrativa.ideales    && <VRow label={t('personaje.detalles.ideales')} value={narrativa.ideales} />}
                  {narrativa.falencias  && <VRow label={t('personaje.detalles.falencias')} value={narrativa.falencias} />}
                  {narrativa.conexiones && <VRow label={t('personaje.detalles.conexiones')} value={narrativa.conexiones} />}
                  {detalles.map((d, i) => <VRow key={i} label={t(`personaje.detalles.opciones.${d.tipo}`, { defaultValue: d.tipo })} value={d.texto} />)}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-separador shrink-0 flex items-center justify-between gap-3">
                <button onClick={() => setShowVerify(false)} className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">
                  {t('comun:acciones.volver')}
                </button>
                {error && <span className="text-xs text-peligro flex-1 text-center">{error}</span>}
                <button
                  onClick={handleCreate}
                  disabled={saving || !skilledListo || !terrainListo}
                  title={!skilledListo ? t('personaje.verificar.tituloSkilled') : !terrainListo ? t('personaje.verificar.tituloTerreno') : undefined}
                  className="flex items-center gap-2 bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                             text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors"
                >
                  {saving && <PokeballSpinner size={15} />} {t('personaje.verificar.crear')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </>
  )
}
