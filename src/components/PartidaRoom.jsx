import { enCombate } from '../lib/turno'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import i18next from 'i18next'
import { SalaContext } from './partidaRoom/salaContext'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import DadosProvider from './dados/DadosProvider'
import { apiFetch } from '../api'
import { estadosInmunes } from '../lib/estados'
import { usePartidaPresence } from '../hooks/usePartidaPresence'
import { useSalaDeJuego } from '../hooks/useSalaDeJuego'
import { COUNTER_EVENTS } from '../lib/partidaShared'
import { danoClimaFinTurno } from '../lib/clima'
import { getEffectivenessRows, typeNamesByIds } from '../lib/typeEffect'
import CapasFx from './partida/CapasFx'
import AvisoConexion from './partida/AvisoConexion'
import FondoCampo from './partida/FondoCampo'
import { useFxSala } from '../hooks/useFxSala'
import EtiquetasIconos from './partida/EtiquetasIconos'
import VentanasMesa from './partidaRoom/VentanasMesa'
import VentanasSala from './partidaRoom/VentanasSala'
import CentroSala from './partidaRoom/CentroSala'
import BotonesLaterales from './partidaRoom/BotonesLaterales'
import AvisosEvento from './partidaRoom/AvisosEvento'
import VentanasCombate from './partidaRoom/VentanasCombate'
import BarraSuperior from './partidaRoom/BarraSuperior'
import { useEstadosTurno } from '../hooks/useEstadosTurno'
import { useTransferencia } from '../hooks/useTransferencia'
import { useEventoSala } from '../hooks/useEventoSala'
import { useAvisosSala } from '../hooks/useAvisosSala'
import { useEscenario } from '../hooks/useEscenario'
import { useCaptura } from '../hooks/useCaptura'
import { useEfectosYCasillas } from '../hooks/useEfectosYCasillas'
import { useNpcCampo } from '../hooks/useNpcCampo'
import { useQuitarCampo } from '../hooks/useQuitarCampo'
import { useCampoPokemon } from '../hooks/useCampoPokemon'
import { useRehidratarCampo } from '../hooks/useRehidratarCampo'
import { useDatosGuardadosSala } from '../hooks/useDatosGuardadosSala'
import { useEstadosCampo } from '../hooks/useEstadosCampo'
import { usePantallaSala } from '../hooks/usePantallaSala'
import { useApiSala } from '../hooks/useApiSala'
import { useDispositivo } from '../hooks/useDispositivo'

export default function PartidaRoom({ children, personajeId = null, apiRef = null, pokemonInvocado = null, onFight = null, onPartyVersion = null, nombreJugador = null, onIniciativa = null, onPartyLocal = null, onClima = null, bloqueoEntrenador = null, onEfectos = null, onFxMesa = null, onEscena = null, partyOculta = false, onPokedex = null, inspiracion = null }) {
  const { id }      = useParams()
  const navigate    = useNavigate()
  // Pantalla encendida y sin "deslizar para recargar" mientras se juega
  useSalaDeJuego()
  // "Salir" es un icono pequeño junto al turno: se pide confirmación
  const [confirmarSalir, setConfirmarSalir] = useState(false)
  // Experiencia en mesa: cada cambio hace que el pop-up del DM revise lo pendiente
  const [xpRevisar, setXpRevisar] = useState(0)
  // Ataque de un Pokémon del DM contra un jugador: { atacante, move }
  const [ataqueDm, setAtaqueDm] = useState(null)
  const [zonaDm, setZonaDm] = useState(null)   // lo que una zona que dura le hace a alguien, por resolver (ZonaResolver)
  // NPC del DM: su ataque en curso ({ npc, accion?, detalle? }) y la ficha abierta ({ uid })
  const [ataqueNpc, setAtaqueNpc] = useState(null)
  const [fichaNpc, setFichaNpc] = useState(null)
  // Check del DM para apagar el daño automático (situación especial o bug).
  // Solo cambia su propia pantalla, así que se guarda en su navegador por partida.
  const claveDanoAuto = `dano-auto-${id}`
  const [danoAuto, setDanoAuto] = useState(() => {
    try { return localStorage.getItem(claveDanoAuto) !== '0' } catch { return true }
  })
  const cambiarDanoAuto = (v) => {
    setDanoAuto(v)
    try { localStorage.setItem(claveDanoAuto, v ? '1' : '0') } catch { /* sin almacenamiento */ }
  }
  const { user }    = useAuth()
  const logEndRef   = useRef(null)

  const [showParty, setShowParty]   = useState(false)
  const [terrenoTick, setTerrenoTick] = useState(0) // el máster no recibe su propio party_update
  const [showMapa, setShowMapa]     = useState(false)
  // ¿La partida tiene mapas de combate? (plan-mapas-combate.md) Sin esto la sala es la de siempre.
  const [conMapas, setConMapas]     = useState(false)
  const [showNotas, setShowNotas]   = useState(false)
  // Actividad: botón flotante abajo a la derecha que abre el registro encima
  const [logOpen, setLogOpen]       = useState(false)
  const [logVisto, setLogVisto]     = useState(0)   // líneas ya vistas, para el contador de nuevas
  // Iconos de la izquierda: se pueden esconder con el control de abajo a la
  // izquierda. Preferencia de cada quien en su navegador.
  const [ocultarIconos, setOcultarIconos] = useState(() => {
    try { return localStorage.getItem('partida.iconosOcultos') === '1' } catch { return false }
  })
  // Celular: tarjetas del DM plegadas (solo el icono). Claves 'p:uid' / 'n:uid',
  // guardadas en este dispositivo por partida.
  const clavePlegadas = `tarjetas-plegadas-${id}`
  const [plegadas, setPlegadas] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem(clavePlegadas) || '[]')) } catch { return new Set() }
  })
  const guardarPlegadas = (s) => {
    setPlegadas(s)
    try { localStorage.setItem(clavePlegadas, JSON.stringify([...s])) } catch { /* sin almacenamiento */ }
  }
  // Al abrirse el mapa del jugador se esconden (sin tocar su preferencia guardada): él decide si los saca
  const esconderIconos = useCallback(() => setOcultarIconos(true), [])
  const alternarIconos = () => setOcultarIconos(v => {
    try { localStorage.setItem('partida.iconosOcultos', v ? '0' : '1') } catch { /* sin almacenamiento */ }
    return !v
  })
  const [showPokedex, setShowPokedex] = useState(false)
  const [showNpcPicker, setShowNpcPicker] = useState(false)
  const [showIniciativa, setShowIniciativa] = useState(false)
  const [turnoBusy, setTurnoBusy] = useState(false)
  const [showInfo, setShowInfo]     = useState(false)   // personajes registrados (solo master)
  const [showItems, setShowItems] = useState(false)   // catálogo de items (solo master)
  const [inspectCharId, setInspectCharId] = useState(null) // ficha de personaje abierta desde el party (master)
  const [masterMoveInfo, setMasterMoveInfo] = useState(null) // detalle de un movimiento del panel del master
  const [inspectMasterPoke, setInspectMasterPoke] = useState(null) // detalle de un Pokémon del master en el campo
  const [inspectPoke, setInspectPoke]     = useState(null) // { personajeId, idpp } detalle de pokémon (master)
  // Pokédex abierta desde un Pokémon ya revelado en el campo (trainer/espectador):
  // pokemon_id de la especie a mostrar. pokedexInspectListo evita el parpadeo
  // en blanco mientras PokemonList hace su primera consulta, igual que la
  // Pokédex normal del trainer.
  const [pokedexInspectId, setPokedexInspectId] = useState(null)
  const [pokedexInspectLevel, setPokedexInspectLevel] = useState(null) // nivel de ESE ejemplar, para la XP al atrapar
  const [pokedexInspectListo, setPokedexInspectListo] = useState(false)
  // Pokédex libre del máster (botón lateral): la misma ventana, sin especie puesta
  const [pokedexLibre, setPokedexLibre] = useState(false)
  const cerrarPokedexInspect = () => { setPokedexInspectId(null); setPokedexLibre(false) }
  // Si es un celular (no tablet), si está en horizontal, y el intento de fijarlo en vertical.
  const {
    isPhone, isPhoneLandscape,
  } = useDispositivo()

  const isMaster = user?.role === 'master'

  const userInfo = useMemo(() => ({ ...user, personaje_id: personajeId ?? null, pokemon_invocado: pokemonInvocado ?? null }), [user, personajeId, pokemonInvocado])
  const presencia = usePartidaPresence(id, userInfo)
  const {
    conexion, resync, climaMeta, setClimaMeta, efectosAt, sendEfectos, fxMesa, sendFxMesa, presentes,
    log, setLogLocal, ultimaTirada, sendTirada, masterMessage, sendMasterMessage, activePokemons,
    sendPokemons, setPokemonsLocal, activeNpcs, sendNpcs, setNpcsLocal, lastAttack, sendAttack,
    sendActivity, partyUpdatedAt, partyLocalAt, sendPartyUpdate, sendPartyUpdateTotal, invocados,
    sendInvocado, background, eventFlashAt, sendEventState, sendEventFlash, fight, prize, captura,
    sendCaptura, eventIntroAt, sendEventIntro, hitAt, sendHitFlash, healAt, sendHealFlash, mapaPin,
    setMapaPin, sendMapaPin, clima, setClima, capturaAuto, setCapturaAuto, sendCapturaAuto, capturaFx,
    setCapturaFx, sendCapturaFx, removePokemonLocal, iniciativa, setIniciativaLocal, sendIniciativa,
    ataquesJugador, sendAtaqueJugador, resultadoAtaque,
  } = presencia

  // Lo que la partida guarda y se relee al entrar o reconectar: pin del mapa, clima, captura automática, iniciativa y registro; y terminar el turno propio.
  const {
    terminarTurno,
  } = useDatosGuardadosSala({
    id, resync, sendIniciativa, setCapturaAuto, setClima, setClimaMeta, setIniciativaLocal,
    setLogLocal, setMapaPin, setTurnoBusy, setConMapas,
  })

  // Efectos con duración (recordatorios) y casillas de acción del turno.
  const {
    avisoCasilla, cambiarCasillas, efectos, gastarCasilla, miClaveTurno, ponerEfecto, sacarEfecto,
    turnoClave,
  } = useEfectosYCasillas({
    efectosAt, id, iniciativa, onEfectos, resync, sendEfectos, sendIniciativa, user,
  })

  // ── Deshacer del DM ──
  // Sus últimos cambios de vida y de estado, para revertir un clic equivocado.
  // Varios toques seguidos sobre el mismo objetivo cuentan como uno solo.
  const [pilaDeshacer, setPilaDeshacer] = useState([]) // [{ clave, texto, revertir, at }]
  const deshaciendo = useRef(false)
  // Al devolver al campo a alguien que se quitó vuelve con otro uid (viejo → nuevo)
  const uids = useRef(new Map())
  const uidActual = (uid) => { let u = uid; while (uids.current.has(u)) u = uids.current.get(u); return u }
  const anotarDeshacer = (entrada) => {
    if (!isMaster || deshaciendo.current) return
    setPilaDeshacer(l => {
      const ult = l[l.length - 1]
      // Mismo objetivo en menos de 4 s: se funde con el anterior
      if (ult && entrada.fundir && ult.clave === entrada.clave && Date.now() - ult.at < 4000) {
        const f = entrada.fundir(ult)
        return f ? [...l.slice(0, -1), { ...f, at: Date.now() }] : l.slice(0, -1)
      }
      return [...l.slice(-9), { ...entrada, at: Date.now() }]
    })
  }
  const anotarVidaCampo = (tipo, uid, nombre, delta) => {
    if (!delta) return
    const hacer = (total) => ({
      clave: `vida-${tipo}-${uid}`, total,
      texto: `${total < 0 ? i18next.t('sala:PartidaRoom.deDano', { v: -total }) : i18next.t('sala:PartidaRoom.deCuracion', { total })} a ${nombre}`,
      revertir: () => (tipo === 'pokemon' ? handleHpChange : handleNpcHp)(uidActual(uid), -total),
      fundir: (ult) => { const t = (ult.total || 0) + delta; return t ? hacer(t) : null },
    })
    anotarDeshacer(hacer(delta))
  }
  const deshacerUltimo = async () => {
    const u = pilaDeshacer[pilaDeshacer.length - 1]
    if (!u) return
    setPilaDeshacer(l => l.slice(0, -1))
    deshaciendo.current = true
    // Si falla, queda como estaba y no se anuncia
    let hecho = true
    try { await u.revertir() } catch { hecho = false } finally { deshaciendo.current = false }
    if (hecho) sendActivity(i18next.t('sala:PartidaRoom.elDmDeshizo', { texto: u.publico || u.texto }), 'master', 'mensaje')
  }

  // ── Clima: daño al final del turno (arena y granizo provocados por un Pokémon) ──
  // Cada quien procesa a los suyos al terminar su turno, igual que los estados.
  const procesarClimaFin = async (k) => {
    if (!clima || !climaMeta?.causante) return
    if (yaProcesado(`clima-${k}`)) return
    if (isMaster) {
      for (const p of pokemonsVivos.current) {
        if (p.inBall || !(Number(p.hp_current) > 0)) continue
        const d = danoClimaFinTurno(clima, climaMeta, [p.type1, p.type2])
        if (!d) continue
        handleHpChange(p.uid, -d.dano)
        sendActivity(`${p.hidden ? i18next.t('sala:PartidaRoom.unPokemonSalvaje') : p.name} sufre ${d.texto}`, 'master', 'ataque')
      }
      return
    }
    if (personajeId == null || pokemonInvocado == null) return
    try {
      const pk = await apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}`).then(r => r.json())
      if (!(Number(pk.pokemon_current_hp ?? pk.pokemon_hp) > 0)) return
      const filas = await getEffectivenessRows().catch(() => null)
      const porId = filas ? typeNamesByIds(filas, pk.personaje_pokemon_type_1, pk.personaje_pokemon_type_2) : []
      const tipos = porId.length ? porId : [pk.pokemon_type_1, pk.pokemon_type_2].filter(Boolean)
      const d = danoClimaFinTurno(clima, climaMeta, tipos)
      if (!d) return
      await apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: -d.dano }) })
      sendActivity(`${pk.pokemon_apodo || pk.pokemon_name || i18next.t('sala:PartidaRoom.tuPokemon')} sufre ${d.texto}`, 'trainer', 'ataque')
      sendPartyUpdateTotal()
    } catch { /* sin datos no se aplica */ }
  }

  // Encender o apagar la captura automática (solo el máster). Igual que el
  // pin: se ve al instante y se deshace si el guardado falla.
  const cambiarCapturaAuto = useCallback(async (activa) => {
    sendCapturaAuto(activa)
    try {
      const res = await apiFetch(`/partida/${id}/captura-auto`, { method: 'PATCH', body: JSON.stringify({ activa }) })
      if (!res.ok) throw new Error()
      sendActivity(activa ? i18next.t('sala:PartidaRoom.capturaAutomaticaActivadaLa')
                          : i18next.t('sala:PartidaRoom.capturaAutomaticaDesactivadaEl'), 'master', 'mensaje')
    } catch {
      sendCapturaAuto(!activa)
    }
  }, [id, sendCapturaAuto, sendActivity])

  // Fijar, mover o quitar el pin (solo el máster). Se pinta al instante, se
  // guarda y se difunde; si el guardado falla, se deshace y no queda un pin
  // fantasma que solo ve quien lo puso.
  const cambiarMapaPin = useCallback(async (pin) => {
    const previo = mapaPin
    sendMapaPin(pin)
    try {
      const res = await apiFetch(`/partida/${id}/mapa-pin`, { method: 'PATCH', body: JSON.stringify({ pin }) })
      if (!res.ok) throw new Error()
      const d = await res.json()
      // Se adopta el pin ya normalizado por el servidor, pero solo aquí: lo que
      // difiere es el campo del mapa, que nadie dibuja, así que volver a
      // difundirlo sería un mensaje de más por cada clic.
      setMapaPin(d?.pin ?? null)
    } catch {
      sendMapaPin(previo)
    }
  }, [id, mapaPin, sendMapaPin, setMapaPin])

  // Atrapar Pokémon: panel de lanzamiento, tirada de captura automática y su animación.
  const {
    avisoBloqueo, ballIcon, capturaPrep, hasPokeballs, liveThrowTarget, loadPokeballs,
    onCapturaFxFin, onCapturaResuelta, openThrowPanel, pokeballs, setAvisoBloqueo, setCapturaPrep,
    setThrowTarget, throwBall, throwFx, throwing,
  } = useCaptura({
    activePokemons, bloqueoEntrenador, capturaAuto, capturaFx, gastarCasilla, id, isMaster,
    personajeId, removePokemonLocal, sendActivity, sendCaptura, sendCapturaFx, sendMasterMessage,
    sendPartyUpdateTotal, setCapturaFx,
  })

  // Expone el estado de lucha al padre (TrainerPartida oculta iconos de no-seleccionados)
  useEffect(() => { onFight?.(fight) }, [fight, onFight])

  // La iniciativa al padre (TrainerPartida marca el turno sobre su avatar)
  useEffect(() => { onIniciativa?.(iniciativa) }, [iniciativa, onIniciativa])

  // El clima al padre: el entrenador lo muestra en su columna de iconos, y
  // entonces aquí arriba ya no se pinta (ver ClimaChip más abajo)
  useEffect(() => { onClima?.(clima) }, [clima, onClima])

  // Notifica al padre cuando cambia la party (para que el trainer re-consulte su flag editable)
  useEffect(() => { onPartyVersion?.(partyUpdatedAt) }, [partyUpdatedAt, onPartyVersion])
  // Los cambios propios van aparte: el padre solo relee lo que muestra (su vida
  // en el avatar), sin recargar los paneles abiertos que ya tienen el valor nuevo
  useEffect(() => { if (partyLocalAt) onPartyLocal?.(partyLocalAt) }, [partyLocalAt, onPartyLocal])
  // Versión de la party para las vistas que solo la muestran: cambia con los
  // avisos de los demás y con los propios
  const partyVista = `${partyUpdatedAt}-${partyLocalAt}`

  // Avisos temporales de la sala: modo lucha, HP del evento, premio, captura y tiradas ajenas.
  const {
    fightChars, fightMsg, showCaptura, showHeal, showHit, showPrize, tiradaAjena,
  } = useAvisosSala({
    captura, fight, healAt, hitAt, id, isMaster, partyVista, personajeId, prize, ultimaTirada, user,
  })

  const eventKey = !background ? null
    : background.includes('/evento0/fire') ? 'fire'
      : background.includes('/evento0/frost') ? 'frost' : null
  const fireActive = eventKey === 'fire'
  const counterCfg = COUNTER_EVENTS[eventKey] || null

  // Evento Hielo y Fuego: botones Hit y Heal, inicio del evento y su secuencia de textos.
  const {
    eventFlash, introPhase, onHeal, onHit, startEvent,
  } = useEventoSala({
    eventFlashAt, eventIntroAt, fight, id, invocados, isMaster, sendEventFlash, sendEventIntro,
    sendEventState, sendHealFlash, sendHitFlash, sendMasterMessage, sendPartyUpdate,
  })

  // Acciones de la sala que usa el padre (TrainerPartida) a través de apiRef.
  useApiSala({
    activeNpcs, activePokemons, apiRef, cambiarCasillas, gastarCasilla, loadPokeballs, ponerEfecto,
    presentes, sacarEfecto, sendActivity, sendAtaqueJugador, sendAttack, sendCaptura, sendFxMesa,
    sendMasterMessage, sendPartyUpdate, terminarTurno, user,
  })

  // Difunde el Pokémon invocado del jugador cuando cambia
  useEffect(() => {
    if (personajeId != null) sendInvocado(personajeId, pokemonInvocado)
  }, [personajeId, pokemonInvocado, sendInvocado])

  // Al entrar o recargar, el campo (quién está invocado, oculto o en la pokébola) se relee de la base de datos.
  useRehidratarCampo({
    id, resync, setNpcsLocal, setPokemonsLocal,
  })

  // La sala fija a la pantalla, el registro que baja solo y el efecto visual de cada ataque.
  const {
    abrirCerrarLog, attackFx, nuevasLog,
  } = usePantallaSala({
    isMaster, lastAttack, log, logEndRef, logOpen, logVisto, setLogOpen, setLogVisto,
  })

  // Datos del escenario: la party de la mesa (compañeros en el campo), los efectos por objetivo y el turno actual.
  const {
    actor, aliados, efectosPorClave, rondaActual, terrenoEscena, turnoActual,
  } = useEscenario({
    activeNpcs, activePokemons, efectos, id, iniciativa, invocados, isMaster, partyVista, personajeId, pokemonInvocado, presentes, resync,
  })

  // Animaciones y sonidos de la mesa (no cambian nada del juego): hooks/useFxSala.js
  const { proyectil, golpeados, rotuloGolpe, temblor, rotulo, fuego, apagarFuego } = useFxSala({
    lastAttack, isMaster, iniciativa, user, log, masterMessage, fxMesa, onFxMesa, resultadoAtaque, sendActivity,
  })

  // Ayuda y ajustes (botón "?"), y los nombres de los iconos a la vista
  const [showAyuda, setShowAyuda] = useState(false)
  const [etiquetas, setEtiquetas] = useState(() => {
    try { return localStorage.getItem('partida.etiquetas') === '1' } catch { return false }
  })
  const cambiarEtiquetas = (v) => {
    setEtiquetas(v)
    try { localStorage.setItem('partida.etiquetas', v ? '1' : '0') } catch { /* sin almacenamiento */ }
  }

  // Pendientes del DM: lo que espera su decisión, en un solo sitio
  const [showPendientes, setShowPendientes] = useState(false)
  const [xpPendientes, setXpPendientes] = useState(0)
  useEffect(() => {
    if (!isMaster || !id) return
    let vigente = true
    apiFetch(`/partida/${id}/xp`).then(r => (r.ok ? r.json() : null))
      .then(d => { if (vigente) setXpPendientes(Array.isArray(d?.pendientes) ? d.pendientes.length : 0) }).catch(() => {})
    return () => { vigente = false }
  }, [isMaster, id, xpRevisar, turnoClave, partyVista])
  const totalPendientes = ataquesJugador.length + xpPendientes

  // El padre (TrainerPartida) necesita saber la ronda y los efectos para pintar los propios
  useEffect(() => { onEscena?.({ ronda: rondaActual, turnoUserId: turnoActual?.user_id ?? null }) }, [onEscena, rondaActual, turnoActual?.user_id])

  // Pokémon del DM en el campo: sacarlos, su vida (persistida) y ocultarlos o revelarlos.
  const {
    handleHpChange, handlePickPokemon, handleToggleHidden, handleToggleSalvaje, npcsVivos, pokemonsVivos, updatePokemon,
  } = useCampoPokemon({
    activeNpcs, activePokemons, anotarVidaCampo, id, sendActivity, sendFxMesa,
    sendMasterMessage, sendPokemons, setShowPokedex, setXpRevisar,
  })

  // Transferir un Pokémon del DM a un entrenador conectado.
  const {
    abrirTransferencia, cerrarTransferencia, confirmarTransferencia, nombreTrainer,
    nombresPersonaje, setNombresPersonaje, setTransferConfirm, setTransferDest, trainersConectados,
    transferBusy, transferConfirm, transferDest, transferError, transferPoke,
  } = useTransferencia({
    activePokemons, id, presentes, sendActivity, sendCaptura, sendMasterMessage, sendPartyUpdate,
    sendPokemons, setXpRevisar,
  })

  // Guarda o suelta al Pokémon de la pokébola. Se propaga por presencia, así que
  // el trainer ve la bola balanceándose sin poder lanzarle nada mientras esté dentro.
  const handleToggleBall = (uid) => {
    const p = activePokemons.find(x => x.uid === uid)
    if (!p) return
    const nuevo = !p.inBall
    updatePokemon(uid, { inBall: nuevo })
    apiFetch(`/partida/${id}/campo/${uid}`, { method: 'PATCH', body: JSON.stringify({ in_ball: nuevo }) }).catch(() => {})
    // Al guardarlo se le van los estados volátiles (Confuso, Retroceso)
    if (nuevo) quitarVolatilesCampo('pokemon', p)
  }

  // NPC del DM en el campo: sacarlos, su vida y ocultarlos o revelarlos.
  const {
    handleNpcHp, handleNpcToggleHidden, handlePickNpc, updateNpc,
  } = useNpcCampo({
    activeNpcs, anotarVidaCampo, id, npcsVivos, sendActivity, sendFxMesa, sendNpcs,
    setShowNpcPicker,
  })

  // Estados de un Pokémon o NPC del campo: uno no volátil y uno volátil, con
  // sus datos (meta). Se guardan en la fila del campo y se reparten con la tarjeta.
  // Estados alterados de los Pokémon y NPC del campo del DM: guardarlos y difundirlos.
  const {
    estadosCampo, guardarEstadoCampo, setEstadoCampo, setEstadosCampo,
  } = useEstadosCampo({
    anotarDeshacer, id, npcsVivos, pokemonsVivos, sendActivity, sendFxMesa, updateNpc,
    updatePokemon, combate: enCombate(iniciativa), uidActual,
  })

  // Estados alterados al pasar los turnos: daño, tiradas para librarse y limpieza al terminar el combate.
  const {
    aplicarEstadosTurno, colaEstadosTurno, quitarVolatilesCampo, setColaEstadosTurno, yaProcesado,
  } = useEstadosTurno({
    guardarEstadoCampo, handleHpChange, handleNpcHp, id, iniciativa, isMaster, npcsVivos,
    personajeId, pokemonInvocado, pokemonsVivos, procesarClimaFin, sendActivity, sendPartyUpdate,
    sendPartyUpdateTotal, user,
  })

  const entEstadosCampo = estadosCampo
    ? (estadosCampo.tipo === 'pokemon' ? activePokemons : activeNpcs).find(x => x.uid === estadosCampo.uid) || null
    : null
  const inmunesEstadosCampo = entEstadosCampo && estadosCampo.tipo === 'pokemon' ? estadosInmunes([entEstadosCampo.type1, entEstadosCampo.type2]) : []

  // Quitar del campo (y devolverlo desde Deshacer)
  const { handleRemove, handleNpcRemove } = useQuitarCampo({
    anotarDeshacer, id, npcsVivos, pokemonsVivos, sendNpcs, sendPokemons, uids,
  })

  // El NPC ataca con las acciones de su ficha: objetivo, tirada contra su AC
  // y daño aplicado (AtaqueNpc). accion/detalle llegan cuando se elige desde la ficha.
  const handleNpcAttack = (npc, accion = null, detalle = null) => {
    if (!npc) return
    setAtaqueNpc({ npc, accion, detalle })
  }
  // "Solo anunciar": mientras siga oculto no se delata quién atacó, solo que alguien lo hizo
  const anunciarAtaqueNpc = (npc) => {
    if (!npc) return
    sendActivity(npc.hidden ? i18next.t('sala:PartidaRoom.unJugadorHaAtacado') : i18next.t('sala:PartidaRoom.elJugadorHaAtacado', { name: npc.name }), 'master', 'ataque')
  }

  const handleCast = (pokemon, moveName, moveType) => {
    if (!pokemon) return
    // Con el movimiento completo: objetivo, tirada contra su AC y daño
    // aplicado (AtaqueDm). Sin él, solo se anuncia, como antes.
    const move = (pokemon.moves || []).find(m => m.move_name === moveName)
    if (move) { setAtaqueDm({ atacante: pokemon, move }); return }
    // Si está oculto, los jugadores no deben ver el nombre real (solo lo ve el master en su panel)
    const displayName = pokemon.hidden ? i18next.t('sala:PartidaRoom.elPokemon') : pokemon.name
    sendMasterMessage(i18next.t('sala:PartidaRoom.haUsadoElMovimiento', { displayName, moveName }))
    sendAttack({ pokemonName: pokemon.name, moveName, type: moveType, hidden: !!pokemon.hidden, sprite: pokemon.sprite, talla: pokemon.talla, origenClave: `campo-${pokemon.uid}` })
  }

  // Ataque de oportunidad del DM (lo pide el mapa): la criatura `uid` contra la ficha que se aleja
  // ({ tipo: 'personaje' | 'pokemon', ref, nombre }). Un Pokémon elige entre sus movimientos cuerpo a cuerpo; un NPC, entre sus acciones.
  const [oportDm, setOportDm] = useState(null)
  const atacarOportunidadDm = (uid, objetivo) => {
    const pk = presencia.activePokemons.find(x => String(x.uid) === String(uid))
    if (pk) { setOportDm({ atacante: pk, objetivo }); return true }
    const npc = presencia.activeNpcs.find(x => String(x.uid) === String(uid))
    if (npc && npc.master_npc_id != null) { setAtaqueNpc({ npc, accion: null, detalle: null, oportunidad: objetivo }); return true }
    return false
  }

  // Daño del terreno (lo pide el mapa, lo decide el DM): a una ficha { tipo: 'campo' | 'personaje' | 'pokemon', ref }
  const danoTerreno = async (ficha, dano, texto) => {
    const n = Math.max(0, Math.floor(Number(dano) || 0))
    if (!n || !ficha) return
    if (ficha.tipo === 'campo') {
      if (presencia.activePokemons.some(x => String(x.uid) === String(ficha.ref))) handleHpChange(String(ficha.ref), -n)
      else handleNpcHp(String(ficha.ref), -n)
    } else {
      // El Pokémon de un jugador cuelga de su entrenador: se busca de quién es el invocado
      const dueno = ficha.tipo === 'pokemon'
        ? (Object.entries(presencia.invocados || {}).find(([, pk]) => String(pk) === String(ficha.ref))?.[0]
          ?? presencia.presentes.find(p => String(p.pokemon_invocado) === String(ficha.ref))?.personaje_id)
        : ficha.ref
      if (dueno == null) return
      const url = ficha.tipo === 'pokemon' ? `/personaje/${dueno}/pokemon/${ficha.ref}/combate` : `/personaje/${dueno}/combate`
      const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: -n }) }).then(r => r.ok).catch(() => false)
      if (!ok) return
      sendPartyUpdate()
      anotarDeshacer({ clave: `terreno-${Date.now()}`, texto, revertir: async () => { await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: n }) }); sendPartyUpdate() } })
    }
    if (texto) sendActivity(texto, 'master', 'ataque')
  }

  // Lo común de la sala para sus piezas (partidaRoom/salaContext.js)
  const sala = { ...presencia, id, user, isMaster, personajeId, pokemonInvocado, conMapas, setEstadoCampo, esconderIconos, atacarOportunidadDm, danoTerreno, efectosPorClave, rondaActual, sacarEfecto, ponerEfecto, resolverZona: setZonaDm }

  return (
    <SalaContext.Provider value={sala}>
    <DadosProvider nombre={isMaster ? i18next.t('comun:nombres.elDm') : (nombreJugador || user?.user_name || i18next.t('comun:nombres.alguien'))}
      puedeOcultar={isMaster} inspiracion={inspiracion}
      onTirada={(t) => sendTirada({ ...t, user_id: user?.user_id })}>
    <div className={`modo-oscuro fixed inset-0 flex flex-col text-white overflow-hidden bg-[#0B0B0F] ${ocultarIconos ? 'iconos-ocultos' : ''} ${temblor ? 'animate-sala-temblor' : ''}`}
      style={{ backgroundImage: 'radial-gradient(ellipse 60% 38% at 50% 108%, #1B1B22 0, #1B1B22 60%, transparent 61%)' }}>

      {/* Nombres de los iconos: al pasar el ratón, al mantener pulsado, o todos
          a la vez si se activan en la ayuda */}
      <EtiquetasIconos todas={etiquetas && !ocultarIconos} />

      {!isMaster && !background && <FondoCampo terreno={terrenoEscena} clima={clima} />}

      {/* Sin conexión con la mesa: se avisa, y al volver se relee todo */}
      {conexion === 'caida' && !isMaster && <AvisoConexion />}

      {/* Aviso de casilla de acción ya gastada (no bloquea) */}
      {avisoCasilla && (
        <div role="status" aria-live="polite" key={avisoCasilla.at}
          className="fixed top-[4.25rem] left-1/2 -translate-x-1/2 z-[140] max-w-[92vw] flex items-center gap-2 px-4 py-2 rounded-full
                     bg-[#3A2F12] border border-aviso/60 text-[13px] font-semibold text-white shadow-lg animate-hoja">
          <AlertTriangle size={15} className="text-aviso shrink-0" /> {avisoCasilla.texto}
        </div>
      )}

      <CapasFx proyectil={proyectil} rotuloGolpe={rotuloGolpe} rotulo={rotulo} fuego={fuego} apagarFuego={apagarFuego} />

      {/* modo-oscuro en la raíz: todas las ventanas de la sala que usan los
          colores del rediseño salen en el gris del panel de combate. */}
      <BarraSuperior cambiarCasillas={cambiarCasillas} counterCfg={counterCfg} deshacerUltimo={deshacerUltimo} eventFlash={eventFlash} fireActive={fireActive} miClaveTurno={miClaveTurno} pilaDeshacer={pilaDeshacer} setConfirmarSalir={setConfirmarSalir} setShowPendientes={setShowPendientes} terminarTurno={terminarTurno} totalPendientes={totalPendientes} turnoActual={turnoActual} turnoBusy={turnoBusy} />

      {conexion === 'caida' && isMaster && <AvisoConexion enFlujo />}

      <VentanasCombate zonaDm={zonaDm} setZonaDm={setZonaDm} oportDm={oportDm} setOportDm={setOportDm} anunciarAtaqueNpc={anunciarAtaqueNpc} ataqueNpc={ataqueNpc} fichaNpc={fichaNpc} handleNpcAttack={handleNpcAttack} setAtaqueNpc={setAtaqueNpc} setFichaNpc={setFichaNpc} abrirCerrarLog={abrirCerrarLog} alternarIconos={alternarIconos} anotarDeshacer={anotarDeshacer} aplicarEstadosTurno={aplicarEstadosTurno} ataqueDm={ataqueDm} avisoBloqueo={avisoBloqueo} cambiarEtiquetas={cambiarEtiquetas} colaEstadosTurno={colaEstadosTurno} confirmarSalir={confirmarSalir} danoAuto={danoAuto} entEstadosCampo={entEstadosCampo} estadosCampo={estadosCampo} etiquetas={etiquetas} handleHpChange={handleHpChange} handleNpcHp={handleNpcHp} inmunesEstadosCampo={inmunesEstadosCampo} isPhoneLandscape={isPhoneLandscape} logEndRef={logEndRef} logOpen={logOpen} navigate={navigate} nuevasLog={nuevasLog} ocultarIconos={ocultarIconos} ponerEfecto={ponerEfecto} setAtaqueDm={setAtaqueDm} setAvisoBloqueo={setAvisoBloqueo} setColaEstadosTurno={setColaEstadosTurno} setConfirmarSalir={setConfirmarSalir} setEstadoCampo={setEstadoCampo} setEstadosCampo={setEstadosCampo} setShowAyuda={setShowAyuda} setShowPendientes={setShowPendientes} showAyuda={showAyuda} showPendientes={showPendientes} totalPendientes={totalPendientes} xpPendientes={xpPendientes} xpRevisar={xpRevisar} />

      <AvisosEvento fightChars={fightChars} fightMsg={fightMsg} introPhase={introPhase} isPhone={isPhone} isPhoneLandscape={isPhoneLandscape} onClima={onClima} onIniciativa={onIniciativa} showHeal={showHeal} showHit={showHit} showPrize={showPrize} terminarTurno={terminarTurno} turnoBusy={turnoBusy} />

      {/* Main layout */}
      <div className="relative flex flex-1 overflow-hidden">

        <BotonesLaterales onPokedexJugador={onPokedex} setNombresPersonaje={setNombresPersonaje} setPokedexInspectId={setPokedexInspectId} setPokedexInspectLevel={setPokedexInspectLevel} setPokedexInspectListo={setPokedexInspectListo} setPokedexLibre={setPokedexLibre} setShowInfo={setShowInfo} setShowIniciativa={setShowIniciativa} setShowItems={setShowItems} setShowMapa={setShowMapa} setShowNotas={setShowNotas} setShowParty={setShowParty} />

        <CentroSala setFichaNpc={setFichaNpc} actor={actor} abrirTransferencia={abrirTransferencia} aliados={aliados} attackFx={attackFx} ballIcon={ballIcon} cambiarCapturaAuto={cambiarCapturaAuto} cambiarDanoAuto={cambiarDanoAuto} counterCfg={counterCfg} danoAuto={danoAuto} efectosPorClave={efectosPorClave} golpeados={golpeados} guardarPlegadas={guardarPlegadas} handleCast={handleCast} handleHpChange={handleHpChange} handleNpcAttack={handleNpcAttack} handleNpcHp={handleNpcHp} handleNpcRemove={handleNpcRemove} handleNpcToggleHidden={handleNpcToggleHidden} handleRemove={handleRemove} handleToggleBall={handleToggleBall} handleToggleHidden={handleToggleHidden} handleToggleSalvaje={handleToggleSalvaje} hasPokeballs={hasPokeballs} isPhone={isPhone} liveThrowTarget={liveThrowTarget} onHeal={onHeal} onHit={onHit} openThrowPanel={openThrowPanel} partyOculta={partyOculta} partyVista={partyVista} plegadas={plegadas} pokeballs={pokeballs} rondaActual={rondaActual} sacarEfecto={sacarEfecto} setEstadosCampo={setEstadosCampo} setInspectMasterPoke={setInspectMasterPoke} setMasterMoveInfo={setMasterMoveInfo} setShowIniciativa={setShowIniciativa} setPokedexInspectId={setPokedexInspectId} setPokedexInspectLevel={setPokedexInspectLevel} setPokedexInspectListo={setPokedexInspectListo} setShowNpcPicker={setShowNpcPicker} setShowPokedex={setShowPokedex} setTerrenoTick={setTerrenoTick} setThrowTarget={setThrowTarget} startEvent={startEvent} terrenoEscena={terrenoEscena} terrenoTick={terrenoTick} throwBall={throwBall} throwFx={throwFx} throwing={throwing} turnoActual={turnoActual}>

          {children}

        </CentroSala>

      </div>

      <VentanasSala cambiarMapaPin={cambiarMapaPin} capturaPrep={capturaPrep} cerrarTransferencia={cerrarTransferencia} confirmarTransferencia={confirmarTransferencia} inspectCharId={inspectCharId} inspectMasterPoke={inspectMasterPoke} inspectPoke={inspectPoke} masterMoveInfo={masterMoveInfo} nombreTrainer={nombreTrainer} onCapturaFxFin={onCapturaFxFin} onCapturaResuelta={onCapturaResuelta} partyVista={partyVista} setCapturaPrep={setCapturaPrep} setInspectCharId={setInspectCharId} setInspectMasterPoke={setInspectMasterPoke} setInspectPoke={setInspectPoke} setMasterMoveInfo={setMasterMoveInfo} setShowInfo={setShowInfo} setShowItems={setShowItems} setShowMapa={setShowMapa} setShowNotas={setShowNotas} setShowParty={setShowParty} setTransferConfirm={setTransferConfirm} setTransferDest={setTransferDest} showCaptura={showCaptura} showInfo={showInfo} showItems={showItems} showMapa={showMapa} showNotas={showNotas} showParty={showParty} terrenoTick={terrenoTick} trainersConectados={trainersConectados} transferBusy={transferBusy} transferConfirm={transferConfirm} transferDest={transferDest} transferError={transferError} transferPoke={transferPoke} />

      <VentanasMesa cerrarPokedexInspect={cerrarPokedexInspect} handlePickNpc={handlePickNpc} handlePickPokemon={handlePickPokemon} nombresPersonaje={nombresPersonaje} pokedexInspectId={pokedexInspectId} pokedexInspectLevel={pokedexInspectLevel} pokedexInspectListo={pokedexInspectListo} pokedexLibre={pokedexLibre} setPokedexInspectListo={setPokedexInspectListo} setShowIniciativa={setShowIniciativa} setShowNpcPicker={setShowNpcPicker} setShowPokedex={setShowPokedex} showIniciativa={showIniciativa} showNpcPicker={showNpcPicker} showPokedex={showPokedex} tiradaAjena={tiradaAjena} />
    </div>
    </DadosProvider>
    </SalaContext.Provider>
  )
}
