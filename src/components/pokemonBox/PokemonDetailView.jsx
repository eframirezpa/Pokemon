// Detalle de un Pokémon del entrenador (o del DM): stats, movimientos, pasivas y feats.
// Salió de PokemonBox.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { CasillaProficiencia } from '../ui/CasillaLectura'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { useState, useEffect } from 'react'
import BarraXP from '../ui/BarraXP'
import { X, ChevronLeft, Venus, Mars, Sparkles } from 'lucide-react'
import { apiFetch } from '../../api'
import TypeEffectivenessView from '../TypeEffectivenessView'
import { ResolvedBonusBadges } from '../featBonoBadges'
import MoveInfoModal from '../MoveInfoModal'
import FeatInfoModal from '../FeatInfoModal'
import ItemDetailPanel from '../ItemDetailPanel'
import { TypeBadge as TypeBadgeBase } from '../partida/TypeBadge'
import { velocidadAMitad, mitadVelocidad } from '../../lib/estados'
import { TYPE_COLORS, fmtMod, fmtSign } from '../../lib/pokemonBox'
import SkillDeRuta from './SkillDeRuta'
import PasivaDeRuta from './PasivaDeRuta'
import CompaneroRuta from './CompaneroRuta'
import EntrenarFeatPokemon from '../EntrenarFeatPokemon'
import { bonoProfSkill } from '../../lib/skillBono'

// Etiqueta de tipo compartida (texto oscuro sobre los tipos claros)
const TypeBadge = ({ type }) => <TypeBadgeBase type={type} tamano="sm" />

// pasiva: misma fila que un movimiento pero con la etiqueta "pasiva" y sin
// PP/tiempo/rango, que no aplican. El detalle se abre al hacer clic.
function MoveRow({ m, onClick, pasiva = false }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left ${
        pasiva ? 'bg-tinte/15 border-tinte/40' : 'bg-ok/15 border-ok/40'} ${
        onClick ? (pasiva ? 'hover:border-tinte transition-colors' : 'hover:border-ok/70 transition-colors') : ''}`}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-sm text-texto truncate">
          {pasiva ? m.ability_name : m.move_name}
        </span>
        <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0"
          style={{ backgroundColor: pasiva ? '#7C3AED' : (TYPE_COLORS[m.move_type] || '#9CA3AF') }}>
          {pasiva ? i18next.t('ficha:PokemonDetailView.pasiva') : m.move_type}
        </span>
      </div>
      {!pasiva && (
        <span className="text-[12px] text-texto-2 shrink-0 text-right">
          PP {m.move_pp} · {m.move_time} · {m.move_range}
        </span>
      )}
    </Tag>
  )
}

// ── Detalle de un Pokémon (tipo pokédex, datos persistidos) ──
// Exportado para reutilizarlo fuera del cinturón/computador (p. ej. party del master).
// `endpoint` permite apuntar a otra fuente (p. ej. /master/pokemon/:idmp).
// estados: los del ejemplar en mesa (Paralizado muestra la velocidad a la mitad)
// soloLectura: se mira desde la sala (otro jugador o el DM): no se cambia nada
export function PokemonDetailView({ personajeId, idpp, endpoint, master = false, onBack, actionLabel, onAction, onInvoke, estados = null, soloLectura = false }) {
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [moveInfo, setMoveInfo] = useState(null) // movimiento cuyo detalle se muestra
  const [abilityInfo, setAbilityInfo] = useState(null) // pasiva cuyo detalle se muestra
  const [featInfo, setFeatInfo] = useState(null) // feat cuyo detalle se muestra
  const [itemDetailId, setItemDetailId] = useState(null) // held item cuyo detalle se muestra
  const url = endpoint || `/personaje/${personajeId}/pokemon/${idpp}`
  // Sube para volver a leer el detalle tras un cambio hecho desde aquí
  const [recarga, setRecarga] = useState(0)
  const [featEvo, setFeatEvo] = useState(false) // eligiendo el feat de Evolution Expert

  useEffect(() => {
    if (recarga === 0) setD(null)
    apiFetch(url)
      .then(r => r.json())
      .then(setD)
      .catch(() => {})
  }, [url, recarga])

  if (!d) return <div className="flex-1 flex items-center justify-center text-texto-2 text-sm">{i18next.t('ficha:PokemonDetailView.cargando')}</div>

  const stats = d.stats || {}
  const level = Number(d.pokemon_level) || 1
  const capStat = v => Math.min(v, level >= 20 ? 22 : 20)
  // Aplica el overlay de feats cuando el Pokémon tiene feats (master o entrenador)
  const applyFeats = (d.feats || []).length > 0
  // Overlay de feats: suma stat/skill/healing como en el creador
  const featFx = (() => {
    const statAdd = { dex: 0, str: 0, con: 0, int: 0, wis: 0, cha: 0 }
    const skillProf = new Set(), skillExpert = new Set()
    let healing = 0
    if (applyFeats) for (const f of (d.feats || [])) for (const b of (f.bonos || [])) {
      const t = (b.type || '').toLowerCase(), llave = (b.llave || '').toLowerCase()
      if (t === 'stat' && statAdd[llave] !== undefined) statAdd[llave] += Number(b.value) || 0
      else if (t === 'skill') { const v = (b.value || '').toLowerCase(); if (v === 'expert') skillExpert.add(llave); else if (v === 'prof') skillProf.add(llave) }
      else if (t === 'healing') { const m = /(\d+)\s*per\s*l/i.exec(b.value || ''); healing += m ? Number(m[1]) * level : (Number(b.value) || 0) }
    }
    return { statAdd, skillProf, skillExpert, healing }
  })()
  const statVal = k => {
    const v = (Number(stats[`pokemon_${k}`]) || 0) + (Number(stats[`pokemon_${k}_bonus`]) || 0) + (featFx.statAdd[k] || 0)
    return applyFeats ? capStat(v) : v
  }
  const modOf = k => Math.floor((statVal(k) - 10) / 2)
  const prof = Number(d.pokemon_proficient) || 2
  // Proficiencia/expertise efectiva de una skill (base + feats en master)
  const skillFlags = s => {
    const name = (s.skill_name || '').toLowerCase()
    let pref = !!s.pokemon_skill_pref, expert = !!s.pokemon_skill_expert
    if (applyFeats) {
      if (featFx.skillProf.has(name)) pref = true
      if (featFx.skillExpert.has(name)) { if (pref) expert = true; else pref = true }
    }
    return { pref, expert }
  }
  // El STAB parte de la proficiencia y le suma el bono de la ruta del
  // entrenador, que el backend resuelve según sus especializaciones.
  const stab = prof + (Number(d.pokemon_stab_extra) || 0)
  const nature = d.nature_name ? {
    nature_name: d.nature_name,
    nature_effect_increase: d.nature_effect_increase, nature_effect_increase_value: d.nature_effect_increase_value,
    nature_effect_decrease: d.nature_effect_decrease, nature_effect_decrease_value: d.nature_effect_decrease_value,
  } : null
  const genero = d.personaje_pokemon_genero
  const mainImg = (d.pokemon_is_shiny && d.pokemon_media_main_shiny) ? d.pokemon_media_main_shiny
    : (d.pokemon_media_main || d.pokemon_media_sprite)
  const aMitad = velocidadAMitad(estados)
  const speeds = [1, 2, 3, 4]
    .map(i => d[`personaje_pokemon_speed${i}_name`] && `${aMitad ? mitadVelocidad(d[`personaje_pokemon_speed${i}_value`]) : d[`personaje_pokemon_speed${i}_value`]} ${d[`personaje_pokemon_speed${i}_name`]}`)
    .filter(Boolean).join(' · ')
  const speedsTexto = speeds && aMitad ? i18next.t('ficha:PokemonDetailView.paralizadoALaMitad', { speeds }) : speeds

  const skills = d.skills || []
  const half = Math.ceil(skills.length / 2)
  const skillCols = [skills.slice(0, half), skills.slice(half)]
  const skillValue = s => {
    const m = modOf((s.skill_related_ability || '').toLowerCase())
    const { pref, expert } = skillFlags(s)
    // especializacion_extra lo resuelve el backend: +1 por especialización del
    // entrenador que coincida con un tipo del Pokémon; 0 si no hay coincidencia.
    // ruta_extra: la WIS del entrenador si es su compañero del día (Ranger nv 9)
    return m + bonoProfSkill({ pref, expert, prof, mediaProf: !!d.media_proficiencia }) + (Number(s.especializacion_extra) || 0) + (Number(s.ruta_extra) || 0)
  }

  const doAction = async () => {
    if (busy) return
    setBusy(true); setError('')
    const err = await onAction(idpp)
    if (err) { setError(err); setBusy(false) }   // en éxito el padre cierra la ventana
  }

  return (
    <div className="flex flex-col h-full text-texto">
      {/* header */}
      <div className="flex items-center justify-between gap-3 pl-3 pr-14 py-3 border-b border-separador shrink-0">
        <button onClick={onBack} className="flex items-center gap-0.5 text-[15px] text-tinte hover:opacity-75 shrink-0">
          <ChevronLeft size={16} /> {' '}{i18next.t('ficha:PokemonDetailView.volver')}
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-texto truncate">{d.pokemon_apodo}</span>
          <span className="font-bold text-texto shrink-0">({level})</span>
          {d.pokemon_type_1 && <TypeBadge type={d.pokemon_type_1} />}
          {d.pokemon_type_2 && <TypeBadge type={d.pokemon_type_2} />}
        </div>
      </div>

      {/* content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-md mx-auto space-y-4">
          {/* Encabezado */}
          <div className="flex flex-col items-center gap-1">
            {mainImg && <img src={mainImg} alt={d.pokemon_apodo} className="w-[168px] h-[168px] object-contain"
              onError={e => { e.target.style.opacity = '0.2' }} />}
            <div className="flex items-center gap-2">
              <span className="text-lg font-black text-texto">{d.pokemon_apodo} ({level})</span>
              {genero === 'Female' && <Venus size={18} className="text-pink-500" strokeWidth={2.5} />}
              {genero === 'Male' && <Mars size={18} className="text-blue-500" strokeWidth={2.5} />}
              {d.pokemon_is_shiny && (
                <span title={i18next.t('ficha:PokemonDetailView.shiny')} className="flex items-center gap-0.5 text-[10px] font-black text-aviso bg-aviso/10 border border-aviso/40 rounded-md px-1.5 py-0.5">
                  <Sparkles size={11} strokeWidth={2.5} /> {' '}{i18next.t('ficha:PokemonDetailView.shiny')}
                </span>
              )}
            </div>
            <span className="text-xs text-texto-2">{d.pokemon_name}</span>
            <div className="flex gap-1 mt-1">
              <TypeBadge type={d.pokemon_type_1} />
              <TypeBadge type={d.pokemon_type_2} />
            </div>
            {nature && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs font-semibold text-texto-2">{txt(nature, 'nature_name')}</span>
              </div>
            )}
            {/* Objeto que lleva encima. Solo lo traen los del máster: los del
                entrenador llevan los suyos en su propia tabla y se gestionan
                desde el maletín del cinturón. */}
            {d.held_item_name && (
              <button onClick={() => setItemDetailId(d.personaje_pokemon_held_item)} title={i18next.t('ficha:PokemonDetailView.verDetalleDelItem')}
                className="flex items-center gap-1.5 mt-1.5 hover:opacity-80 transition-opacity">
                {d.held_item_sprite && (
                  <img src={d.held_item_sprite} alt="" className="w-5 h-5 object-contain shrink-0"
                    onError={e => { e.currentTarget.style.display = 'none' }} />
                )}
                <span className="text-[12px] font-bold text-texto bg-relleno border border-separador rounded-full px-2 py-0.5
                                 underline decoration-dotted decoration-gray-400 underline-offset-2">
                  {d.held_item_name}
                </span>
              </button>
            )}
            {/* Acción */}
            {(onAction || onInvoke) && (
              <div className="flex items-center gap-2 mt-2">
                {onAction && (
                  <button onClick={doAction} disabled={busy}
                    className="text-xs px-3 py-1 rounded-full bg-acento hover:bg-acento-hover disabled:opacity-60 text-white font-semibold transition-colors">
                    {busy ? i18next.t('ficha:PokemonDetailView.guardando') : actionLabel}
                  </button>
                )}
                {onInvoke && (
                  <button onClick={() => onInvoke(idpp, mainImg, d.pokemon_size)}
                    className="text-xs px-3 py-1 rounded-full bg-acento hover:bg-acento-hover text-white font-semibold transition-colors">
                    {i18next.t('ficha:PokemonDetailView.invocar')}
                  </button>
                )}
              </div>
            )}
            {error && <span className="text-xs text-peligro font-medium mt-1">{error}</span>}
          </div>

          {/* Stat block */}
          <div className="bg-superficie rounded-grupo overflow-hidden divide-y divide-separador">
            <div className="px-4 py-1.5 space-y-0.5 text-xs text-texto">
              {master && <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.nivel')}</span> {level}</p>}
              <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.armorClass')}</span> {d.personaje_pokemon_ac}</p>
              {/* pokemon_hp ya llega con el modCON y el healing de feats aplicados */}
              <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.hitPoints')}</span> {d.pokemon_current_hp ?? 0}/{d.pokemon_hp ?? 0} ({d.pokemon_hit_dice})</p>
              {/* Los disponibles sobre el total, igual que en la ficha del entrenador */}
              <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.hitDicePool')}</span> {d.pokemon_hit_dice_left ?? 0}/{d.hit_dice_pool ?? 0}</p>
              <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.experiencia')}</span> {(d.pokemon_experiencia ?? 0).toLocaleString()}
                {d.exp_next != null ? `/${d.exp_next.toLocaleString()}` : i18next.t('ficha:PokemonDetailView.max')}</p>
              <BarraXP exp={d.pokemon_experiencia} nivel={level} className="py-1" />
              {speedsTexto && <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.velocidad')}</span> {speedsTexto}</p>}
            </div>
            <div className="px-4 py-2 flex justify-around">
              {[['STR', 'str'], ['DEX', 'dex'], ['CON', 'con'], ['INT', 'int'], ['WIS', 'wis'], ['CHA', 'cha']].map(([lbl, k]) => {
                // Proficiente en la tirada de salvación: se marca en verde igual
                // que en la ficha del entrenador.
                const esProf = !!stats[`pokemon_stats_${k}_prof`]
                return (
                  <div key={k} title={esProf ? i18next.t('ficha:PokemonDetailView.proficienteEnSuTirada') : undefined}
                    className={`flex flex-col items-center px-2 py-0.5 rounded-lg border ${
                      esProf ? 'bg-ok/15 border-ok/70' : 'border-transparent'}`}>
                    <span className={`text-[10px] font-black ${esProf ? 'text-ok' : 'text-tinte'}`}>{lbl}</span>
                    <span className="text-base font-bold text-texto leading-tight">{statVal(k)}</span>
                    <span className="text-xs text-texto-2">{fmtSign(modOf(k))}</span>
                  </div>
                )
              })}
            </div>
            <div className="px-4 py-2 flex justify-around items-stretch">
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-tinte">EXH</span>
                <span className="text-base font-bold text-texto leading-tight">{d.personaje_pokemon_exahust_lvl}</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-lg px-2 bg-ok/15">
                <span className="text-[10px] font-black text-ok">DSTS</span>
                <span className="text-base font-bold text-ok leading-tight">{d.personaje_pokemon_dsts}</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-lg px-2 bg-tinte/15">
                <span className="text-[10px] font-black text-peligro">DSTF</span>
                <span className="text-base font-bold text-peligro leading-tight">{d.personaje_pokemon_dstf}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-tinte">STAB</span>
                <span className="text-base font-bold text-texto leading-tight">{fmtSign(stab)}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-tinte">PROF</span>
                <span className="text-base font-bold text-texto leading-tight">{fmtSign(prof)}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-tinte">AC</span>
                <span className="text-base font-bold text-texto leading-tight">{d.personaje_pokemon_ac}</span>
              </div>
              {/* SR: el rango de la especie. Sin signo, que no es un bono: llega
                  como "13" o como fracción ("1/2"). */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-tinte">SR</span>
                <span className="text-base font-bold text-texto leading-tight">{d.pokemon_sr ?? '—'}</span>
              </div>
            </div>
            <div className="px-4 py-1.5 space-y-0.5 text-xs text-texto">
              {d.pokemon_saving_throw_prof && <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.tiradasDeSalvacion')}</span> {d.pokemon_saving_throw_prof}</p>}
              {(() => {
                const senses = [1, 2]
                  .map(i => d[`pokemon_sense_${i}_name`] && `${d[`pokemon_sense_${i}_value`]} ${d[`pokemon_sense_${i}_name`]}`)
                  .filter(Boolean).join(' · ')
                return senses && <p><span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.sentidos')}</span> {senses}</p>
              })()}
              {d.bond_name && (() => {
                // Si la ruta del entrenador otorga el rasgo de vínculo se marca
                // en azul y se dice de qué ruta viene. Sin número: los puntos se
                // editan a mano después, así que una cifra quedaría mintiendo;
                // que el entrenador tenga el rasgo, en cambio, sigue siendo cierto.
                const ruta = d.pokemon_bond_ruta
                return (
                  <>
                    <p className={ruta ? 'bg-blue-100 border border-blue-300 rounded px-1.5 py-0.5 inline-flex items-center gap-1.5' : ''}>
                      <span className="font-bold text-tinte">{i18next.t('ficha:PokemonDetailView.vinculo')}</span> {d.bond_name}
                      {ruta && (
                        <span className="text-[10px] font-black text-blue-700 uppercase tracking-wide"
                          title={i18next.t('ficha:PokemonDetailView.vinculoMejoradoPorTu', { ruta })}>
                          {i18next.t('ficha:PokemonDetailView.porPath', { ruta })}
                        </span>
                      )}
                    </p>
                    {d.bond_description && <p className="text-texto-2">{txt(d, 'bond_description')}</p>}
                  </>
                )
              })()}
            </div>
          </div>

          {/* Efectividad de tipo */}
          <TypeEffectivenessView typeId1={d.personaje_pokemon_type_1} typeId2={d.personaje_pokemon_type_2} showTypes resisteExtra={d.resistencia_ruta} />

          {/* Habilidades */}
          {skills.length > 0 && (
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <p className="text-xs font-black uppercase tracking-widest text-texto-2">{i18next.t('ficha:PokemonDetailView.habilidades')}</p>
                <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('ficha:PokemonDetailView.proficient')}</span>
                <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1.5 py-0.5">{i18next.t('ficha:PokemonDetailView.expert')}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3">
                {skillCols.map((col, ci) => (
                  <div key={ci}>
                    <div className="space-y-1.5">
                      {col.map((s, i) => {
                        const v = skillValue(s)
                        const sf = skillFlags(s)
                        return (
                          <div key={i} className="flex items-center gap-1.5 min-w-0">
                            <CasillaProficiencia pref={sf.pref} expert={sf.expert} />
                            <span className={`w-7 shrink-0 text-center text-[12px] font-bold border-b border-texto-2/50 leading-tight ${
                              v < 0 ? 'text-peligro' : 'text-texto'}`}>
                              {fmtMod(v)}
                            </span>
                            <span className="text-[12px] leading-tight truncate min-w-0">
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
              {!endpoint && (
                <SkillDeRuta personajeId={personajeId} idpp={idpp} rutaSkills={d.path_skills || []}
                  skills={skills} editable={!soloLectura} onCambio={() => setRecarga(n => n + 1)} />
              )}
              <CompaneroRuta personajeId={personajeId} idpp={idpp} companero={d.companero_ruta}
                editable={!endpoint && !soloLectura} onCambio={() => setRecarga(n => n + 1)} />
            </div>
          )}

          {/* Movimientos — las pasivas van al final de la misma lista */}
          {((d.moves || []).length > 0 || (d.pasivas || []).length > 0) && (
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:PokemonDetailView.movimientos')}</p>
              <div className="space-y-1.5">
                {/* El detalle del movimiento se abre en todas las vistas:
                    cinturón, femputadora y Pokémon del master */}
                {(d.moves || []).map(m => (
                  <MoveRow key={m.move_id} m={m} onClick={() => setMoveInfo(m)} />
                ))}
                {(d.pasivas || []).map(p => (
                  <MoveRow key={`pasiva-${p.ability_id}`} m={p} pasiva onClick={() => setAbilityInfo(p)} />
                ))}
              </div>
              {!endpoint && !soloLectura && (
                <PasivaDeRuta personajeId={personajeId} idpp={idpp} pasivaRuta={d.pasiva_ruta}
                  onCambio={() => setRecarga(n => n + 1)} />
              )}
            </div>
          )}

          {/* Researcher nv 9: feat pagado con puntos de una evolución, sin elegir aún */}
          {!endpoint && !soloLectura && d.feats_evolucion > 0 && (
            <button type="button" onClick={() => setFeatEvo(true)}
              className="w-full text-left text-[13px] text-violet-200 bg-violet-500/10 border border-violet-500/40 hover:border-violet-400 rounded-xl px-3 py-2">
              <b>{i18next.t('ficha:PokemonDetailView.evolutionExpert')}</b>: {d.feats_evolucion === 1 ? i18next.t('ficha:PokemonDetailView.tieneUnFeat') : i18next.t('ficha:PokemonDetailView.tieneFeats', { feats_evolucion: d.feats_evolucion })} {' '}{i18next.t('ficha:PokemonDetailView.porElegirConLos')}
            </button>
          )}
          {featEvo && (
            <EntrenarFeatPokemon personajeId={personajeId} creditoRuta
              pokemon={{ id_personaje_pokemon: idpp, pokemon_apodo: d.pokemon_apodo || d.pokemon_name }}
              onClose={() => setFeatEvo(false)} onEntrenado={() => setRecarga(n => n + 1)} />
          )}

          {/* Feats (master o entrenador) */}
          {(d.feats || []).length > 0 && (
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:PokemonDetailView.feats')}</p>
              <div className="space-y-1.5">
                {d.feats.map((f, i) => {
                  const shownBonos = (f.bonos || []).map(b => {
                    if ((b.type || '').toLowerCase() === 'healing') { const n = /(\d+)\s*per\s*l/i.exec(b.value || ''); if (n) return { ...b, value: String(Number(n[1]) * level) } }
                    return b
                  })
                  return (
                  <button key={f.master_pokemon_feat_id ?? f.personaje_pokemon_feat_id ?? i} onClick={() => setFeatInfo({ ...f, bonos: shownBonos })}
                    className="w-full text-left flex items-center justify-between gap-2 bg-superficie border border-separador rounded-lg px-3 py-2 hover:border-tinte/40 transition-colors">
                    <span className="text-sm font-semibold text-texto truncate">
                      <span className="text-texto-2 font-normal mr-1.5">{i18next.t('ficha:PokemonDetailView.rasgo', { v: i + 1 })}</span>{f.feat_name}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap justify-end">
                      <ResolvedBonusBadges bonos={shownBonos} />
                    </div>
                  </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {moveInfo && <MoveInfoModal m={moveInfo} theme="light" onClose={() => setMoveInfo(null)} />}

      {/* Detalle de una pasiva */}
      {abilityInfo && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setAbilityInfo(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h4 className="font-bold text-texto text-sm truncate">{abilityInfo.ability_name}</h4>
                <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0" style={{ backgroundColor: '#7C3AED' }}>{i18next.t('ficha:PokemonDetailView.pasiva')}</span>
              </div>
              <button onClick={() => setAbilityInfo(null)} aria-label={i18next.t('ficha:PokemonDetailView.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-texto-2 leading-relaxed">
                {abilityInfo.ability_description || i18next.t('ficha:PokemonDetailView.sinDescripcion')}
              </p>
            </div>
          </div>
        </div>
      )}
      {featInfo && <FeatInfoModal feat={featInfo} theme="light" onClose={() => setFeatInfo(null)} />}

      {/* Detalle del held item */}
      {itemDetailId != null && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setItemDetailId(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm h-[70vh] shadow-hoja overflow-hidden">
            <ItemDetailPanel id={itemDetailId} onClose={() => setItemDetailId(null)} />
          </div>
        </div>
      )}
    </div>
  )
}
