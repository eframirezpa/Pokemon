import { useEffect, useRef, useState } from 'react'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { useAutoConfirmar } from '../hooks/useAutoConfirmar'
import { AlertTriangle, Heart } from 'lucide-react'
import { apiFetch } from '../api'
import PokeballSpinner from './PokeballSpinner'
import { leerEstados } from '../lib/estados'
import BotonDado from './dados/BotonDado'
import TmUsoModal from './TmUsoModal'
import FilaObjetivo from './itemsPanel/FilaObjetivo'
import CuracionRuta from './itemsPanel/CuracionRuta'

// Items del entrenador dentro del panel de combate.
//
// Solo se listan los que se consumen en mesa: medicinas, bayas y TM. Las pokébolas,
// el equipo de entrenador, los objetos equipados y las piedras de evolución
// tienen sus propios flujos y no se gastan desde aquí.
//
// Los que curan HP de forma inmediata (pociones, bayas, aguas, revives) se
// aplican solos: se elige a quién, se anota la tirada si lleva dados y el
// servidor cura y gasta la unidad. El resto NO se aplica: lo resuelve el DM en
// la mesa y "Usar" solo descuenta una unidad, por eso el aviso es parte del
// flujo y no una nota al pie.
//
// Los TM van por su propio flujo (TmUsoModal): aprobación del DM en un long
// rest, a qué Pokémon se le enseña y, si tiene 4 movimientos, cuál olvida.
const TIPOS = ['medicine', 'berry', 'tm']
const esTm = (i) => String(i?.item_type || '').toLowerCase() === 'tm'

// bloqueado: motivo (estado que le impide actuar) → "Usar" queda apagado
export default function ItemsPanel({ personajeId, partidaId = null, onCurado = null, onTmAprendido = null, getPresentes = null, bloqueado = null }) {
  const [items, setItems]     = useState(null)
  const [abierto, setAbierto] = useState(null) // id con el detalle desplegado
  const [usando, setUsando]   = useState(null) // item en confirmación
  const [busy, setBusy]       = useState(false)
  const [error, setError]     = useState('')
  const [party, setParty]     = useState(null)   // objetivos posibles de un item curativo
  const [objetivo, setObjetivo] = useState(null) // { tipo, id_personaje, id_personaje_pokemon?, nombre }
  const [tirada, setTirada]   = useState('')
  // Con el dado de la app la tirada ya está decidida: en cuanto hay objetivo
  // se usa el item solo (pulsa "Curar", que conserva sus propios bloqueos)
  const botonCurar = useRef(null)
  const auto = useAutoConfirmar(!!usando && tirada !== '' && !!objetivo && !busy, () => {
    const b = botonCurar.current
    if (b && !b.disabled) b.click()
  }, 1000)
  const [aviso, setAviso]     = useState('')
  const [moves, setMoves]     = useState(null)   // movimientos del Pokémon elegido (items de PP a un movimiento)
  const [moveSel, setMoveSel] = useState(null)
  const [estadoSel, setEstadoSel] = useState(null) // Lum Berry: qué estado curar
  const [tmUso, setTmUso] = useState(null) // TM en uso (su propia ventana)
  // Curación de la ruta (Nurse): +WIS al curar Pokémon, golosina y Field Medic
  const [ruta, setRuta] = useState(null)

  useEffect(() => {
    let vivo = true
    apiFetch(`/personaje/${personajeId}/equipo`)
      .then(r => r.json())
      .then(d => {
        if (!vivo) return
        const lista = (Array.isArray(d) ? d : [])
          .filter(i => TIPOS.includes(String(i.item_type || '').toLowerCase()))
          .filter(i => Number(i.cantidad) > 0)
        setItems(lista)
      })
      .catch(() => { if (vivo) { setItems([]); setError(i18next.t('ficha:ItemsPanel.noSePudieronCargar')) } })
    apiFetch(`/personaje/${personajeId}/curacion-ruta`).then(r => (r.ok ? r.json() : null))
      .then(d => { if (vivo) setRuta(d) }).catch(() => {})
    return () => { vivo = false }
  }, [personajeId])

  const abrirUso = (i) => {
    if (esTm(i)) { setError(''); setTmUso(i); return }
    auto.desarmar(); setUsando(i); setError(''); setObjetivo(null); setTirada(''); setMoves(null); setMoveSel(null); setEstadoSel(null)
    // Sin partidaId no hay a quién aplicarlo: se muestra vacío en vez de quedarse cargando
    if ((i.curacion || i.pp || i.estado) && !partidaId) setParty([])
    if ((i.curacion || i.pp || i.estado) && partidaId) {
      setParty(null)
      apiFetch(`/personaje/party?id_partida=${partidaId}`).then(r => r.json())
        .then(d => {
          // Solo quien está conectado a la partida: es el mismo criterio del panel de Party
          const conectados = new Set((getPresentes?.() || []).filter(p => p.personaje_id != null).map(p => String(p.personaje_id)))
          setParty((Array.isArray(d) ? d : []).filter(c => conectados.has(String(c.id_personaje))))
        })
        .catch(() => { setParty([]); setError(i18next.t('ficha:ItemsPanel.noSePudoCargar')) })
    }
  }

  // Item de PP a un solo movimiento: al elegir el Pokémon se cargan sus movimientos
  const elegirPokemonPP = (ch, pk) => {
    setObjetivo({ tipo: 'pokemon', id_personaje: ch.id_personaje, id_personaje_pokemon: pk.id_personaje_pokemon })
    setMoveSel(null)
    if (usando?.pp?.todos) return
    setMoves(null)
    apiFetch(`/personaje/${ch.id_personaje}/pokemon/${pk.id_personaje_pokemon}`).then(r => r.json())
      .then(d => setMoves(Array.isArray(d?.moves) ? d.moves : []))
      .catch(() => setMoves([]))
  }

  const curar = async () => {
    if (!usando || !objetivo || busy) return
    setBusy(true); setError('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/equipo/${usando.id_personaje_equipo}/usar`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: objetivo.tipo, id_personaje: objetivo.id_personaje,
          id_personaje_pokemon: objetivo.id_personaje_pokemon, id_move: moveSel ?? undefined, estado: estadoSel ?? undefined,
          tirada: usando.curacion?.dados ? Number(tirada) : undefined,
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { setError(j.error || i18next.t('ficha:ItemsPanel.noSePudoUsar')); return }
      setItems(prev => (prev || [])
        .map(i => i.id_personaje_equipo === usando.id_personaje_equipo ? { ...i, cantidad: j.cantidad } : i)
        .filter(i => Number(i.cantidad) > 0))
      setAviso(j.tipoEfecto === 'estado'
        ? i18next.t('ficha:ItemsPanel.seCuroDe', { objetivo: j.objetivo, v: j.curados.join(', ') })
        : j.tipoEfecto === 'pp'
        ? i18next.t('ficha:ItemsPanel.recuperoPp', { objetivo: j.objetivo, restaurado: j.restaurado })
        : `${j.objetivo} recuperó ${j.curado} HP${j.bono_ruta ? i18next.t('ficha:ItemsPanel.porNurse', { bono_ruta: j.bono_ruta }) : ''}`)
      onCurado?.(j, objetivo, usando)
      setUsando(null)
    } catch { setError(i18next.t('ficha:ItemsPanel.noSePudoUsar')) }
    finally { setBusy(false) }
  }

  const confirmarUso = async () => {
    if (!usando || busy) return
    setBusy(true); setError('')
    try {
      const restante = Math.max(0, Number(usando.cantidad) - 1)
      const res = await apiFetch(`/personaje/${personajeId}/equipo/${usando.id_personaje_equipo}`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: restante }) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setError(j.error || i18next.t('ficha:ItemsPanel.noSePudoUsar'))
        return
      }
      // Gastado el último, el item deja de estar disponible
      setItems(prev => (prev || [])
        .map(i => i.id_personaje_equipo === usando.id_personaje_equipo ? { ...i, cantidad: restante } : i)
        .filter(i => Number(i.cantidad) > 0))
      setUsando(null)
    } catch { setError(i18next.t('ficha:ItemsPanel.noSePudoUsar')) }
    finally { setBusy(false) }
  }

  if (items === null) {
    return <p className="text-[12px] text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:ItemsPanel.cargando')}</p>
  }

  return (
    <div className="space-y-1">
      <CuracionRuta personajeId={personajeId} partidaId={partidaId} getPresentes={getPresentes} bloqueado={bloqueado}
        ruta={ruta} onCambio={setRuta} onCurado={onCurado} />
      {items.length === 0 && !ruta?.golosina && !ruta?.primeros_auxilios ? (
        <p className="text-[12px] text-texto-2 italic">{i18next.t('ficha:ItemsPanel.sinMedicinasBayasNi')}</p>
      ) : items.map(i => {
        const open = abierto === i.id_personaje_equipo
        return (
          <div key={i.id_personaje_equipo} className="bg-superficie rounded-lg px-2 py-1.5">
            <div className="flex items-center justify-between gap-2">
              <button onClick={() => setAbierto(open ? null : i.id_personaje_equipo)}
                className="min-w-0 flex-1 text-left text-white text-xs font-medium truncate hover:text-tinte transition-colors">
                {txt(i, 'item_name')}
              </button>
              {/* El tipo va fuera del botón: no debe desplegar la descripción */}
              <span className="shrink-0 text-[12px] font-bold uppercase tracking-wide text-texto-2
                               bg-superficie border border-separador rounded px-1.5 py-0.5">
                {i.item_type}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[12px] font-black tabular-nums text-texto">x{i.cantidad}</span>
                <button onClick={() => abrirUso(i)} disabled={!!bloqueado} title={bloqueado || undefined}
                  className="toque text-[12px] font-bold uppercase tracking-wide text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2 py-1 rounded-md transition-colors">
                  {i18next.t('ficha:ItemsPanel.usar')}
                </button>
              </div>
            </div>
            {open && (
              <p className="mt-1 text-[12px] text-texto-2 whitespace-pre-line">
                {i.item_description || i18next.t('ficha:ItemsPanel.sinDescripcion')}
              </p>
            )}
          </div>
        )
      })}

      {error && !usando && <p className="text-[12px] text-tinte font-medium">{error}</p>}
      {aviso && <p className="text-[12px] text-ok font-medium flex items-center gap-1"><Heart size={11} /> {aviso}</p>}

      {/* Item curativo: se elige a quién y, si lleva dados, se anota la tirada */}
      {usando && usando.curacion && (() => {
        const c = usando.curacion
        const listo = objetivo && (!c.dados || (tirada !== '' && Number(tirada) >= c.min && Number(tirada) <= c.max))
        return (
          <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
            onClick={e => { if (e.target === e.currentTarget && !busy) setUsando(null) }}>
            <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[85vh] flex flex-col">
              <div className="px-5 py-4 border-b border-separador">
                <h3 className="font-bold text-texto truncate flex items-center gap-2"><Heart size={15} className="text-tinte" /> {txt(usando, 'item_name')}</h3>
                <p className="text-[12px] text-texto-2">
                  {i18next.t('ficha:ItemsPanel.quedan', { cantidad: usando.cantidad })}{' '} {c.dados ? i18next.t('ficha:ItemsPanel.curaDHp', { n: c.dados.n, caras: c.dados.caras, v: c.dados.mod ? ` + ${c.dados.mod}` : '' }) : i18next.t('ficha:ItemsPanel.curaHp', { fijo: c.fijo })}
                  {c.revive && i18next.t('ficha:ItemsPanel.soloAUnPokemon')}
                  {ruta?.bono_pokemon > 0 && i18next.t('ficha:ItemsPanel.siEsUnPokemon', { bono_pokemon: ruta.bono_pokemon })}
                </p>
              </div>
              <div className="overflow-y-auto">
                <p className="px-5 pt-3 pb-1 text-[11px] font-black uppercase tracking-wider text-texto-2">{i18next.t('ficha:ItemsPanel.aQuienSeLo')}</p>
                {party === null ? (
                  <p className="px-5 py-3 text-xs text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:ItemsPanel.cargando')}</p>
                ) : party.length === 0 ? (
                  <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:ItemsPanel.noHayNadieConectado')}</p>
                ) : party.map(ch => (
                  <div key={ch.id_personaje} className="border-b border-separador">
                    {!c.revive && (
                      <FilaObjetivo nombre={ch.nombre_personaje || 'Jugador'} sub={i18next.t('ficha:ItemsPanel.entrenador')}
                        cur={ch.personaje_current_hp} max={ch.personaje_hp}
                        elegido={objetivo?.tipo === 'personaje' && objetivo.id_personaje === ch.id_personaje}
                        onClick={() => setObjetivo({ tipo: 'personaje', id_personaje: ch.id_personaje })} />
                    )}
                    {(ch.pokemons || []).map(pk => {
                      const cae = pk.pokemon_current_hp != null && Number(pk.pokemon_current_hp) <= 0
                      const bloq = c.revive ? !cae : cae
                      if (c.revive && !cae) return null
                      return (
                        <FilaObjetivo key={pk.id_personaje_pokemon} nombre={pk.pokemon_apodo}
                          sub={`(${ch.nombre_personaje || i18next.t('ficha:ItemsPanel.jugador')})`}
                          cur={pk.pokemon_current_hp} max={pk.pokemon_hp}
                          deshabilitado={bloq} motivo="Un Pokémon debilitado solo se levanta con un Revive"
                          elegido={objetivo?.id_personaje_pokemon === pk.id_personaje_pokemon}
                          onClick={() => setObjetivo({ tipo: 'pokemon', id_personaje: ch.id_personaje, id_personaje_pokemon: pk.id_personaje_pokemon })} />
                      )
                    })}
                  </div>
                ))}
                {party && c.revive && !party.some(ch => (ch.pokemons || []).some(pk => pk.pokemon_current_hp != null && Number(pk.pokemon_current_hp) <= 0)) && (
                  <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:ItemsPanel.noHayPokemonDebilitados')}</p>
                )}
                {c.dados && (
                  <div className="px-5 py-3 border-t border-separador">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-texto-2 mb-1">
                      {i18next.t('ficha:ItemsPanel.resultadoDeLaTirada', { n: c.dados.n, caras: c.dados.caras, v: c.dados.mod ? ` + ${c.dados.mod}` : '' })}
                    </label>
                    <div className="flex items-center gap-2">
                      <input type="number" value={tirada} onChange={e => { auto.desarmar(); setTirada(e.target.value) }} min={c.min} max={c.max}
                        placeholder={`${c.min} a ${c.max}`}
                        className="w-28 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                      <BotonDado notacion={`${c.dados.n}d${c.dados.caras}${c.dados.mod ? `+${c.dados.mod}` : ''}`}
                        etiqueta={txt(usando, 'item_name')} onResultado={v => { setTirada(String(v)); auto.armar() }} />
                    </div>
                    <p className="text-[12px] text-texto-2 mt-1">{i18next.t('ficha:ItemsPanel.yaConElModificador', { min: c.min, max: c.max })}</p>
                  </div>
                )}
                {/\bloss of bond\b/i.test(usando.item_description || '') && (
                  <div className="mx-5 mb-3 flex items-start gap-2 bg-aviso/10 border border-aviso/40 rounded-lg px-3 py-2">
                    <AlertTriangle size={14} className="text-aviso shrink-0 mt-0.5" />
                    <p className="text-[12px] text-aviso leading-snug">{i18next.t('ficha:ItemsPanel.aLaMayoriaDe')}</p>
                  </div>
                )}
                {error && <p className="px-5 pb-3 text-xs text-peligro font-medium">{error}</p>}
              </div>
              <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
                <button onClick={() => setUsando(null)} disabled={busy}
                  className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:ItemsPanel.cancelar')}</button>
                <button ref={botonCurar} onClick={curar} disabled={busy || !listo}
                  className="flex items-center gap-1.5 text-sm font-bold text-white bg-ok hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                  {busy && <PokeballSpinner size={14} />} {' '}{i18next.t('ficha:ItemsPanel.curar')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Item de estados: solo se puede aplicar a quien tenga uno que cure */}
      {usando && usando.estado && (() => {
        const e = usando.estado
        const curables = (texto) => leerEstados(texto).filter(x => e.modo !== 'lista' || e.estados.includes(x.clave))
        const chips = (texto) => (
          <span className="flex items-center gap-0.5 shrink-0" title={leerEstados(texto).map(x => x.label).join(', ')}>
            {leerEstados(texto).map(x => <span key={x.clave} className="text-[12px]" aria-hidden>{x.icono}</span>)}
          </span>
        )
        const sel = objetivo && (objetivo.tipo === 'pokemon'
          ? party?.flatMap(c => c.pokemons || []).find(p => p.id_personaje_pokemon === objetivo.id_personaje_pokemon)?.personaje_pokemon_estados
          : party?.find(c => c.id_personaje === objetivo.id_personaje)?.personaje_estados)
        const listo = objetivo && (e.modo !== 'uno' || estadoSel)
        return (
          <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
            onClick={ev => { if (ev.target === ev.currentTarget && !busy) setUsando(null) }}>
            <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[85vh] flex flex-col">
              <div className="px-5 py-4 border-b border-separador">
                <h3 className="font-bold text-texto truncate">{txt(usando, 'item_name')}</h3>
                <p className="text-[12px] text-texto-2">
                  {i18next.t('ficha:ItemsPanel.quedanCura', { cantidad: usando.cantidad })}{' '} {e.modo === 'todos' ? i18next.t('ficha:ItemsPanel.todosLosEstados') : e.modo === 'uno' ? i18next.t('ficha:ItemsPanel.unEstadoAElegir')
                    : e.estados.map(k => leerEstados(k)[0]?.label).join(', ')}
                </p>
              </div>
              <div className="overflow-y-auto">
                <p className="px-5 pt-3 pb-1 text-[11px] font-black uppercase tracking-wider text-texto-2">{i18next.t('ficha:ItemsPanel.aQuienSeLo')}</p>
                {party === null ? (
                  <p className="px-5 py-3 text-xs text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:ItemsPanel.cargando')}</p>
                ) : party.length === 0 ? (
                  <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:ItemsPanel.noHayNadieConectado')}</p>
                ) : party.map(ch => (
                  <div key={ch.id_personaje} className="border-b border-separador">
                    <FilaObjetivo nombre={ch.nombre_personaje || 'Jugador'} sub={i18next.t('ficha:ItemsPanel.entrenador')}
                      cur={ch.personaje_current_hp} max={ch.personaje_hp} extra={chips(ch.personaje_estados)}
                      deshabilitado={!curables(ch.personaje_estados).length} motivo="No tiene un estado que este item cure"
                      elegido={objetivo?.tipo === 'personaje' && objetivo.id_personaje === ch.id_personaje}
                      onClick={() => { setObjetivo({ tipo: 'personaje', id_personaje: ch.id_personaje }); setEstadoSel(null) }} />
                    {(ch.pokemons || []).map(pk => (
                      <FilaObjetivo key={pk.id_personaje_pokemon} nombre={pk.pokemon_apodo}
                        sub={`(${ch.nombre_personaje || i18next.t('ficha:ItemsPanel.jugador')})`}
                        cur={pk.pokemon_current_hp} max={pk.pokemon_hp} extra={chips(pk.personaje_pokemon_estados)}
                        deshabilitado={!curables(pk.personaje_pokemon_estados).length} motivo="No tiene un estado que este item cure"
                        elegido={objetivo?.id_personaje_pokemon === pk.id_personaje_pokemon}
                        onClick={() => { setObjetivo({ tipo: 'pokemon', id_personaje: ch.id_personaje, id_personaje_pokemon: pk.id_personaje_pokemon }); setEstadoSel(null) }} />
                    ))}
                  </div>
                ))}
                {party && !party.some(ch => curables(ch.personaje_estados).length || (ch.pokemons || []).some(pk => curables(pk.personaje_pokemon_estados).length)) && (
                  <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:ItemsPanel.nadieConectadoTieneUn')}</p>
                )}
                {e.modo === 'uno' && objetivo && (
                  <div className="px-5 py-3 border-t border-separador">
                    <p className="text-[11px] font-black uppercase tracking-wider text-texto-2 mb-1.5">{i18next.t('ficha:ItemsPanel.queEstadoCuras')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {leerEstados(sel).map(x => (
                        <button key={x.clave} onClick={() => setEstadoSel(x.clave)}
                          className={`px-2 py-1 rounded-lg text-xs font-semibold border ${estadoSel === x.clave ? 'bg-ok/15 border-ok/70 text-green-800' : 'border-separador text-texto hover:bg-relleno'}`}>
                          {x.icono} {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/(immunity|loss of bond)/i.test(usando.item_description || '') && (
                  <div className="mx-5 my-3 flex items-start gap-2 bg-aviso/10 border border-aviso/40 rounded-lg px-3 py-2">
                    <AlertTriangle size={14} className="text-aviso shrink-0 mt-0.5" />
                    <p className="text-[12px] text-aviso leading-snug">
                      {i18next.t('ficha:ItemsPanel.esteItemTieneUn')}
                    </p>
                  </div>
                )}
                {error && <p className="px-5 pb-3 text-xs text-peligro font-medium">{error}</p>}
              </div>
              <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
                <button onClick={() => setUsando(null)} disabled={busy}
                  className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:ItemsPanel.cancelar')}</button>
                <button onClick={curar} disabled={busy || !listo}
                  className="flex items-center gap-1.5 text-sm font-bold text-white bg-ok hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                  {busy && <PokeballSpinner size={14} />} {' '}{i18next.t('ficha:ItemsPanel.curar')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Item de PP: elige Pokémon y, si es a un solo movimiento, cuál */}
      {usando && usando.pp && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget && !busy) setUsando(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto truncate">{txt(usando, 'item_name')}</h3>
              <p className="text-[12px] text-texto-2">
                {i18next.t('ficha:ItemsPanel.quedanRestauraPp', { cantidad: usando.cantidad, cantidad2: usando.pp.cantidad })}{' '} {usando.pp.todos ? i18next.t('ficha:ItemsPanel.aTodosLosMovimientos') : i18next.t('ficha:ItemsPanel.aUnMovimiento')}
              </p>
            </div>
            <div className="overflow-y-auto">
              <p className="px-5 pt-3 pb-1 text-[11px] font-black uppercase tracking-wider text-texto-2">{i18next.t('ficha:ItemsPanel.aQuePokemon')}</p>
              {party === null ? (
                <p className="px-5 py-3 text-xs text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:ItemsPanel.cargando')}</p>
              ) : !party.some(ch => (ch.pokemons || []).length) ? (
                <p className="px-5 py-3 text-xs text-texto-2 italic">{i18next.t('ficha:ItemsPanel.noHayPokemonConectados')}</p>
              ) : party.map(ch => (
                <div key={ch.id_personaje}>
                  {(ch.pokemons || []).map(pk => (
                    <FilaObjetivo key={pk.id_personaje_pokemon} nombre={pk.pokemon_apodo}
                      sub={`(${ch.nombre_personaje || i18next.t('ficha:ItemsPanel.jugador')})`}
                      cur={pk.pokemon_current_hp} max={pk.pokemon_hp}
                      elegido={objetivo?.id_personaje_pokemon === pk.id_personaje_pokemon}
                      onClick={() => elegirPokemonPP(ch, pk)} />
                  ))}
                </div>
              ))}
              {objetivo && !usando.pp.todos && (
                <div className="border-t border-separador">
                  <p className="px-5 pt-3 pb-1 text-[11px] font-black uppercase tracking-wider text-texto-2">{i18next.t('ficha:ItemsPanel.aQueMovimiento')}</p>
                  {moves === null ? (
                    <p className="px-5 py-3 text-xs text-texto-2 flex items-center gap-1.5"><PokeballSpinner size={12} /> {' '}{i18next.t('ficha:ItemsPanel.cargando')}</p>
                  ) : moves.map(m => {
                    const max = Number(m.personaje_pokemon_moves_max_pp) || 0
                    const cur = Number(m.personaje_pokemon_moves_current_pp) || 0
                    const bloq = max === 0 || cur >= max
                    return (
                      <button key={m.personaje_pokemon_moves_id} disabled={bloq}
                        title={max === 0 ? i18next.t('ficha:ItemsPanel.ppIlimitados') : cur >= max ? i18next.t('ficha:ItemsPanel.yaTieneTodosLos') : undefined}
                        onClick={() => setMoveSel(m.personaje_pokemon_moves_id)}
                        className={`w-full flex items-center justify-between gap-2 px-5 py-1.5 border-t border-separador text-left transition-colors
                          ${moveSel === m.personaje_pokemon_moves_id ? 'bg-ok/15' : bloq ? 'opacity-40 cursor-not-allowed' : 'hover:bg-relleno'}`}>
                        <span className="text-xs font-semibold text-texto truncate">{m.move_name}</span>
                        <span className="text-[11px] font-black tabular-nums text-texto-2 shrink-0">{max === 0 ? '∞' : `${cur}/${max} PP`}</span>
                      </button>
                    )
                  })}
                </div>
              )}
              {error && <p className="px-5 py-3 text-xs text-peligro font-medium">{error}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={() => setUsando(null)} disabled={busy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:ItemsPanel.cancelar')}</button>
              <button onClick={curar} disabled={busy || !objetivo || (!usando.pp.todos && moveSel == null)}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-ok hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 rounded-lg transition-colors">
                {busy && <PokeballSpinner size={14} />} {' '}{i18next.t('ficha:ItemsPanel.restaurar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación: el efecto lo aplica el DM, aquí solo se descuenta */}
      {usando && !usando.curacion && !usando.pp && !usando.estado && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget && !busy) setUsando(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto truncate">{txt(usando, 'item_name')}</h3>
              <p className="text-[12px] text-texto-2">{i18next.t('ficha:ItemsPanel.quedan2', { cantidad: usando.cantidad })}</p>
            </div>
            <div className="px-5 py-4 overflow-y-auto space-y-3">
              <p className="text-xs text-texto whitespace-pre-line">
                {usando.item_description || i18next.t('ficha:ItemsPanel.sinDescripcion')}
              </p>
              <div className="flex items-start gap-2 bg-aviso/10 border border-aviso/40 rounded-lg px-3 py-2">
                <AlertTriangle size={15} className="text-aviso shrink-0 mt-0.5" />
                <p className="text-[12px] text-aviso leading-snug">
                  {i18next.t('ficha:ItemsPanel.losEfectosDebenAplicarse')}
                </p>
              </div>
              {error && <p className="text-xs text-peligro font-medium">{error}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={() => setUsando(null)} disabled={busy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('ficha:ItemsPanel.cancelar')}</button>
              <button onClick={confirmarUso} disabled={busy}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {busy && <PokeballSpinner size={14} />} {' '}{i18next.t('ficha:ItemsPanel.usar')}
              </button>
            </div>
          </div>
        </div>
      )}
      {tmUso && (
        <TmUsoModal personajeId={personajeId} item={tmUso}
          onClose={() => setTmUso(null)}
          onAprendido={(r) => {
            setItems(prev => (prev || [])
              .map(i => i.id_personaje_equipo === tmUso.id_personaje_equipo ? { ...i, cantidad: r.cantidad } : i)
              .filter(i => Number(i.cantidad) > 0))
            setAviso(`${r.pokemon} aprendió ${r.aprendido}${r.olvidado ? i18next.t('ficha:ItemsPanel.yOlvido', { olvidado: r.olvidado }) : ''}.`)
            setTmUso(null)
            onTmAprendido?.(r)
          }} />
      )}
    </div>
  )
}
