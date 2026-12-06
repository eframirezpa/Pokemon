// Último paso del asistente del Pokémon inicial: resumen y efectividad de tipo.
// Salió de PokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { CasillaMarcada } from '../ui/CasillaLectura'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import { Venus, Mars, Sparkles } from 'lucide-react'
import { claveMove } from '../../lib/moveName'
import TypeEffectivenessView from '../TypeEffectivenessView'
import { PROF, fmtMod, fmtSign, natureHasEffect, splitList } from '../../lib/pokemonWizard'
import { MoveRow, NatureBadges, TypeBadge } from './FilasAsistente'

export default function PasoConfirmacion({ abilities, apodo, bond, genero, movesMap, nature, pasiva, pokemon, selectedMoves, setShiny, shiny, skillsList, sprite, step, struggle }) {
  const { t } = useTranslation('wizard')
  return (
    <>
      {step === 5 && (() => {
        const startMoves = splitList(pokemon.pokemon_moves_start).map(n => movesMap[claveMove(n)]).filter(Boolean)
        const chosen = [struggle, ...startMoves.filter(m => selectedMoves.includes(m.move_id))].filter(Boolean)
        const speeds = [1, 2, 3, 4]
          .map(i => pokemon[`pokemon_speed_${i}_name`] && `${pokemon[`pokemon_speed_${i}_value`]} ${pokemon[`pokemon_speed_${i}_name`]}`)
          .filter(Boolean).join(' · ')
        // Bonos de naturaleza sumados a los stats
        const natureAdj = {}
        if (natureHasEffect(nature)) {
          natureAdj[nature.nature_effect_increase] = (natureAdj[nature.nature_effect_increase] || 0) + Number(nature.nature_effect_increase_value)
          natureAdj[nature.nature_effect_decrease] = (natureAdj[nature.nature_effect_decrease] || 0) + Number(nature.nature_effect_decrease_value)
        }
        return (
          <div className="max-w-md mx-auto py-2 space-y-4">
            {/* Encabezado */}
            <div className="flex flex-col items-center gap-1">
              {(() => {
                const mainImg = (shiny && pokemon.pokemon_media_main_shiny)
                  ? pokemon.pokemon_media_main_shiny
                  : (pokemon.pokemon_media_main || sprite)
                return mainImg && <img src={mainImg} alt={pokemon.pokemon_name} className="w-[168px] h-[168px] object-contain" />
              })()}
              <div className="flex items-center gap-2">
                <span className="text-lg font-black text-texto">{apodo || pokemon.pokemon_name}</span>
                {genero === 'F' && <Venus size={18} className="text-pink-500" strokeWidth={2.5} />}
                {genero === 'M' && <Mars size={18} className="text-blue-500" strokeWidth={2.5} />}
              </div>
              <span className="text-xs text-texto-2">{pokemon.pokemon_name}</span>
              <div className="flex gap-1 mt-1">
                <TypeBadge type={pokemon.pokemon_type_1} />
                <TypeBadge type={pokemon.pokemon_type_2} />
              </div>
              {nature && (
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-xs font-semibold text-texto-2">{txt(nature, 'nature_name')}</span>
                  <NatureBadges n={nature} />
                </div>
              )}
              {pokemon.pokemon_media_main_shiny && (
                <button type="button" onClick={() => setShiny(s => !s)}
                  className={`flex items-center gap-1 text-xs px-3 py-1 rounded-full border transition-all mt-2 ${
                    shiny ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FFD60A] font-semibold'
                          : 'bg-superficie border-separador text-tinte hover:bg-relleno'}`}>
                  <Sparkles size={11} /> {' '}{i18next.t('modales:PasoConfirmacion.shiny')}
                </button>
              )}
            </div>

            {/* Stat block */}
            <div className="bg-superficie rounded-grupo overflow-hidden divide-y divide-separador">
              <div className="px-4 py-1.5 space-y-0.5 text-xs text-texto">
                <p><span className="font-bold text-tinte">{i18next.t('modales:PasoConfirmacion.armorClass')}</span> {pokemon.pokemon_armor_class}</p>
                <p><span className="font-bold text-tinte">{i18next.t('modales:PasoConfirmacion.hitPoints')}</span> {pokemon.pokemon_hit_points} ({pokemon.pokemon_hit_dice})</p>
                {speeds && <p><span className="font-bold text-tinte">{t('pokemon.velocidad')}</span> {speeds}</p>}
              </div>
              <div className="px-4 py-2 flex justify-around">
                {[['STR', 'str'], ['DEX', 'dex'], ['CON', 'con'], ['INT', 'int'], ['WIS', 'wis'], ['CHA', 'cha']].map(([lbl, k]) => {
                  const v = (pokemon[`pokemon_${k}`] ?? 10) + (natureAdj[lbl] || 0)
                  const mod = Math.floor((v - 10) / 2)
                  return (
                    <div key={k} className="flex flex-col items-center">
                      <span className="text-[10px] font-black text-tinte">{lbl}</span>
                      <span className="text-base font-bold text-texto leading-tight">{v}</span>
                      <span className="text-xs text-texto-2">{fmtSign(mod)}</span>
                    </div>
                  )
                })}
              </div>
              <div className="px-4 py-2 flex justify-around">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-tinte">STAB</span>
                  <span className="text-base font-bold text-texto leading-tight">+2</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-tinte">PROF</span>
                  <span className="text-base font-bold text-texto leading-tight">+2</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-tinte">AC</span>
                  <span className="text-base font-bold text-texto leading-tight">{pokemon.pokemon_armor_class}</span>
                </div>
              </div>
              <div className="px-4 py-1.5 space-y-0.5 text-xs text-texto">
                {pokemon.pokemon_saving_throws && <p><span className="font-bold text-tinte">{t('pokemon.salvacion')}</span> {pokemon.pokemon_saving_throws}</p>}
                {(() => {
                  const senses = [1, 2]
                    .map(i => pokemon[`pokemon_sense_${i}_name`] && `${pokemon[`pokemon_sense_${i}_value`]} ${pokemon[`pokemon_sense_${i}_name`]}`)
                    .filter(Boolean).join(' · ')
                  return senses && <p><span className="font-bold text-tinte">{t('pokemon.sentidos')}</span> {senses}</p>
                })()}
                {bond && (
                  <>
                    <p><span className="font-bold text-tinte">{t('pokemon.vinculo')}</span> {bond.bond_name}</p>
                    {bond.bond_description && <p className="text-texto-2">{txt(bond, 'bond_description')}</p>}
                  </>
                )}
              </div>
            </div>

            {/* Efectividad de tipo */}
            <TypeEffectivenessView typeName1={pokemon.pokemon_type_1} typeName2={pokemon.pokemon_type_2} />

            {/* Habilidades */}
            {skillsList.length > 0 && (() => {
              const profSet = new Set(splitList(pokemon.pokemon_proficient_skills).map(s => s.toLowerCase()))
              const abMod = (ab) => {
                const k = (ab || '').toLowerCase()
                const base = pokemon[`pokemon_${k}`]
                if (base == null) return null
                return Math.floor((Number(base) + (natureAdj[(ab || '').toUpperCase()] || 0) - 10) / 2)
              }
              const half = Math.ceil(skillsList.length / 2)
              const cols = [skillsList.slice(0, half), skillsList.slice(half)]
              return (
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('pokemon.habilidades')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                    {cols.map((col, ci) => (
                      <div key={ci}>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="w-3.5 text-center text-[12px] font-bold text-texto-2">{t('personaje.verificar.expertise')}</span>
                          <span className="w-3.5 text-center text-[12px] font-bold text-texto-2">{t('personaje.verificar.proficiencia')}</span>
                        </div>
                        <div className="space-y-1.5">
                          {col.map((s, i) => {
                            const prof = profSet.has((s.skill_name || '').toLowerCase())
                            const m = abMod(s.skill_related_ability)
                            const v = m == null ? null : m + (prof ? PROF : 0)
                            return (
                              <div key={i} className="flex items-center gap-1.5">
                                <CasillaMarcada checked={false} />
                                <CasillaMarcada checked={prof} />
                                <span className={`w-7 text-center text-[12px] font-bold border-b border-texto-2/50 leading-tight ${
                                  v != null && v < 0 ? 'text-tinte' : 'text-texto'}`}>
                                  {v == null ? '' : fmtMod(v)}
                                </span>
                                <span className="text-[12px] leading-tight truncate">
                                  <span className="font-semibold text-texto">{s.skill_name}</span>
                                  <span className="text-texto-2"> ({s.skill_related_ability})</span>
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

            {/* Pasiva seleccionada */}
            {pasiva && abilities[pasiva] && (
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{t('pokemon.pasiva')}</p>
                <div className="bg-superficie border border-separador rounded-xl px-3 py-2 shadow-sm">
                  <span className="text-sm font-bold text-texto">{abilities[pasiva].ability_name}</span>
                  {abilities[pasiva].ability_description && <p className="text-xs text-texto-2 leading-relaxed mt-0.5">{txt(abilities[pasiva], 'ability_description')}</p>}
                </div>
              </div>
            )}

            {/* Movimientos */}
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{t('pokemon.movimientos')}</p>
              <div className="space-y-1.5">
                {chosen.map(m => <MoveRow key={m.move_id} m={m} selected disabled />)}
              </div>
            </div>
          </div>
        )
      })()}
    </>
  )
}
