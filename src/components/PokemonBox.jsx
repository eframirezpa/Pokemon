import { useState, useEffect } from 'react'
import i18next from 'i18next'
import { X, ArrowUp, ArrowDown, Sparkles, DoorOpen, ArrowRightLeft, AlertTriangle, Monitor, ChevronDown, Briefcase, Pencil } from 'lucide-react'
import PokeballsIcon from './PokeballsIcon'
import { apiFetch } from '../api'
import PokeballSpinner from './PokeballSpinner'
import LoadingOverlay from './LoadingOverlay'
import HeldItemsModal from './HeldItemsModal'
import EvolucionModal from './EvolucionModal'
import AvisoAprobacionDm from './AvisoAprobacionDm'
import EntrenarFeatPokemon from './EntrenarFeatPokemon'
import { narrativa } from '../lib/pokemonBox'
import { PokemonDetailView } from './pokemonBox/PokemonDetailView'
import { AddExpModal } from './pokemonBox/AddExpModal'
import ConfirmacionesPokemon from './pokemonBox/ConfirmacionesPokemon'

export default function PokemonBox({ personajeId, partidaId = null, getConectados = null, mode, editable = false, enCentro = false, onClose, onInvoke, onMoved, onExpAdded, nombrePersonaje = null, onAnuncio = null, onSwitchMode = null, onEvolved = null, onRegistrar = null }) {
  const isBelt = mode === 'belt'
  const title    = isBelt ? i18next.t('comun:nombres.cinturon') : i18next.t('comun:nombres.femputadora')
  const subtitle = isBelt ? i18next.t('ficha:PokemonBox.pokemonesEnTuEquipo') : i18next.t('ficha:PokemonBox.pokemonesAlmacenados')
  const actionLabel = isBelt ? i18next.t('ficha:PokemonBox.enviarAlComputador') : i18next.t('ficha:PokemonBox.agregarAlCinturon')
  // El otro sitio donde viven los Pokémon, para el atajo de la cabecera
  const otroSitio = isBelt ? i18next.t('comun:nombres.femputadora') : i18next.t('comun:nombres.cinturon')
  const targetEnEquipo = !isBelt   // belt → false (al PC); pc → true (al cinturón)

  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  // Aparte de `loading`: este solo cubre la primera carga. load() se vuelve a
  // llamar tras mover, liberar o transferir, y ahí la ventana no debe
  // desaparecer para reaparecer un instante después.
  const [primeraCarga, setPrimeraCarga] = useState(true)
  const [selected, setSelected] = useState(null)
  const [expFor, setExpFor] = useState(null) // Pokémon al que se le agrega experiencia
  const [bondFor, setBondFor] = useState(null) // Pokémon cuyo bond se edita
  const [heldFor, setHeldFor] = useState(null) // Pokémon cuyos objetos equipados se gestionan
  const [bondVal, setBondVal] = useState(0)
  const [bondBusy, setBondBusy] = useState(false)
  const [bondOpts, setBondOpts] = useState(null)  // los tres vínculos elegibles
  const [releaseFor, setReleaseFor] = useState(null)   // Pokémon a liberar
  const [releaseSure, setReleaseSure] = useState(false) // segunda confirmación
  const [transferFor, setTransferFor] = useState(null) // Pokémon a transferir
  const [transferDest, setTransferDest] = useState(null)
  const [trainers, setTrainers] = useState([])         // otros entrenadores de la partida
  const [busyAccion, setBusyAccion] = useState(false)
  const [errorAccion, setErrorAccion] = useState('')
  const [movingId, setMovingId]   = useState(null) // Pokémon moviéndose con el atajo
  const [errorMover, setErrorMover] = useState('')
  // Fuera del centro Pokémon (lo marca el máster) no se mueve, libera ni
  // transfiere nada: los botones se ven, pero abren este aviso. El back lo
  // valida igual, por si el máster lo desmarca con la ventana abierta.
  const [avisoNarrativa, setAvisoNarrativa] = useState(false)
  // Lápiz de feats (solo con edición permitida): primero el aviso del DM, luego el selector
  const [featAviso, setFeatAviso] = useState(null)
  const [featFor, setFeatFor] = useState(null)
  const permitido = () => { if (enCentro) return true; setAvisoNarrativa(true); return false }

  // Al abrir la transferencia se listan solo los entrenadores CONECTADOS a la
  // partida, excluyendo el propio. La presencia solo trae el id del personaje,
  // así que se cruza con la party para obtener su nombre.
  const abrirTransferencia = (p) => {
    if (!permitido()) return
    setTransferFor(p); setTransferDest(null); setErrorAccion('')
    const conectados = (getConectados?.() ?? [])
      .filter(u => u.role !== 'master' && u.personaje_id != null)
    const ids = new Set(conectados.map(u => String(u.personaje_id)))
    if (partidaId == null || ids.size === 0) { setTrainers([]); return }
    apiFetch(`/personaje/party?id_partida=${partidaId}`).then(r => r.json())
      .then(d => setTrainers((Array.isArray(d) ? d : [])
        .filter(c => ids.has(String(c.id_personaje)) && String(c.id_personaje) !== String(personajeId))))
      .catch(() => setTrainers([]))
  }

  const [evoFor, setEvoFor] = useState(null) // Pokémon con la ventana de evolución abierta

  const load = () => {
    setLoading(true)
    apiFetch(`/personaje/${personajeId}/pokemon?en_equipo=${isBelt ? 'true' : 'false'}`)
      .then(r => r.json())
      .then(d => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => { setLoading(false); setPrimeraCarga(false) })
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  useEffect(() => { load()   }, [personajeId, isBelt])

  const handleAction = async (idpp) => {
    if (!permitido()) return narrativa()
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/en-equipo`, {
        method: 'PATCH',
        body: JSON.stringify({ en_equipo: targetEnEquipo }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        return j.error || i18next.t('ficha:PokemonBox.noSePudoActualizar')
      }
      onMoved?.(idpp)   // notifica al padre qué Pokémon se movió
      onClose()   // cierra la ventana completamente
      return null
    } catch {
      return i18next.t('ficha:PokemonBox.noSePudoActualizar')
    }
  }

  // Atajo desde la tarjeta: mueve al otro lado sin cerrar la ventana, para poder
  // mover varios seguidos. El Pokémon se quita de la lista en vez de recargarla,
  // así no parpadea. La vía de siempre (abrir el detalle y usar el botón) sigue
  // intacta, y esa sí cierra.
  const moverRapido = async (e, idpp) => {
    e.stopPropagation()   // no abrir el detalle del Pokémon
    if (movingId || !permitido()) return
    setMovingId(idpp); setErrorMover('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/en-equipo`, {
        method: 'PATCH',
        body: JSON.stringify({ en_equipo: targetEnEquipo }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setErrorMover(j.error || i18next.t('ficha:PokemonBox.noSePudoMover'))
        return
      }
      setList(prev => prev.filter(x => x.id_personaje_pokemon !== idpp))
      onMoved?.(idpp)
    } catch {
      setErrorMover(i18next.t('ficha:PokemonBox.noSePudoMover'))
    } finally { setMovingId(null) }
  }

  // La pokébola hasta que estén los Pokémon: el título ya dice si es el
  // cinturón o la femputadora, así que sirve de etiqueta.
  if (primeraCarga) return <LoadingOverlay label={title} onClose={onClose} z="z-[60]" />

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="relative bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-3xl h-[85vh] flex flex-col shadow-hoja">
        <button onClick={onClose} aria-label={i18next.t('ficha:PokemonBox.cerrar')} title={i18next.t('ficha:PokemonBox.cerrar')}
          className="absolute top-3 right-3 z-20 w-[30px] h-[30px] grid place-items-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2">
          <X size={16} strokeWidth={2.4} />
        </button>

        {expFor && (
          <AddExpModal personajeId={personajeId} pokemon={expFor}
            onClose={() => setExpFor(null)}
            onDone={(r) => {
              // Las subidas de nivel quedan en el registro (cuentan para el
              // resumen de la sesión). Subir un Pokémon puede subir al entrenador.
              const quien = nombrePersonaje || i18next.t('ficha:PokemonBox.elEntrenador')
              if (r?.leveled_up) onRegistrar?.(i18next.t('ficha:PokemonBox.deSubioANivel', { pokemon_apodo: expFor.pokemon_apodo, quien, pokemon_level: r.pokemon_level }), 'nivel')
              if (r?.nivel_entrenador?.subio) onRegistrar?.(`${nombrePersonaje || i18next.t('ficha:PokemonBox.elEntrenador2')} subió a nivel ${r.nivel_entrenador.nivel} de entrenador`, 'nivel')
              setExpFor(null); load(); onExpAdded?.()
            }} />
        )}

      {heldFor && (
        <HeldItemsModal
          personajeId={personajeId}
          idpp={heldFor.id_personaje_pokemon}
          modo="gestion"
          onClose={() => setHeldFor(null)}
        />
      )}

      {/* Editar bond: se elige por NOMBRE entre tres opciones, la actual y un
          escalón arriba y abajo. El vínculo se gana o se pierde poco a poco en
          la mesa, así que no se salta de Disloyal a Incredible de una vez.
          Ya no toca los puntos: son un recurso aparte. */}
      {bondFor && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget && !bondBusy) setBondFor(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto">{i18next.t('ficha:PokemonBox.editarBond')}</h3>
              <p className="text-[12px] text-texto-2 truncate">{bondFor.pokemon_apodo}</p>
            </div>
            <div className="px-5 py-4">
              {bondOpts === null ? (
                <p className="text-sm text-texto-2 flex items-center gap-2"><PokeballSpinner size={14} /> {' '}{i18next.t('ficha:PokemonBox.cargando')}</p>
              ) : (
                <>
                  <label className="block text-xs font-bold text-texto-2 mb-1">{i18next.t('ficha:PokemonBox.vinculo')}</label>
                  <div className="relative">
                    <select value={bondVal ?? ''} onChange={e => setBondVal(Number(e.target.value))} disabled={bondBusy}
                      className="appearance-none w-full pl-3 pr-8 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50">
                      {bondOpts.opciones.map(o => (
                        <option key={o.bond_id} value={o.bond_id}>
                          {o.bond_name}{Number(o.bond_id) === Number(bondOpts.actual) ? i18next.t('ficha:PokemonBox.actual') : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2 pointer-events-none" />
                  </div>
                  <p className="text-[12px] text-texto-2 mt-2">{i18next.t(bondOpts.sin_bajar ? 'ficha:PokemonBox.commanderNoBaja' : 'ficha:PokemonBox.soloSePuedeSubir')}</p>
                </>
              )}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
              <button onClick={() => setBondFor(null)} disabled={bondBusy}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">{i18next.t('ficha:PokemonBox.cancelar')}</button>
              <button onClick={async () => {
                  setBondBusy(true)
                  try {
                    await apiFetch(`/personaje/${personajeId}/pokemon/${bondFor.id_personaje_pokemon}/bond`,
                      { method: 'PUT', body: JSON.stringify({ bond_id: bondVal }) })
                    setBondFor(null); load()
                  } catch { /* noop */ } finally { setBondBusy(false) }
                }} disabled={bondBusy}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {bondBusy && <PokeballSpinner size={15} />} {' '}{i18next.t('ficha:PokemonBox.guardar')}
              </button>
            </div>
          </div>
        </div>
      )}

        {selected ? (
          <PokemonDetailView personajeId={personajeId} idpp={selected} onBack={() => setSelected(null)}
            actionLabel={actionLabel} onAction={handleAction} onInvoke={onInvoke} />
        ) : (
          <>
            <div className="px-5 py-4 border-b border-separador shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-texto">{title}</h2>
                {/* Atajo al otro sitio: del cinturón a la femputadora y al revés,
                    sin tener que cerrar y volver a abrir desde la barra lateral. */}
                {onSwitchMode && (
                  <button onClick={onSwitchMode} title={i18next.t('ficha:PokemonBox.irA', { sitio: otroSitio })}
                    className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full
                               bg-[#4169E1] hover:bg-[#3355c4] text-white shadow-sm transition-colors">
                    {isBelt ? <Monitor size={16} /> : <PokeballsIcon size={16} />}
                  </button>
                )}
              </div>
              <p className="text-xs text-texto-2">{subtitle}</p>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {/* El cinturón tiene cupo, así que mover puede fallar y hay que decirlo */}
              {errorMover && (
                <p className="mb-3 text-xs text-peligro font-medium bg-peligro/10 border border-peligro/30 rounded-lg px-3 py-2">
                  {errorMover}
                </p>
              )}
              {loading ? (
                <p className="flex items-center justify-center gap-2 text-texto-2 text-sm py-10">
                  <PokeballSpinner size={16} /> {' '}{i18next.t('ficha:PokemonBox.cargando')}
                </p>
              ) : list.length === 0 ? (
                <p className="text-center text-texto-2 text-sm py-10">
                  {isBelt ? i18next.t('ficha:PokemonBox.noTienesPokemonEn') : i18next.t('ficha:PokemonBox.noTienesPokemonAlmacenados')}
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {list.map(p => (
                    <div key={p.id_personaje_pokemon} onClick={() => setSelected(p.id_personaje_pokemon)}
                      className="relative flex flex-col items-center gap-1 p-3 rounded-xl border border-separador hover:border-tinte/60 hover:shadow transition-all bg-superficie cursor-pointer">
                      {p.pokemon_is_shiny && (
                        <span title={i18next.t('ficha:PokemonBox.shiny')} className="absolute top-1.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 text-[10px] font-black text-aviso bg-aviso/10 border border-aviso/40 rounded-md px-1 py-0.5">
                          <Sparkles size={10} strokeWidth={2.5} /> {' '}{i18next.t('ficha:PokemonBox.shiny')}
                        </span>
                      )}
                      {editable && Number(p.pokemon_level) < 20 && (
                        <button onClick={e => { e.stopPropagation(); setExpFor(p) }} title={i18next.t('ficha:PokemonBox.subirExperiencia')}
                          className="absolute top-1.5 right-1.5 flex items-center gap-0.5 text-[10px] font-black text-white bg-acento hover:bg-acento-hover rounded-md px-1.5 py-0.5 shadow transition-colors">
                          EXP <ArrowUp size={11} strokeWidth={3} />
                        </button>
                      )}
                      {editable && (
                        <button onClick={e => {
                            e.stopPropagation()
                            setBondFor(p); setBondOpts(null); setBondVal(null)
                            apiFetch(`/personaje/${personajeId}/pokemon/${p.id_personaje_pokemon}/bond`)
                              .then(r => r.json())
                              .then(d => { setBondOpts(d); setBondVal(d.actual ?? d.opciones?.[0]?.bond_id ?? null) })
                              .catch(() => setBondOpts({ opciones: [], actual: null }))
                          }}
                          title={i18next.t('ficha:PokemonBox.editarBond')}
                          className="absolute top-1.5 left-1.5 flex items-center gap-0.5 text-[10px] font-black text-white bg-blue-600 hover:bg-blue-700 rounded-md px-1.5 py-0.5 shadow transition-colors">
                          BOND <ArrowUp size={11} strokeWidth={3} />
                        </button>
                      )}
                      {/* Objetos equipados. Debajo de BOND y con el mismo tamaño que el
                          atajo circular; en verde para no confundirlo con ninguno de los dos. */}
                      <button onClick={e => { e.stopPropagation(); setHeldFor(p) }}
                        title={i18next.t('ficha:PokemonBox.heldItems')}
                        className="absolute top-8 left-1.5 z-10 flex items-center justify-center
                                   w-6 h-6 rounded-full bg-ok hover:brightness-110 text-white shadow
                                   border border-ok transition-all">
                        <Briefcase size={11} strokeWidth={2.5} />
                      </button>

                      {/* Atajo para mover al otro lado, pegado al borde izquierdo y a media
                          altura: ahí no choca con BOND (arriba) ni con liberar (abajo).
                          Mismo botón circular gris que la barra de la partida. */}
                      <button onClick={e => moverRapido(e, p.id_personaje_pokemon)}
                        disabled={movingId != null}
                        title={isBelt ? i18next.t('ficha:PokemonBox.enviarALaComputadora') : i18next.t('ficha:PokemonBox.enviarAlCinturon')}
                        className="absolute left-1 top-1/2 -translate-y-1/2 z-10 shrink-0 flex items-center justify-center
                                   w-6 h-6 rounded-full bg-blue-200 hover:bg-blue-300 text-blue-900 shadow
                                   border border-blue-300 disabled:opacity-40 transition-all">
                        {movingId === p.id_personaje_pokemon
                          ? <PokeballSpinner size={11} />
                          : isBelt ? <Monitor size={11} /> : <PokeballsIcon size={11} />}
                      </button>

                      {/* Solo en el cinturón: invocar al campo. Va en el borde opuesto,
                          a la misma altura que el de la computadora, para que los dos
                          formen una pareja simétrica. Invocar cierra la ventana, y de eso
                          se encarga el padre en onInvoke. */}
                      {isBelt && onInvoke && (
                        <button
                          onClick={e => {
                            e.stopPropagation()
                            const img = (p.pokemon_is_shiny && p.pokemon_media_main_shiny)
                              ? p.pokemon_media_main_shiny : p.pokemon_media_main
                            onInvoke(p.id_personaje_pokemon, img, p.pokemon_size)
                          }}
                          title={i18next.t('ficha:PokemonBox.invocarAlCampo')}
                          className="absolute right-1 top-1/2 -translate-y-1/2 z-10 shrink-0 flex items-center justify-center
                                     w-6 h-6 rounded-full bg-pink-200 hover:bg-pink-300 text-pink-900 shadow
                                     border border-pink-300 transition-all">
                          <ArrowDown size={11} strokeWidth={2.5} />
                        </button>
                      )}

                      {/* Femputadora con edición permitida: entrenar feats a mano (lápiz).
                          Va donde el cinturón tiene "Invocar". */}
                      {!isBelt && editable && (
                        <button onClick={e => { e.stopPropagation(); setFeatAviso(p) }}
                          title={i18next.t('ficha:PokemonBox.entrenarFeatsConAprobacion')} aria-label={i18next.t('ficha:PokemonBox.entrenarFeatsA', { pokemon_apodo: p.pokemon_apodo })}
                          className="absolute right-1 top-1/2 -translate-y-1/2 z-10 shrink-0 flex items-center justify-center
                                     w-6 h-6 rounded-full bg-acento/20 hover:bg-acento text-tinte hover:text-white shadow
                                     border border-tinte/40 transition-all">
                          <Pencil size={11} strokeWidth={2.5} />
                        </button>
                      )}

                      {/* Solo en la femputadora: liberar (izquierda) y transferir (derecha) */}
                      {!isBelt && (
                        <>
                          <button onClick={e => { e.stopPropagation(); if (permitido()) setReleaseFor(p) }} title={i18next.t('ficha:PokemonBox.liberarPokemon')}
                            className="absolute bottom-1.5 left-1.5 text-white bg-ok hover:brightness-110 rounded-md p-1 shadow transition-colors">
                            <DoorOpen size={16} />
                          </button>
                          <button onClick={e => { e.stopPropagation(); abrirTransferencia(p) }} title={i18next.t('ficha:PokemonBox.transferirAOtroEntrenador')}
                            className="absolute bottom-1.5 right-1.5 text-white bg-yellow-500 hover:bg-yellow-600 rounded-md p-1 shadow transition-colors">
                            <ArrowRightLeft size={16} />
                          </button>
                        </>
                      )}
                      <img src={(p.pokemon_is_shiny && p.pokemon_media_sprite_shiny) ? p.pokemon_media_sprite_shiny : (p.pokemon_media_sprite || p.pokemon_media_main)}
                        alt={p.pokemon_apodo}
                        className="animate-poke-hop-3 w-16 h-16 object-contain" onError={e => { e.target.style.opacity = '0.2' }} />
                      <span className="text-sm font-semibold text-texto truncate max-w-full">{p.pokemon_apodo}</span>
                      {/* El nivel acompaña a la especie; el nombre trunca pero el nivel siempre se ve */}
                      <span className="flex items-baseline gap-1 max-w-full text-[12px] text-texto-2">
                        <span className="truncate">{p.pokemon_name}</span>
                        <span className="shrink-0">{i18next.t('ficha:PokemonBox.nivel', { pokemon_level: p.pokemon_level })}</span>
                      </span>
                      {/* Procedencia: va bajo el nombre de especie, no bajo el apodo */}
                      {p.pokemon_tag && (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-texto-2 bg-relleno border border-separador rounded px-1.5 py-0.5 truncate max-w-full">
                          {p.pokemon_tag}
                        </span>
                      )}
                      {/* Evolución: solo si la especie tiene alguna. Brilla cuando ya
                          alcanzó el nivel de alguna (el resto de condiciones las
                          revisa la ventana al abrirse). */}
                      {p.tiene_evolucion && (
                        <button type="button" onClick={e => { e.stopPropagation(); setEvoFor(p) }}
                          title={p.evolucion_lista ? i18next.t('ficha:PokemonBox.puedeEvolucionar') : i18next.t('ficha:PokemonBox.verEvoluciones')}
                          className={`mt-1 max-w-full text-[10px] font-black uppercase tracking-wide text-white rounded px-1.5 py-1
                                     bg-gradient-to-r from-red-600 to-blue-600 hover:brightness-110 transition
                                     ${p.evolucion_lista ? 'animate-evo-lista' : 'opacity-70'}`}>
                          {i18next.t('ficha:PokemonBox.evolucionar')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {evoFor && (
        <EvolucionModal personajeId={personajeId} pokemon={evoFor}
          onClose={() => { setEvoFor(null); load() }}
          onEvolved={(r) => {
            onEvolved?.(r, evoFor)
            // Evolution Expert: el feat de los puntos apartados se elige ya
            if (r?.feat_ruta) setFeatFor({ ...evoFor, pokemon_apodo: r.apodo || evoFor.pokemon_apodo, creditoRuta: true })
          }} />
      )}

      {featAviso && (
        <AvisoAprobacionDm onCancelar={() => setFeatAviso(null)}
          onAceptar={() => { setFeatFor(featAviso); setFeatAviso(null) }} />
      )}
      {featFor && (
        <EntrenarFeatPokemon personajeId={personajeId} pokemon={featFor} onClose={() => setFeatFor(null)}
          creditoRuta={!!featFor.creditoRuta}
          onEntrenado={(nombreFeat) => {
            onRegistrar?.(featFor.creditoRuta
              ? i18next.t('ficha:PokemonBox.tomoElFeatCon', { pokemon_apodo: featFor.pokemon_apodo, nombreFeat })
              : `${nombrePersonaje || i18next.t('ficha:PokemonBox.elEntrenador2')} entrenó el feat ${nombreFeat} a ${featFor.pokemon_apodo} (aprobado por el DM)`, 'feat')
            load()
          }} />
      )}

      {avisoNarrativa && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setAvisoNarrativa(false) }}>
          <div role="alertdialog" aria-label={i18next.t('ficha:PokemonBox.centroPokemon')}
            className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full sm:max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-5 flex items-start gap-3">
              <AlertTriangle size={22} className="text-aviso shrink-0 mt-0.5" />
              <p className="text-[15px] text-texto">{narrativa()}</p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex justify-end">
              <button onClick={() => setAvisoNarrativa(false)} autoFocus
                className="h-9 px-5 rounded-full text-sm font-semibold text-white bg-acento hover:bg-acento-hover transition-colors">
                {i18next.t('ficha:PokemonBox.entendido')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmacionesPokemon busyAccion={busyAccion} errorAccion={errorAccion} load={load} nombrePersonaje={nombrePersonaje} onAnuncio={onAnuncio} onMoved={onMoved} personajeId={personajeId} releaseFor={releaseFor} releaseSure={releaseSure} setBusyAccion={setBusyAccion} setErrorAccion={setErrorAccion} setReleaseFor={setReleaseFor} setReleaseSure={setReleaseSure} setTransferDest={setTransferDest} setTransferFor={setTransferFor} trainers={trainers} transferDest={transferDest} transferFor={transferFor} />
    </div>
  )
}
