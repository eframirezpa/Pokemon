// Ventana de subida de nivel del entrenador. No se puede cerrar: solo se sale
// confirmando, porque las mejoras se pierden si no se aplican.
//
// Se resuelve UN NIVEL A LA VEZ, del más bajo al más alto. Cada nivel trae una
// o varias features separadas por coma en trainer_levels.trainer_level_features,
// y cada una se pinta distinta. El backend valida lo mismo que se valida aquí.
import { txt } from '../lib/txt'
import { useState, useEffect, useMemo } from 'react'
import i18next from 'i18next'
import { Plus, Minus, Award } from 'lucide-react'
import { apiFetch } from '../api'
import MasterPokemonFeats from './MasterPokemonFeats'
import { clasificarPathBonus } from '../lib/pathBonus'
import BotonDado from './dados/BotonDado'
import PokeballSpinner from './PokeballSpinner'
import { ASI_PUNTOS, F, STAT_CAP, STAT_KEYS, STAT_LABEL, fmtMod, norm, skillsProficientes } from '../lib/trainerLevelUp'
import { Bloque, BonosDeRuta, DeA, DetallePath, SpecPicker } from './trainerLevelUp/BloquesNivel'

// Se monta con key={pending.id}: al pasar al siguiente nivel el componente se
// remonta y las elecciones del anterior se van solas, sin efecto de limpieza.
export default function TrainerLevelUpModal({ personajeId, pending, onConfirmed }) {
  const p = pending
  const features = (p.features_lista || []).map(norm)
  const has = (f) => features.includes(f)

  const [stats, setStats]   = useState(null)
  const [yaProf, setYaProf] = useState(new Set())  // skills en las que ya es proficiente
  const [specs, setSpecs]   = useState([])
  const [paths, setPaths]   = useState([])
  const [adds, setAdds]     = useState({})
  const [specSel, setSpecSel] = useState('')
  const [savSel, setSavSel]   = useState('')
  const [pathSel, setPathSel] = useState('')
  const [hpRoll, setHpRoll] = useState('')   // tirada del dado de golpe
  const [hpFijo, setHpFijo] = useState(false) // salió del dado de la app: ya no se cambia
  const [skillsList, setSkillsList] = useState([])
  const [pathSkills, setPathSkills] = useState({}) // { path_bonus_id: [nombres] }
  const [pathSpec, setPathSpec] = useState('')     // especialización que pide un bono de ruta
  const [alerta, setAlerta] = useState(false)      // confirmación irreversible del path
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState('')

  useEffect(() => {
    apiFetch(`/personaje/${personajeId}/full`).then(r => r.json())
      .then(d => { setStats(d?.stats || null); setYaProf(skillsProficientes(d)) })
      .catch(() => { setStats(null); setYaProf(new Set()) })
  }, [personajeId])

  // Se carga si lo pide la feature del nivel O un bono de la ruta
  useEffect(() => {
    apiFetch(`/personaje/${personajeId}/improvements/specializations`).then(r => r.json())
      .then(d => setSpecs(Array.isArray(d) ? d : [])).catch(() => setSpecs([]))
  }, [personajeId, p.id])

  useEffect(() => {
    if (!has(F.PATH)) return
    apiFetch('/paths').then(r => r.json())
      .then(d => setPaths(Array.isArray(d) ? d : [])).catch(() => setPaths([]))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  }, [p.id])

  useEffect(() => {
    apiFetch('/skills').then(r => r.json())
      .then(d => setSkillsList(Array.isArray(d) ? d : [])).catch(() => setSkillsList([]))
  }, [])

  // Un feat cuesta los 2 puntos del ASI, igual que en los Pokémon: o se
  // reparten en características, o se cambian por un rasgo.
  const [featsElegidos, setFeatsElegidos] = useState([])
  // El rasgo del Epic Boon (nivel 19) va aparte: NO cuesta puntos, es la
  // feature del nivel, así que no entra en la cuenta del ASI.
  const [boonElegido, setBoonElegido] = useState([])
  // Característica elegida en los bonos de ruta que la piden: { bonus_id: 'dex' }
  const [statsRuta, setStatsRuta] = useState({})
  const costeFeat = featsElegidos.length > 0 ? ASI_PUNTOS : 0
  const usados = STAT_KEYS.reduce((s, k) => s + (adds[k] || 0), 0) + costeFeat
  const restantes = ASI_PUNTOS - usados
  const base = (k) => Number(stats?.[`personaje_${k}`]) || 0
  const bonus = (k) => Number(stats?.[`personaje_${k}_bonus`]) || 0
  const valor = (k) => base(k) + (adds[k] || 0)
  const modOf = (k) => Math.floor((valor(k) + bonus(k) - 10) / 2)
  const inc = (k) => { if (restantes > 0 && valor(k) < STAT_CAP) setAdds(a => ({ ...a, [k]: (a[k] || 0) + 1 })) }
  const dec = (k) => { if ((adds[k] || 0) > 0) setAdds(a => ({ ...a, [k]: a[k] - 1 })) }

  const pathElegido = useMemo(
    () => paths.find(x => String(x.path_id) === String(pathSel)) || null, [paths, pathSel])

  // En el nivel donde se ELIGE la ruta, sus bonos vienen del path seleccionado
  // en el select; en los demás, del pendiente, que ya trae la ruta guardada.
  const bonosDelNivel = useMemo(() => {
    if (has(F.PATH)) {
      return (pathElegido?.bonos || [])
        .filter(b => Number(b.level) === Number(p.lvl))
        .map(b => ({
          path_bonus_id: b.id, path_bonus_type: b.type, path_bonus_key: b.key,
          path_bonus_value: b.value, path_bonus_target: b.target,
          path_bonus_resource_die: b.resource_die,
          regla: clasificarPathBonus(b),
        }))
    }
    return p.path_bonos || []
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  }, [pathElegido, p.lvl, p.path_bonos])

  // Qué falta para poder confirmar
  const dadoMax = Number(p.hit_dice_max) || 0
  const rollNum = Math.floor(Number(hpRoll))
  const rollOk  = Number.isFinite(rollNum) && rollNum >= 1 && (dadoMax === 0 || rollNum <= dadoMax)

  const faltante = (() => {
    if (!rollOk) return i18next.t('ficha:TrainerLevelUpModal.faltaLaTiradaDel')
    if (has(F.ASI) && restantes !== 0) return i18next.t('ficha:TrainerLevelUpModal.faltanPuntoSPor', { restantes })
    if (has(F.SPEC) && !specSel) return i18next.t('ficha:TrainerLevelUpModal.eligeUnaEspecializacion')
    if (has(F.RESOLVE) && !savSel && (p.saving_disponibles || []).length > 0) return i18next.t('ficha:TrainerLevelUpModal.eligeUnaTiradaDe')
    if (has(F.BOON) && boonElegido.length === 0) return i18next.t('ficha:TrainerLevelUpModal.eligeUnRasgo')
    if (has(F.PATH) && !pathSel) return i18next.t('ficha:TrainerLevelUpModal.eligeTuClase')
    // Los bonos de ruta que exigen elegir: solo aplican si ya hay ruta. En el
    // nivel 2 la ruta se está eligiendo ahora, así que los suyos salen del
    // catálogo cargado en el select, no del pendiente.
    for (const b of bonosDelNivel) {
      const r = b.regla
      if (r?.modo !== 'elegir') continue
      const n = (pathSkills[b.path_bonus_id] || []).length
      if (n !== r.cuantas) return i18next.t('ficha:TrainerLevelUpModal.eligeHabilidadEsDel', { cuantas: r.cuantas })
    }
    const pideStat = bonosDelNivel.find(b => b.regla?.modo === 'stat_choice')
    if (pideStat && !statsRuta[pideStat.path_bonus_id]) return i18next.t('ficha:TrainerLevelUpModal.eligeUnaCaracteristica')
    if (bonosDelNivel.some(b => b.regla?.modo === 'spec_extra') && !pathSpec) {
      return i18next.t('ficha:TrainerLevelUpModal.eligeLaEspecializacionDel')
    }
    return null
  })()

  const confirmar = async () => {
    if (faltante || busy) return
    setBusy(true); setError('')
    try {
      const body = { hp_roll: rollNum }
      if (has(F.ASI)) {
        body.asi = adds
        if (featsElegidos[0]) {
          body.feat = { feat_id: featsElegidos[0].feat_id, bonos: featsElegidos[0].bonos }
        }
      }
      if (has(F.BOON) && boonElegido[0]) {
        body.boon = { feat_id: boonElegido[0].feat_id, bonos: boonElegido[0].bonos }
      }
      if (has(F.SPEC))    body.specialization_id = Number(specSel)
      if (has(F.RESOLVE) && savSel) body.saving = savSel
      if (has(F.PATH))    body.path_id = Number(pathSel)
      if (Object.keys(pathSkills).length) body.path_skills = pathSkills
      if (Object.keys(statsRuta).length) body.path_stats = statsRuta
      if (pathSpec) body.path_specialization_id = Number(pathSpec)
      const res = await apiFetch(`/personaje/${personajeId}/improvements/${p.id}/confirm`,
        { method: 'POST', body: JSON.stringify(body) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setError(j.error || i18next.t('ficha:TrainerLevelUpModal.noSePudoConfirmar'))
        return
      }
      onConfirmed()
    } catch { setError(i18next.t('ficha:TrainerLevelUpModal.noSePudoConfirmar')) }
    // El indicador se apaga PASE LO QUE PASE, también al confirmar bien.
    //
    // Antes solo se apagaba en los caminos de error, y el de éxito confiaba en
    // que el padre cerrara o reemplazara esta ventana. Cuando eso no ocurría
    // -porque la recarga de la lista fallaba, o porque un modulo roto dejaba la
    // pantalla a medias- el botón se quedaba girando para siempre, sin decir
    // nada. Apagarlo aquí no molesta si la ventana se va a cerrar igual.
    finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-lg max-h-[90vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador shrink-0 bg-acento text-white">
          <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">{i18next.t('ficha:TrainerLevelUpModal.subisteDeNivel')}</p>
          <h3 className="text-xl font-black">{i18next.t('ficha:TrainerLevelUpModal.nivel', { lvl: p.lvl })}</h3>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {p.descripcion && (
            <p className="text-xs text-texto-2 leading-relaxed bg-superficie border border-separador rounded-lg px-3 py-2">
              {p.descripcion}
            </p>
          )}

          {/* Dado de golpe: se tira en todos los niveles, como en los Pokémon.
              Lo tirado sube el HP máximo y el actual a la vez. */}
          <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.dadoDeGolpe', { v: p.hit_dice ? ` (${p.hit_dice})` : '' })}>
            <p className="text-xs text-texto-2 mb-2">
              {i18next.t('ficha:TrainerLevelUpModal.arrojaUnDadoDe', { v: dadoMax || '?' })}
            </p>
            <div className="flex items-center gap-2">
              <input type="number" min={1} max={dadoMax || undefined} value={hpRoll}
                onChange={e => setHpRoll(e.target.value)} readOnly={hpFijo} placeholder={`1 a ${dadoMax || '?'}`}
                className="w-28 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              {!hpFijo && <BotonDado notacion={dadoMax ? `1d${dadoMax}` : null} etiqueta={i18next.t('ficha:TrainerLevelUpModal.dadoDeGolpeSubida')}
                onResultado={v => { setHpRoll(String(v)); setHpFijo(true) }} className="w-9 h-9" />}
              {hpFijo && <span className="text-[12px] text-texto-2">{i18next.t('ficha:TrainerLevelUpModal.tiradoConLaApp')}</span>}
            </div>
            {hpRoll !== '' && !rollOk && (
              <p className="text-[12px] text-tinte font-medium mt-1">{i18next.t('ficha:TrainerLevelUpModal.debeSerUnNumero', { dadoMax })}</p>
            )}
          </Bloque>

          {/* 1. Control Upgrade — informa el cambio de SR */}
          {has(F.CONTROL) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.controlUpgrade')}>
              <p className="text-xs text-texto-2">{i18next.t('ficha:TrainerLevelUpModal.speciesRatingMaximoQue')}</p>
              <DeA antes={p.max_sr_previo} despues={p.max_sr} unidad="SR" />
            </Bloque>
          )}

          {/* 4. Pokeslot — informa el cambio de ranuras */}
          {has(F.POKESLOT) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.pokeslot')}>
              <p className="text-xs text-texto-2">{i18next.t('ficha:TrainerLevelUpModal.ranurasDePokemonEn')}</p>
              <DeA antes={p.pokeslots_previo} despues={p.pokeslots} unidad="slots" />
            </Bloque>
          )}

          {/* 2. ASI — 2 puntos, mismo manejo que los Pokémon */}
          {has(F.ASI) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.abilityScoreImprovement')}>
              <div className="flex items-center justify-between bg-peligro/10 border border-peligro/30 rounded-xl px-4 py-2 mb-2">
                <span className="text-sm font-bold text-tinte">{i18next.t('ficha:TrainerLevelUpModal.puntosDisponibles')}</span>
                <span className="text-2xl font-black text-tinte">{restantes}</span>
              </div>
              {!stats ? (
                <p className="text-xs text-texto-2 italic">{i18next.t('ficha:TrainerLevelUpModal.cargandoAtributos')}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {STAT_KEYS.map(k => (
                    <div key={k} className="flex items-center justify-between bg-superficie border border-separador rounded-lg px-3 py-2">
                      <div className="min-w-0">
                        <span className="text-xs font-black text-texto">{STAT_LABEL[k]}</span>
                        <span className="text-sm font-bold text-texto ml-2">{valor(k)}</span>
                        {(adds[k] || 0) > 0 && <span className="text-[12px] font-bold text-ok ml-1">+{adds[k]}</span>}
                        <span className="text-[12px] text-texto-2 ml-1">({fmtMod(modOf(k))})</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => dec(k)} disabled={(adds[k] || 0) <= 0} title={i18next.t('ficha:TrainerLevelUpModal.quitarPunto')}
                          className="w-6 h-6 flex items-center justify-center rounded-md border border-separador text-texto-2 hover:bg-relleno disabled:opacity-30"><Minus size={13} /></button>
                        <button onClick={() => inc(k)} disabled={restantes <= 0 || valor(k) >= STAT_CAP} title={i18next.t('ficha:TrainerLevelUpModal.agregarPunto')}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-acento text-white hover:bg-acento-hover disabled:opacity-30"><Plus size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Alternativa a repartir puntos: un rasgo por los 2 puntos.
                  Se ofrecen los de origen y los generales, que son los que
                  puede tomar un entrenador. */}
              <div className="mb-3">
                <MasterPokemonFeats
                  feats={featsElegidos} setFeats={setFeatsElegidos} level={p.lvl}
                  stats={stats} skills={[]} skillsList={skillsList}
                  tipos="Origin,General"
                  maxFeats={featsElegidos.length > 0 ? 1 : (usados === 0 ? 1 : 0)} />
                {featsElegidos.length === 0 && usados > 0 && (
                  <p className="text-[12px] text-texto-2 mt-1">
                    {i18next.t('ficha:TrainerLevelUpModal.unRasgoCuestaLos', { ASI_PUNTOS })}
                  </p>
                )}
              </div>

            </Bloque>
          )}

          {/* 3. Specialization — una que no tenga */}
          {has(F.SPEC) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.especializacion')}>
              <SpecPicker specs={specs} valor={specSel} onPick={setSpecSel} />
            </Bloque>
          )}

          {/* 5. Trainer's Resolve — proficiencia en una salvación que no tenga */}
          {has(F.RESOLVE) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.trainerSResolve')}>
              {(p.saving_disponibles || []).length === 0 ? (
                <p className="text-xs text-texto-2 italic">{i18next.t('ficha:TrainerLevelUpModal.yaEresProficienteEn')}</p>
              ) : (
                <>
                  <p className="text-xs text-texto-2 mb-2">{i18next.t('ficha:TrainerLevelUpModal.ganasProficienciaEnUna')}</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(p.saving_disponibles || []).map(k => (
                      <button key={k} onClick={() => setSavSel(k)}
                        className={`text-xs font-bold px-2 py-2 rounded-lg border transition-colors ${
                          savSel === k ? 'bg-ok border-ok text-white' : 'border-separador text-texto hover:bg-relleno'}`}>
                        {STAT_LABEL[k]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Bloque>
          )}

          {/* 8. Trainer Path — se elige y se muestra, pero todavía no se persiste */}
          {has(F.PATH) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.escogeTuClase')} icon={Award}>
              <select value={pathSel} onChange={e => setPathSel(e.target.value)}
                className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50">
                <option value="" className="text-texto">{i18next.t('ficha:TrainerLevelUpModal.eligeUnaRuta')}</option>
                {paths.map(x => <option key={x.path_id} value={x.path_id} className="text-texto">{x.path_name}</option>)}
              </select>
              <DetallePath path={pathElegido} />
              {pathElegido && bonosDelNivel.length > 0 && (
                <div className="mt-3 border-t border-separador pt-3">
                  <p className="text-xs font-black uppercase tracking-widest text-texto-2 mb-2">{i18next.t('ficha:TrainerLevelUpModal.loQueGanasAhora')}</p>
                  <BonosDeRuta bonos={bonosDelNivel} skillsList={skillsList}
                    elegidas={pathSkills} setElegidas={setPathSkills} statsRuta={statsRuta} setStatsRuta={setStatsRuta}
                    preview={p.stab_preview} bondPreview={p.bond_preview}
                    specs2={specs} specSel2={pathSpec} setSpecSel2={setPathSpec} yaProf={yaProf} />
                </div>
              )}
              {pathElegido && (
                <p className="text-[12px] text-aviso bg-aviso/10 border border-aviso/30 rounded-lg px-2.5 py-1.5 mt-3">
                  {i18next.t('ficha:TrainerLevelUpModal.laRutaNoSe')}
                </p>
              )}
            </Bloque>
          )}

          {/* 9. Trainer Path Feature — depende de la ruta, que aún no se persiste */}
          {has(F.PATH_FEAT) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.rasgoDeRuta', { v: p.path_name ? ` — ${p.path_name}` : '' })} icon={Award}>
              {!p.path_name ? (
                <p className="text-sm font-bold text-aviso bg-aviso/10 border border-aviso/30 rounded-lg px-3 py-2">
                  {i18next.t('ficha:TrainerLevelUpModal.primeroDebesElegirTu')}
                </p>
              ) : (
                <>
                  {p.path_rasgo?.nombre && (
                    <p className="text-sm font-black text-texto">{p.path_rasgo.nombre}</p>
                  )}
                  {p.path_rasgo?.descripcion && (
                    <p className="text-xs text-texto-2 leading-relaxed mt-1">{p.path_rasgo.fuente ? txt(p.path_rasgo.fuente, p.path_rasgo.fuente.campo) : p.path_rasgo.descripcion}</p>
                  )}
                  {bonosDelNivel.length > 0 && (
                    <div className="mt-2">
                      <BonosDeRuta bonos={bonosDelNivel} skillsList={skillsList}
                        elegidas={pathSkills} setElegidas={setPathSkills} statsRuta={statsRuta} setStatsRuta={setStatsRuta}
                        preview={p.stab_preview} bondPreview={p.bond_preview}
                    specs2={specs} specSel2={pathSpec} setSpecSel2={setPathSpec} yaProf={yaProf} />
                    </div>
                  )}
                </>
              )}
            </Bloque>
          )}

          {/* 6, 7 y Pokemon Tracker — solo aviso */}
          {has(F.BOON) && (
            <Bloque titulo={i18next.t('ficha:TrainerLevelUpModal.epicBoon')} icon={Award}>
              <p className="text-sm font-bold text-ok mb-2">{i18next.t('ficha:TrainerLevelUpModal.felicidadesGanasteEpicBoon')}</p>
              <p className="text-xs text-texto-2 mb-2">
                {i18next.t('ficha:TrainerLevelUpModal.eligeUnRasgoLos')}
              </p>
              <MasterPokemonFeats
                feats={boonElegido} setFeats={setBoonElegido} level={p.lvl}
                stats={stats} skills={[]} skillsList={skillsList}
                tipos="Origin,General,Epic Boon"
                maxFeats={1} />
            </Bloque>
          )}
          {/* Features de nivel con contador: el texto lo manda el backend, que
              es donde vive el catálogo de estas mejoras. */}
          {(p.feature_nivel || []).map(f => (
            <Bloque key={f.nombre} titulo={f.nombre} icon={Award}>
              <p className="text-sm font-bold text-ok mb-1.5">{i18next.t('ficha:TrainerLevelUpModal.felicidadesGanaste', { nombre: f.nombre })}</p>
              <p className="text-xs text-texto-2 leading-relaxed">{f.texto}</p>
              {/* La expertise entra sola al confirmar. Si aún no era proficiente
                  se le da también la proficiencia: sin ella la expertise no
                  suma nada, porque duplica un bono que no tiene. */}
              {f.nombre === 'Pokemon Tracker' && (
                <p className="mt-2 text-xs font-semibold text-ok">
                  {p.animal_handling_prof
                    ? i18next.t('ficha:TrainerLevelUpModal.ademasGanasExpertiseEn')
                    : i18next.t('ficha:TrainerLevelUpModal.ademasGanasProficienciaY')}
                </p>
              )}
            </Bloque>
          ))}

          {error && <p className="text-xs text-peligro font-medium">{error}</p>}
        </div>

        {/* Sin botón de cerrar: la única salida es confirmar */}
        <div className="px-5 py-3 border-t border-separador flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-texto-2">{faltante || i18next.t('ficha:TrainerLevelUpModal.todoListo')}</span>
          <button onClick={() => (has(F.PATH) ? setAlerta(true) : confirmar())} disabled={!!faltante || busy}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 rounded-lg transition-colors">
            {busy && <PokeballSpinner size={15} />} {' '}{i18next.t('ficha:TrainerLevelUpModal.confirmar')}
          </button>
        </div>
      </div>

      {/* Elegir ruta no se puede deshacer: se pide confirmación aparte */}
      {alerta && (
        <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto">{i18next.t('ficha:TrainerLevelUpModal.confirmarRuta')}</h3>
            </div>
            <div className="px-5 py-4 space-y-2">
              <p className="text-sm text-texto">
                {i18next.t('ficha:TrainerLevelUpModal.vasAElegir')}{' '} <span className="font-bold text-tinte">{pathElegido?.path_name}</span> {' '}{i18next.t('ficha:TrainerLevelUpModal.comoTuTrainerPath')}
              </p>
              <p className="text-xs text-aviso bg-aviso/10 border border-aviso/30 rounded-lg px-3 py-2">
                {i18next.t('ficha:TrainerLevelUpModal.estaAccion')}{' '} <span className="font-bold">{i18next.t('ficha:TrainerLevelUpModal.noSePuedeDeshacer')}</span>.
              </p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
              <button onClick={() => setAlerta(false)} disabled={busy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">{i18next.t('ficha:TrainerLevelUpModal.cancelar')}</button>
              <button onClick={confirmar} disabled={busy}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {busy && <PokeballSpinner size={15} />} {' '}{i18next.t('ficha:TrainerLevelUpModal.confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
