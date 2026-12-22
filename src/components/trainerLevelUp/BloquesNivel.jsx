// Piezas de la subida de nivel del entrenador: especialidad, bloques, ruta y sus bonos.
// Salió de TrainerLevelUpModal.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { Sparkles, ArrowRight } from 'lucide-react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { SkillPickMany } from '../SkilledModal'
import { ResolvedBonusBadges } from '../featBonoBadges'
import { specPreviewBonos } from '../../lib/specBonus'
import { describirPathBonus, TIPO_BONO, TARGET_BONO, legible, skillLegible } from '../../lib/pathBonus'
import { STAT_KEYS, STAT_LABEL } from '../../lib/trainerLevelUp'

export function SpecPicker({ specs, valor, onPick }) {
  return (
    <div className="border border-separador rounded-xl divide-y divide-separador max-h-64 overflow-y-auto">
      {(specs || []).length === 0 ? (
        <p className="text-xs text-texto-2 italic px-3 py-3">{i18next.t('ficha:BloquesNivel.sinEspecialidadesDisponibles')}</p>
      ) : specs.map(s => {
        const sel = String(valor) === String(s.specialization_id)
        return (
          <button key={s.specialization_id} onClick={() => onPick(sel ? '' : String(s.specialization_id))}
            className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
              sel ? 'bg-tinte/10' : 'hover:bg-relleno'}`}>
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              <span className={`text-sm font-medium truncate ${sel ? 'text-tinte' : 'text-texto'}`}>
                {s.specialization_name}
              </span>
              {s.specialization_pokemon_type_name && (
                <span className="text-[12px] font-bold text-purple-700 bg-purple-50 border border-purple-200 rounded px-1 shrink-0">
                  {s.specialization_pokemon_type_name}
                </span>
              )}
              <ResolvedBonusBadges bonos={specPreviewBonos(s)} />
            </div>
            <span className={`shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
              sel ? 'border-acento bg-acento' : 'border-separador'}`}>
              {sel && <span className="w-1.5 h-1.5 rounded-full bg-superficie" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* Tarjeta con el título de la feature y su contenido */
export function Bloque({ titulo, children, icon: Icon = Sparkles }) {
  return (
    <div className="border border-separador rounded-xl px-4 py-3">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={15} className="text-tinte shrink-0" />
        <h4 className="text-sm font-black text-texto">{titulo}</h4>
      </div>
      {children}
    </div>
  )
}

/* "de X a Y", para Control Upgrade y Pokeslot */
export function DeA({ antes, despues, unidad }) {
  return (
    <div className="flex items-center gap-3 my-2">
      <span className="text-2xl font-black text-texto-2">{antes ?? '—'}</span>
      <ArrowRight size={18} className="text-tinte" />
      <span className="text-2xl font-black text-ok">{despues ?? '—'}</span>
      {unidad && <span className="text-xs text-texto-2 self-end mb-1">{unidad}</span>}
    </div>
  )
}

/* Bonos de un path agrupados por nivel, como en la vista de Rutas del home */

export function DetallePath({ path }) {
  if (!path) return null
  const bonos = path.bonos || []
  return (
    <div className="mt-3 space-y-2.5 border-t border-separador pt-3">
      {path.path_full_description && (
        <p className="text-xs text-texto-2 leading-relaxed">{txt(path, 'path_full_description')}</p>
      )}
      {[2, 5, 9, 15].map(n => {
        const nombre = path[`path_level_${n}_feature_name`]
        const descr  = txt(path, `path_level_${n}_description`)
        const bs     = bonos.filter(b => Number(b.level) === n)
        if (!nombre && !descr) return null
        return (
          <div key={n} className="border-l-2 border-tinte/30 pl-3 py-1">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-[12px] font-bold text-white bg-acento rounded px-1.5 py-0.5 shrink-0">{i18next.t('ficha:BloquesNivel.nivel', { n })}</span>
              <span className="text-xs font-bold text-texto">{nombre}</span>
            </div>
            {descr && <p className="text-xs text-texto-2 leading-relaxed mt-1">{descr}</p>}
            {bs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {bs.map(b => (
                  <span key={b.id} title={b.notes || undefined}
                    className="text-[12px] font-semibold text-texto bg-superficie border border-separador rounded-md px-1.5 py-0.5">
                    <span className="text-tinte">{TIPO_BONO[b.type] || legible(b.type)}</span>
                    {b.key && <span className="text-texto-2"> · {legible(b.key)}</span>}
                    {b.value && <span className="text-ok"> {b.value}</span>}
                    {b.resource_die && <span className="text-blue-700"> {b.resource_die}</span>}
                    {b.target && b.target !== 'trainer' && (
                      <span className="text-texto-2"> ({TARGET_BONO[b.target] || legible(b.target)})</span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* Bonos de ruta del nivel: los que exigen elegir muestran el selector, los
   fijos anuncian la skill, y el resto son narrativa (solo se listan). */
export function BonosDeRuta({ bonos, skillsList, elegidas, setElegidas, statsRuta = {}, setStatsRuta, preview, bondPreview, specs2, specSel2, setSpecSel2, yaProf = new Set() }) {
  const toggle = (bonusId, cuantas, nombre) => setElegidas(prev => {
    const act = prev[bonusId] || []
    if (act.includes(nombre)) return { ...prev, [bonusId]: act.filter(x => x !== nombre) }
    if (act.length >= cuantas) return prev
    return { ...prev, [bonusId]: [...act, nombre] }
  })
  return (
    <div className="space-y-2.5">
      {(bonos || []).map(b => {
        const r = b.regla
        if (!r) {
          // Narrativa: se muestra para que el jugador sepa qué ganó, sin acción
          return (
            <div key={b.path_bonus_id} className="text-[12px] text-texto-2 bg-superficie border border-separador rounded-lg px-2.5 py-1.5">
              <span className="font-semibold text-texto">{describirPathBonus(b).texto}</span>
              <span className="text-texto-2"> {' '}{i18next.t('ficha:BloquesNivel.loLlevaElDm')}</span>
            </div>
          )
        }
        if (r.modo === 'max_sr') {
          return (
            <div key={b.path_bonus_id} className="text-xs bg-ok/10 border border-green-200 rounded-lg px-2.5 py-1.5">
              <span className="font-bold text-green-800">{i18next.t('ficha:BloquesNivel.alMaximoDeSr', { valor: r.valor })}</span>
              <span className="text-texto-2"> {' '}{i18next.t('ficha:BloquesNivel.permanente')}</span>
            </div>
          )
        }
        if (r.modo === 'resource') {
          // No pide nada: se otorga al confirmar y se gestiona en el panel
          return (
            <div key={b.path_bonus_id} className="text-xs bg-ok/10 border border-green-200 rounded-lg px-2.5 py-1.5">
              <span className="font-bold text-green-800">{r.nombre}</span>
              <span className="text-texto-2"> {' '}{i18next.t('ficha:BloquesNivel.puntosGastablesLosVeras')}</span>
            </div>
          )
        }
        if (r.modo === 'stat_choice') {
          const sel = statsRuta[b.path_bonus_id] || ''
          return (
            <div key={b.path_bonus_id} className="border border-separador rounded-lg px-2.5 py-2">
              <p className="text-xs font-bold text-texto mb-1.5">
                {i18next.t('ficha:BloquesNivel.eligeUnaCaracteristica')}
                <span className="text-texto-2 font-normal">
                  {i18next.t('ficha:BloquesNivel.para', { v: ' ', valor: r.valor, v2: TARGET_BONO[r.target] || legible(r.target) })}
                </span>
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {STAT_KEYS.map(k => (
                  <button key={k} onClick={() => setStatsRuta(v => ({ ...v, [b.path_bonus_id]: k }))}
                    className={`text-xs font-bold px-2 py-2 rounded-lg border transition-colors ${
                      sel === k ? 'bg-ok border-ok text-white'
                                : 'border-separador text-texto hover:bg-relleno'}`}>
                    {STAT_LABEL[k]}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        if (r.modo === 'dice_resource') {
          // Como el recurso normal: no pide nada, se otorga al confirmar. Lo
          // propio suyo es el dado, que sube con los niveles.
          return (
            <div key={b.path_bonus_id} className="text-xs bg-ok/10 border border-green-200 rounded-lg px-2.5 py-1.5">
              <span className="font-bold text-green-800">{r.nombre}</span>
              <span className="text-texto"> · {r.dado}</span>
              <span className="text-texto-2"> {' '}{i18next.t('ficha:BloquesNivel.puntosGastablesLosVeras')}</span>
            </div>
          )
        }
        if (r.modo === 'spec_extra') {
          return (
            <div key={b.path_bonus_id} className="border border-separador rounded-lg px-2.5 py-2">
              <p className="text-xs font-bold text-texto mb-1.5">{i18next.t('ficha:BloquesNivel.ganasUnaEspecializacionMas')}</p>
              <SpecPicker specs={specs2} valor={specSel2} onPick={setSpecSel2} />
            </div>
          )
        }
        if (r.modo === 'bond') {
          const lista = bondPreview || []
          return (
            <div key={b.path_bonus_id} className="border border-separador rounded-lg px-2.5 py-2">
              <p className="text-xs font-bold text-texto mb-1.5">
                {i18next.t('ficha:BloquesNivel.tusPokemonConVinculo')}
              </p>
              {lista.length === 0 ? (
                <p className="text-[12px] text-texto-2 italic">
                  {i18next.t('ficha:BloquesNivel.ningunoDeTusPokemon')}
                </p>
              ) : (
                <div className="space-y-1">
                  {lista.map(x => (
                    <div key={x.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-texto">
                        <span className="font-semibold">{x.apodo}</span>
                        {x.es_starter && <span className="text-[12px] text-aviso"> {' '}{i18next.t('ficha:BloquesNivel.inicial')}</span>}
                        <span className="text-texto-2"> · {x.nombre}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-black text-blue-700 bg-blue-100 border border-blue-300 rounded px-1.5 py-0.5">
                        +{x.extra}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        }
        if (r.modo === 'stab') {
          const lista = preview || []
          return (
            <div key={b.path_bonus_id} className="border border-separador rounded-lg px-2.5 py-2">
              <p className="text-xs font-bold text-texto mb-1.5">
                {i18next.t('ficha:BloquesNivel.tusPokemonDelTipo')}
              </p>
              {lista.length === 0 ? (
                <p className="text-[12px] text-texto-2 italic">
                  {i18next.t('ficha:BloquesNivel.ningunoDeTusPokemon2')}
                </p>
              ) : (
                <div className="space-y-1">
                  {lista.map(x => (
                    <div key={x.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-texto">
                        <span className="font-semibold">{x.apodo}</span>
                        <span className="text-texto-2"> · {[x.tipo_1, x.tipo_2].filter(Boolean).join(' / ')}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-black text-ok bg-ok/10 border border-green-200 rounded px-1.5 py-0.5">
                        STAB +{x.extra}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        }
        if (r.modo === 'fija') {
          return (
            <div key={b.path_bonus_id} className="text-xs bg-ok/10 border border-green-200 rounded-lg px-2.5 py-1.5">
              <span className="font-bold text-green-800">
                {r.valor === 'expert' ? i18next.t('ficha:BloquesNivel.experiencia') : i18next.t('ficha:BloquesNivel.proficiencia')} en {skillLegible(r.llave)}
              </span>
              {r.target !== 'trainer' && (
                <span className="text-texto-2"> ({TARGET_BONO[r.target] || legible(r.target)})</span>
              )}
            </div>
          )
        }
        // Solo 'elegir' pide habilidades. Antes este era el caso POR DEFECTO, y
        // cualquier modo que el modal no conociera acababa aquí pidiéndolas: un
        // bono de Battle Dice mostraba un selector de habilidades que no venía a
        // cuento. Un modo desconocido se muestra ahora como narrativa, que es lo
        // mismo que se hace cuando no hay regla.
        if (r.modo !== 'elegir') {
          return (
            <div key={b.path_bonus_id} className="text-[12px] text-texto-2 bg-superficie border border-separador rounded-lg px-2.5 py-1.5">
              <span className="font-semibold text-texto">{describirPathBonus(b).texto}</span>
              <span className="text-texto-2"> {' '}{i18next.t('ficha:BloquesNivel.loLlevaElDm')}</span>
            </div>
          )
        }
        const sel = elegidas[b.path_bonus_id] || []
        return (
          <div key={b.path_bonus_id} className="border border-separador rounded-lg px-2.5 py-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-texto">
                {i18next.t('ficha:BloquesNivel.eligeHabilidad', { cuantas: r.cuantas, v: r.cuantas > 1 ? 'es' : '' })}
                {r.target !== 'trainer' && (
                  <span className="text-texto-2 font-normal"> {' '}{i18next.t('ficha:BloquesNivel.para2', { v: TARGET_BONO[r.target] || legible(r.target) })}</span>
                )}
              </span>
              <span className="text-[12px] font-bold text-texto-2">{sel.length}/{r.cuantas}</span>
            </div>
            <SkillPickMany skills={skillsList} proficientNames={yaProf} kind="prof"
              count={r.cuantas} chosen={sel}
              onToggle={n => toggle(b.path_bonus_id, r.cuantas, n)} disabled={false} />
          </div>
        )
      })}
    </div>
  )
}
