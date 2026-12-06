import { useState } from 'react'
import i18next from 'i18next'
import { Heart, Stethoscope } from 'lucide-react'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'
import BotonDado from '../dados/BotonDado'
import FilaObjetivo from './FilaObjetivo'
import { leerEstados } from '../../lib/estados'
import { construirSkillsTrainer } from '../../lib/trainerStats'

// Curación que da la ruta del entrenador (Nurse), dentro del panel de items:
//
//   Golosina del Pokéchef → como una poción: se elige a quién, se tira y cura.
//                           Gasta un uso del rasgo (se reponen al descanso largo).
//   Field Medic           → prueba de Medicine contra la DC para quitar un estado
//                           no volátil a un Pokémon. Es una acción: no tiene usos.
//
// ruta: lo que devuelve /personaje/:id/curacion-ruta
//   { bono_pokemon, golosina: {...}|null, primeros_auxilios: {...}|null }
const NO_VOLATILES = ['paralizado', 'dormido', 'envenenado', 'envenenado_grave', 'quemado', 'congelado']
const noVolatiles = (texto) => leerEstados(texto).filter(x => NO_VOLATILES.includes(x.clave))

export default function CuracionRuta({ personajeId, partidaId, getPresentes, bloqueado, ruta, onCambio, onCurado }) {
  const [usando, setUsando] = useState(null)   // 'golosina' | 'auxilios'
  const [party, setParty] = useState(null)
  const [objetivo, setObjetivo] = useState(null)
  const [estadoSel, setEstadoSel] = useState(null)
  const [tirada, setTirada] = useState('')
  const [bonoMedicina, setBonoMedicina] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const golosina = ruta?.golosina || null
  const auxilios = ruta?.primeros_auxilios || null
  if (!golosina && !auxilios) return null

  const abrir = (que) => {
    setUsando(que); setObjetivo(null); setEstadoSel(null); setTirada(''); setError(''); setAviso('')
    if (!partidaId) { setParty([]); return }
    setParty(null)
    apiFetch(`/personaje/party?id_partida=${partidaId}`).then(r => r.json())
      .then(d => {
        const conectados = new Set((getPresentes?.() || []).filter(p => p.personaje_id != null).map(p => String(p.personaje_id)))
        setParty((Array.isArray(d) ? d : []).filter(c => conectados.has(String(c.id_personaje))))
      })
      .catch(() => { setParty([]); setError(i18next.t('ficha:CuracionRuta.noSePudoCargar')) })
    // El bono de Medicine sale de la ficha, como en el resto de la mesa
    if (que === 'auxilios') {
      apiFetch(`/personaje/${personajeId}/full`).then(r => r.json())
        .then(d => setBonoMedicina(construirSkillsTrainer(d).skills.find(s => s.name === 'Medicine')?.mod ?? 0))
        .catch(() => setBonoMedicina(0))
    }
  }

  const enviar = async () => {
    if (!objetivo || busy) return
    setBusy(true); setError('')
    try {
      const url = usando === 'golosina' ? 'golosina' : 'primeros-auxilios'
      const res = await apiFetch(`/personaje/${personajeId}/curacion-ruta/${url}`, {
        method: 'POST',
        body: JSON.stringify({ ...objetivo, tirada: Number(tirada), estado: estadoSel ?? undefined }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { setError(j.error || i18next.t('ficha:CuracionRuta.noSePudoUsar')); return }
      if (usando === 'golosina') {
        onCambio?.({ ...ruta, golosina: { ...golosina, actual: j.cantidad } })
        setAviso(`${j.objetivo} recuperó ${j.curado} HP${j.bono_ruta ? i18next.t('ficha:CuracionRuta.porNurse', { bono_ruta: j.bono_ruta }) : ''}`)
      } else {
        setAviso(j.exito
          ? i18next.t('ficha:CuracionRuta.seCuroDeMedicine', { objetivo: j.objetivo, v: leerEstados(j.curados.join(','))[0]?.label || j.curados[0], total: j.total, dc: j.dc })
          : i18next.t('ficha:CuracionRuta.noLoLograMedicine', { total: j.total, dc: j.dc }))
      }
      onCurado?.(j, objetivo, { item_name: usando === 'golosina' ? golosina.nombre : auxilios.nombre })
      setUsando(null)
    } catch { setError(i18next.t('ficha:CuracionRuta.noSePudoUsar')) } finally { setBusy(false) }
  }

  const fila = (icono, nombre, sub, onUsar, deshabilitado) => (
    <div className="bg-superficie rounded-lg px-2 py-1.5 flex items-center justify-between gap-2">
      <span className="min-w-0 flex-1 text-white text-xs font-medium truncate flex items-center gap-1.5">{icono} {nombre}</span>
      <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-violet-200 border border-violet-500/40 rounded px-1.5 py-0.5">{i18next.t('ficha:CuracionRuta.ruta')}</span>
      {sub && <span className="text-[10px] font-black tabular-nums text-texto shrink-0">{sub}</span>}
      <button onClick={onUsar} disabled={!!bloqueado || deshabilitado} title={bloqueado || undefined}
        className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2 py-1 rounded-md transition-colors">
        {i18next.t('ficha:CuracionRuta.usar')}
      </button>
    </div>
  )

  const listaParty = (render) => party === null
    ? <p className="px-5 py-3 text-xs text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:CuracionRuta.cargando')}</p>
    : party.length === 0
      ? <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:CuracionRuta.noHayNadieConectado')}</p>
      : party.map(render)

  const t = tirada === '' ? null : Number(tirada)
  const listo = usando === 'golosina'
    ? objetivo && t != null && t >= golosina.min && t <= golosina.max
    : objetivo && estadoSel && t != null && Number.isInteger(t)

  return (
    <>
      {golosina && fila(<Heart size={11} className="text-tinte shrink-0" />, golosina.nombre,
        `${golosina.actual}/${golosina.maximo}`, () => abrir('golosina'), golosina.actual < 1)}
      {auxilios && fila(<Stethoscope size={11} className="text-tinte shrink-0" />, auxilios.nombre,
        `DC ${auxilios.dc}`, () => abrir('auxilios'), false)}
      {aviso && !usando && <p className="text-[12px] text-ok font-medium flex items-center gap-1"><Heart size={11} /> {aviso}</p>}

      {usando && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget && !busy) setUsando(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto truncate">{usando === 'golosina' ? golosina.nombre : auxilios.nombre}</h3>
              <p className="text-[12px] text-texto-2">
                {usando === 'golosina'
                  ? i18next.t('ficha:CuracionRuta.quedanCuraDHp', { actual: golosina.actual, n: golosina.dados.n, caras: golosina.dados.caras, v: golosina.dados.mod ? ` + ${golosina.dados.mod}` : '' })
                  : i18next.t('ficha:CuracionRuta.pruebaDeMedicineDc', { dc: auxilios.dc })}
                {usando === 'golosina' && ruta.bono_pokemon > 0 && i18next.t('ficha:CuracionRuta.siEsUnPokemon', { bono_pokemon: ruta.bono_pokemon })}
              </p>
            </div>
            <div className="overflow-y-auto">
              <p className="px-5 pt-3 pb-1 text-[11px] font-black uppercase tracking-wider text-texto-2">{i18next.t('ficha:CuracionRuta.aQuien')}</p>
              {listaParty(ch => (
                <div key={ch.id_personaje} className="border-b border-separador">
                  {usando === 'golosina' && (
                    <FilaObjetivo nombre={ch.nombre_personaje || 'Jugador'} sub={i18next.t('ficha:CuracionRuta.entrenador')}
                      cur={ch.personaje_current_hp} max={ch.personaje_hp}
                      elegido={objetivo?.tipo === 'personaje' && objetivo.id_personaje === ch.id_personaje}
                      onClick={() => setObjetivo({ tipo: 'personaje', id_personaje: ch.id_personaje })} />
                  )}
                  {(ch.pokemons || []).map(pk => {
                    const cae = pk.pokemon_current_hp != null && Number(pk.pokemon_current_hp) <= 0
                    const sinEstado = usando === 'auxilios' && !noVolatiles(pk.personaje_pokemon_estados).length
                    return (
                      <FilaObjetivo key={pk.id_personaje_pokemon} nombre={pk.pokemon_apodo}
                        sub={`(${ch.nombre_personaje || i18next.t('ficha:CuracionRuta.jugador')})`} cur={pk.pokemon_current_hp} max={pk.pokemon_hp}
                        deshabilitado={usando === 'golosina' ? cae : sinEstado}
                        motivo={usando === 'golosina' ? i18next.t('ficha:CuracionRuta.unPokemonDebilitadoSolo') : i18next.t('ficha:CuracionRuta.noTieneUnEstado')}
                        elegido={objetivo?.id_personaje_pokemon === pk.id_personaje_pokemon}
                        onClick={() => { setObjetivo({ tipo: 'pokemon', id_personaje: ch.id_personaje, id_personaje_pokemon: pk.id_personaje_pokemon }); setEstadoSel(null) }} />
                    )
                  })}
                </div>
              ))}

              {usando === 'auxilios' && objetivo && (() => {
                const pk = party?.flatMap(c => c.pokemons || []).find(p => p.id_personaje_pokemon === objetivo.id_personaje_pokemon)
                return (
                  <div className="px-5 py-3 border-t border-separador">
                    <p className="text-[11px] font-black uppercase tracking-wider text-texto-2 mb-1.5">{i18next.t('ficha:CuracionRuta.queEstadoQuitas')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {noVolatiles(pk?.personaje_pokemon_estados).map(x => (
                        <button key={x.clave} onClick={() => setEstadoSel(x.clave)}
                          className={`px-2 py-1 rounded-lg text-xs font-semibold border ${estadoSel === x.clave ? 'bg-ok/15 border-ok/70 text-green-800' : 'border-separador text-texto hover:bg-relleno'}`}>
                          {x.icono} {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}

              <div className="px-5 py-3 border-t border-separador">
                <label className="block text-[11px] font-black uppercase tracking-wider text-texto-2 mb-1">
                  {usando === 'golosina'
                    ? i18next.t('ficha:CuracionRuta.resultadoDeLaTirada', { n: golosina.dados.n, caras: golosina.dados.caras, v: golosina.dados.mod ? ` + ${golosina.dados.mod}` : '' })
                    : i18next.t('ficha:CuracionRuta.pruebaDeMedicine1d20', { v: bonoMedicina >= 0 ? '+' : '-', v2: Math.abs(bonoMedicina) })}
                </label>
                <div className="flex items-center gap-2">
                  <input type="number" value={tirada} onChange={e => setTirada(e.target.value)}
                    placeholder={usando === 'golosina' ? `${golosina.min} a ${golosina.max}` : i18next.t('ficha:CuracionRuta.total')}
                    className="w-28 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                  <BotonDado
                    notacion={usando === 'golosina'
                      ? `${golosina.dados.n}d${golosina.dados.caras}${golosina.dados.mod ? `+${golosina.dados.mod}` : ''}`
                      : `1d20${bonoMedicina ? `${bonoMedicina > 0 ? '+' : ''}${bonoMedicina}` : ''}`}
                    etiqueta={usando === 'golosina' ? golosina.nombre : i18next.t('ficha:CuracionRuta.medicine')}
                    onResultado={v => setTirada(String(v))} />
                </div>
                {usando === 'golosina' && <p className="text-[12px] text-texto-2 mt-1">{i18next.t('ficha:CuracionRuta.conElModificadorIncluido', { min: golosina.min, max: golosina.max })}</p>}
              </div>
              {error && <p className="px-5 pb-3 text-xs text-peligro font-medium">{error}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={() => setUsando(null)} disabled={busy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:CuracionRuta.cancelar')}</button>
              <button onClick={enviar} disabled={busy || !listo}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-ok hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                {busy && <PokeballSpinner size={14} />} {usando === 'golosina' ? i18next.t('ficha:CuracionRuta.curar') : i18next.t('ficha:CuracionRuta.intentar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
