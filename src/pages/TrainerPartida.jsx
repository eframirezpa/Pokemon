import { useState, useEffect, useRef } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import i18next from 'i18next'
import { JugadorContext } from '../components/trainerPartida/jugadorContext'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import PartidaRoom from '../components/PartidaRoom'
import PendingImprovementModal from '../components/PendingImprovementModal'
import RepartoXpEntrenador from '../components/partida/RepartoXpEntrenador'
import EvolucionModal from '../components/EvolucionModal'
import { enCombate, participanteEnTurno, sonarTurno, vibrarTurno } from '../lib/turno'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { volumenActual } from '../lib/preferencias'
import { clavesEstados, incapacitado } from '../lib/estados'
import { ICONO_REDONDO } from '../lib/trainerCombatShared'
import PanelesControl from '../components/trainerPartida/PanelesControl'
import VentanasPersonaje from '../components/trainerPartida/VentanasPersonaje'
import CampoPropio from '../components/trainerPartida/CampoPropio'
import VentanasAtaque from '../components/trainerPartida/VentanasAtaque'
import VentanasNivel from '../components/trainerPartida/VentanasNivel'
import { useAtaquePokemon } from '../hooks/useAtaquePokemon'
import { usePanelesControl } from '../hooks/usePanelesControl'
import { useRecursosPersonaje } from '../hooks/useRecursosPersonaje'

export default function TrainerPartida() {
  const { id }   = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const stateId  = location.state?.personaje?.id_personaje ?? null
  const nombrePartida = location.state?.nombre ?? null

  const [personajeId, setPersonajeId] = useState(stateId)
  const [showPokedex, setShowPokedex] = useState(false)
  const [pokedexListo, setPokedexListo] = useState(false) // primera consulta resuelta
  const [showChar, setShowChar]       = useState(false)
  const [evoAuto, setEvoAuto]         = useState(null) // Pokémon cuya evolución se ofrece al terminar sus mejoras de nivel
  const [showMochila, setShowMochila] = useState(false)
  const [showEquip, setShowEquip]     = useState(false)
  const [showBelt, setShowBelt]       = useState(false)
  const [showPC, setShowPC]           = useState(false)
  const [showEdit, setShowEdit]       = useState(false)
  const [isEditable, setIsEditable]   = useState(false) // personaje_is_editable (lo controla el master)
  const [avisoEditar, setAvisoEditar] = useState(false) // aviso de aprobación del DM antes del lápiz
  const [enCentro, setEnCentro]       = useState(false) // personaje_en_centro_pokemon (lo controla el master)
  const [isInspirado, setIsInspirado] = useState(false) // personaje_inspirado (lo activa el master)
  const [showInspiradoInfo, setShowInspiradoInfo] = useState(false)
  const [pending, setPending]         = useState([])    // mejoras de nivel por confirmar (secuencial)
  const [renames, setRenames]         = useState([])    // Pokémon recibidos pendientes de renombrar
  const [levelUps, setLevelUps]       = useState([])    // niveles de entrenador por confirmar
  const [charSkills, setCharSkills]   = useState([])    // habilidades del entrenador
  const [charEstados, setCharEstados] = useState(null)  // estados alterados del entrenador
  const [pokeEstados, setPokeEstados] = useState(null)  // ...y los del Pokémon abierto
  // Datos de los estados (rondas, DC de Congelado, periodo de gracia): lib/estados.js
  const [charEstadosMeta, setCharEstadosMeta] = useState(null)
  const [pokeEstadosMeta, setPokeEstadosMeta] = useState(null)
  const [charNombre, setCharNombre]   = useState('')    // nombre del personaje, no del usuario
  const [recursos, setRecursos]       = useState([])    // Extra Points de la ruta
  const [recursosTitulo, setRecursosTitulo] = useState('Trainer')
  const [recursosRasgos, setRecursosRasgos] = useState([]) // rasgos de la ruta ya alcanzados
  const [especialidades, setEspecialidades] = useState([]) // especialidades del entrenador
  const [recursosFeat, setRecursosFeat] = useState([])   // puntos que dan los feats (Lucky Points)
  const [recursoEdit, setRecursoEdit] = useState(null)  // recurso en el lápiz
  const [dadoBatalla, setDadoBatalla] = useState(null)  // recurso de dados a punto de gastarse
  const [recursoVal, setRecursoVal]   = useState(0)
  // Dados de golpe: { actual, maximo }. Van aparte de charData/pokeData porque
  // el panel los muta en vivo y esos objetos se rearman al abrir el control.
  const [hdTrainer, setHdTrainer]     = useState(null)
  const [hdPoke, setHdPoke]           = useState(null)
  const [showDescanso, setShowDescanso] = useState(false)
  const [apodoEdit, setApodoEdit]     = useState({ id: null, value: '' })
  // Paso de confirmación del apodo que recuerda el género (id del Pokémon)
  const [apodoConfirmar, setApodoConfirmar] = useState(null)
  const [renameBusy, setRenameBusy]   = useState(false)
  const [renameError, setRenameError] = useState('')
  const [partyVersion, setPartyVersion] = useState(0)   // cambia cuando el master actualiza la party
  const [pokemonInvocado, setPokemonInvocado] = useState(null) // id_personaje_pokemon
  const [invocadoSprite, setInvocadoSprite]   = useState(null)
  // Talla del invocado (pokemon_size): cambia el tamaño del sprite y de sus animaciones
  const [invocadoTalla, setInvocadoTalla]     = useState(null)
  // Efecto de invocación (destello + rayo + partículas): solo el momento en
  // que el jugador ELIGE un Pokémon del cinturón, no al restaurarlo de una
  // recarga -ahí no hay "instante de invocación" que animar, ya estaba en
  // campo-. `key` fuerza a que se vuelva a montar si se invoca dos veces
  // seguidas con el mismo sprite.
  const [summonFx, setSummonFx] = useState(null) // { sprite, key } o null
  useEffect(() => {
    if (!summonFx) return
    const t = setTimeout(() => setSummonFx(null), 1300)
    return () => clearTimeout(t)
  }, [summonFx])
  const [openControl, setOpenControl] = useState(null) // 'trainer' | 'pokemon' | null (solo uno a la vez)
  // Objetivo ya elegido al abrir el panel desde el propio objetivo ("atacar directo")
  const [objetivoDirecto, setObjetivoDirecto] = useState(null)
  // Motivo por el que ahora mismo no se puede atacar (lo pone el mapa de combate: fuera de tu turno)
  const [bloqueoMapa, setBloqueoAtaque] = useState(null)
  // Con el mapa a la vista, los iconos propios de abajo pueden tapar tokens: se pueden esconder
  const [mapaALaVista, setMapaALaVista] = useState(false)
  // Casillas ya gastadas en mi turno ('accion,adicional'), mientras hay mapa y combate: con ellas no se ataca
  const [casillasMapa, setCasillasMapa] = useState('')
  const [sinIconosPropios, setSinIconosPropios] = useState(false)
  // Lo de arriba (aviso del DM, turno, salir): el ojito lo esconde junto con lo propio; al abrirse el mapa nacen escondidos los dos
  const [sinTop, setSinTop] = useState(false)
  useEffect(() => { setSinTop(mapaALaVista); setSinIconosPropios(mapaALaVista) }, [mapaALaVista])
  const algoOculto = sinIconosPropios || sinTop
  useEffect(() => {
    const cl = document.body.classList
    cl.toggle('sin-iconos-top', mapaALaVista && sinTop)
    return () => cl.remove('sin-iconos-top')
  }, [mapaALaVista, sinTop])
  const [cargandoPanel, setCargandoPanel] = useState(null) // panel que se está pidiendo, o null
  const [charProfs, setCharProfs] = useState(null) // proficiencias del entrenador (de /full)
  const [heldOpen, setHeldOpen] = useState(false)   // popup de objetos equipados del Pokémon
  const [charData, setCharData] = useState(null)
  const [pokeData, setPokeData] = useState(null)
  const partidaApiRef = useRef(null) // acciones expuestas por PartidaRoom (p. ej. sendPartyUpdate)
  const [fight, setFight] = useState({ active: false, players: [] }) // modo lucha
  // Monitor (PC/escritorio con mouse) → iconos más grandes
  const [isMonitor, setIsMonitor] = useState(() => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  const [tickParty, setTickParty] = useState(0) // fuerza releer mi party (estados, terreno) tras usar un item
  const [miParty, setMiParty] = useState(null) // mi entrada en la party: trae los terrenos
  const [estadosPopup, setEstadosPopup] = useState(null) // 'trainer' | 'pokemon' | null
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const onChange = () => setIsMonitor(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Lee si el personaje es editable y si está inspirado (lo activa el master).
  // Se re-consulta al recibir party_update.
  useEffect(() => {
    if (!personajeId) return
    apiFetch(`/personaje/${personajeId}`)
      .then(r => r.json())
      .then(d => {
        setIsEditable(!!d?.personaje_is_editable)
        setEnCentro(!!d?.personaje_en_centro_pokemon)
        setIsInspirado(!!d?.personaje_inspirado)
      })
      .catch(() => {})
  }, [personajeId, partyVersion])

  // Gasta la inspiración: a mano desde su aviso, o al repetir un d20 (DadosProvider)
  const gastarInspiracion = async ({ repite = false } = {}) => {
    const res = await apiFetch(`/personaje/${personajeId}/inspirado/usar`, { method: 'POST' }).catch(() => null)
    if (res?.ok || res?.status === 409) setIsInspirado(false)
    if (!res?.ok) return false
    const nombre = nombrePj || user?.user_name
    partidaApiRef.current?.registrar?.(i18next.t(repite ? 'sala:InspiradoAura.repiteConInspiracion' : 'sala:InspiradoAura.usaSuInspiracion', { nombre }), 'mensaje')
    partidaApiRef.current?.sendPartyUpdate?.()
    return true
  }

  // Terreno propio y del Pokémon invocado: lo pone el máster, así que se relee
  // con cada party_update. Sale de la party porque ahí ya vienen los dos.
  useEffect(() => {
    if (!personajeId || !id) return
    apiFetch(`/personaje/party?id_partida=${id}`)
      .then(r => r.json())
      .then(list => {
        const yo = Array.isArray(list) ? list.find(c => String(c.id_personaje) === String(personajeId)) ?? null : null
        setMiParty(yo)
        // Los estados también salen de aquí: sin esto solo se cargaban al abrir
        // el panel de combate, y tras un refresco quedaban ocultos hasta entonces.
        setCharEstados(yo?.personaje_estados ?? null)
        setCharEstadosMeta(yo?.personaje_estados_meta ?? null)
        const pk = (yo?.pokemons || []).find(p => String(p.id_personaje_pokemon) === String(pokemonInvocado))
        setPokeEstados(pk?.personaje_pokemon_estados ?? null)
        setPokeEstadosMeta(pk?.personaje_pokemon_estados_meta ?? null)
      })
      .catch(() => {})
  }, [personajeId, id, partyVersion, pokemonInvocado, tickParty])
  const terrenoTrainer = miParty?.personaje_terreno ?? null
  // charNombre solo se carga al abrir el panel del entrenador; la party llega
  // al entrar, así que las tiradas y el registro no dependen de haberlo abierto.
  const nombrePj = charNombre || miParty?.nombre_personaje || ''
  const terrenoPokemon = (miParty?.pokemons || []).find(p => String(p.id_personaje_pokemon) === String(pokemonInvocado))?.personaje_pokemon_terreno ?? null
  // Lado base de las figuras propias (entrenador e invocado) en el campo
  const ladoBase = isMonitor ? 92 : 62
  const avatarPx = ladoBase
  // ── Turno (iniciativa): anillo en mi avatar o en mi Pokémon, y un aviso
  // con sonido cuando me toca. La iniciativa llega desde PartidaRoom.
  const [iniciativa, setIniciativa] = useState(null)
  const [clima, setClima] = useState(null) // lo avisa PartidaRoom; va en la columna de iconos
  // Compañeros en el campo: se pueden ocultar (preferencia de este navegador)
  const [partyOculta, setPartyOculta] = useState(() => {
    try { return localStorage.getItem('partida.partyOculta') === '1' } catch { return false }
  })
  const alternarPartyCampo = () => setPartyOculta(v => {
    try { localStorage.setItem('partida.partyOculta', v ? '0' : '1') } catch { /* sin almacenamiento */ }
    return !v
  })
  const [efectosMesa, setEfectosMesa] = useState([])           // efectos con duración de toda la mesa
  const [escena, setEscena] = useState({ ronda: null, turnoUserId: null })
  const [turnoBusy, setTurnoBusy] = useState(false)
  const terminarTurno = async () => {
    setTurnoBusy(true)
    try { await partidaApiRef.current?.terminarTurno?.() } finally { setTurnoBusy(false) }
  }
  const enTurno = participanteEnTurno(iniciativa)
  const miTurno = !!enTurno && String(enTurno.user_id) === String(user?.user_id)
  const turnoDelPokemon = miTurno && enTurno.personaje_pokemon_id != null
    && String(enTurno.personaje_pokemon_id) === String(pokemonInvocado)
  // Clave del turno para detectar cuándo empieza uno nuevo mío (y no avisar
  // dos veces del mismo al repintar)
  const claveTurno = miTurno ? `${iniciativa.ronda ?? 1}-${iniciativa.turno ?? 0}` : null
  const [turnoPrevio, setTurnoPrevio] = useState(claveTurno)
  const [avisoTurno, setAvisoTurno] = useState(null)
  if (claveTurno !== turnoPrevio) {
    setTurnoPrevio(claveTurno)
    if (claveTurno) setAvisoTurno(claveTurno)
  }
  useEffect(() => {
    if (!avisoTurno) return
    sonarTurno(volumenActual())
    vibrarTurno()
    const t = setTimeout(() => setAvisoTurno(null), 5000)
    return () => clearTimeout(t)
  }, [avisoTurno])

  const invocadoParty = (miParty?.pokemons || []).find(p => String(p.id_personaje_pokemon) === String(pokemonInvocado)) ?? null
  const vidaInvocado = invocadoParty?.pokemon_current_hp ?? null
  // Exhaust de cada uno, para el "-N" junto a su icono en la mesa
  const exhaustTrainer = Number(miParty?.personaje_exahust_lvl) || 0
  const exhaustInvocado = Number((miParty?.pokemons || []).find(p => String(p.id_personaje_pokemon) === String(pokemonInvocado))?.personaje_pokemon_exahust_lvl) || 0

  // Mejoras pendientes por subida de nivel: se muestran al entrar y tras subir experiencia
  const refreshPending = () => {
    if (!personajeId) return
    apiFetch(`/personaje/${personajeId}/pending-improvements`)
      .then(r => r.json())
      .then(d => setPending(Array.isArray(d) ? d : []))
      .catch(() => {})
  }

  // Pokémon recién recibidos que aún hay que renombrar. Se consulta también en
  // cada party_update, que es lo que disparan las dos transferencias.
  const refreshRenames = () => {
    if (!personajeId) return
    apiFetch(`/personaje/${personajeId}/pokemon/pending-rename`)
      .then(r => r.json())
      .then(d => setRenames(Array.isArray(d) ? d : []))
      .catch(() => {})
  }
  // Niveles de entrenador pendientes de confirmar. Se persisten, así que
  // sobreviven a una recarga: subir de nivel ocurre en el servidor y el jugador
  // puede no estar mirando cuando pasa.
  // Si esta recarga falla, la lista se queda con el pendiente que se acaba de
  // confirmar y la ventana no se reemplaza. Tragarse el error dejaba al jugador
  // mirando una pantalla que no avanza y sin nada que leer, así que al menos se
  // deja constancia en la consola.
  const refreshLevelUps = () => {
    if (!personajeId) return
    apiFetch(`/personaje/${personajeId}/improvements`)
      .then(r => r.json())
      .then(d => setLevelUps(Array.isArray(d) ? d : []))
      .catch(e => console.error('No se pudo releer las subidas de nivel:', e))
  }
  // Ganar experiencia o subir de nivel un Pokémon puede subir también al
  // entrenador, porque su nivel se deriva de los niveles de sus Pokémon. Hay
  // que releer las DOS colas: sin esto la ventana de leveo no aparecía hasta
  // recargar, ya que solo se refrescaba con partyVersion, que únicamente mueve
  // el máster.
  const trasEventoPokemon = () => { refreshPending(); refreshLevelUps() }

  // El descanso toca HP, dados y PP de varios a la vez: al terminar se cierra
  // el control abierto para que no muestre valores viejos.
  const abrirDescanso = () => setShowDescanso(true)
  const trasDescanso = () => {
    setOpenControl(null); setCharData(null); setPokeData(null); trasEventoPokemon()
    partidaApiRef.current?.sendPartyUpdate?.() // la vida recuperada, a todos (y a mi avatar)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  useEffect(() => { refreshPending() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [personajeId])
  useEffect(() => { refreshRenames() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [personajeId, partyVersion])
  useEffect(() => { refreshLevelUps()   }, [personajeId, partyVersion])

  // Recupera el personaje del usuario: state → localStorage → backend (para recargas).
  // Un usuario puede tener varios personajes en la misma partida (el lobby los lista
  // para elegir), así que cuando no hay elección guardada NO se puede adivinar: antes
  // se tomaba el primero de la lista y cargaba el personaje equivocado.
  // La clave lleva el usuario: sin él, dos cuentas en el mismo navegador
  // compartían la elección y la segunda cargaba el personaje de la primera
  // -y lo anunciaba así en la partida, con su nombre-. El v3 descarta las
  // elecciones que guardó la clave compartida.
  useEffect(() => {
    if (!user?.user_id) return
    const storeKey = `trainer_personaje_v3_${user.user_id}_${id}`
    if (stateId) { localStorage.setItem(storeKey, String(stateId)); return }

    const stored = localStorage.getItem(storeKey)
    if (stored) { setPersonajeId(Number(stored)); return }

    apiFetch(`/personaje?id_partida=${id}`)
      .then(r => r.json())
      .then(list => {
        const arr = Array.isArray(list) ? list : []
        if (arr.length === 1) {
          // Un solo personaje: no hay ambigüedad posible
          setPersonajeId(arr[0].id_personaje)
          localStorage.setItem(storeKey, String(arr[0].id_personaje))
          return
        }
        // Varios (o ninguno): que lo elija en el lobby en vez de adivinar
        navigate(`/partida-lobby/${id}`, { replace: true, state: { nombre: nombrePartida } })
      })
      .catch(() => {})
  }, [id, stateId, navigate, nombrePartida, user?.user_id])

  // Restaura el Pokémon invocado tras una recarga: se persiste en personaje_pokemon_is_in_game
  useEffect(() => {
    if (!personajeId) return
    apiFetch(`/personaje/${personajeId}/pokemon?en_equipo=1`)
      .then(r => r.json())
      .then(list => {
        const inGame = Array.isArray(list) && list.find(p => p.personaje_pokemon_is_in_game)
        if (inGame) {
          const sprite = (inGame.pokemon_is_shiny && inGame.pokemon_media_main_shiny)
            ? inGame.pokemon_media_main_shiny
            : (inGame.pokemon_media_main || inGame.pokemon_media_sprite)
          setPokemonInvocado(inGame.id_personaje_pokemon)
          setInvocadoSprite(sprite)
          setInvocadoTalla(inGame.pokemon_size ?? null)
        }
      })
      .catch(() => {})
  }, [personajeId])

  // Recursos del personaje en la mesa: Pokémon en juego, puntos de ruta y de feats, dados de batalla, dados de golpe, vínculo y estados.
  const {
    abrirLapizBond, abrirLapizDados, gastarBond, gastarRecurso, guardarEstados, guardarRecurso,
    persistEnJuego, quitarGracia, usarDadoBatalla,
  } = useRecursosPersonaje({
    charEstados, charEstadosMeta, combate: enCombate(iniciativa), dadoBatalla, hdPoke, hdTrainer, partidaApiRef, personajeId,
    pokeData, pokeEstados, pokeEstadosMeta, pokemonInvocado, recursoEdit, recursoVal,
    setCharEstados, setCharEstadosMeta, setDadoBatalla, setHdPoke, setHdTrainer, setPokeData,
    setPokeEstados, setPokeEstadosMeta, setRecursoEdit, setRecursoVal, setRecursos,
    setRecursosFeat,
  })

  // Abrir los paneles de combate del entrenador y del Pokémon (cargan su ficha) y lo que pasa tras curar, aprender una MT, evolucionar o mejorar.
  const {
    alAprenderTm, alCurar, alEvolucionar, openPokemonControl, openTrainerControl, trasMejora,
  } = usePanelesControl({
    nombrePj, openControl, partidaApiRef, partyVersion, personajeId, pokemonInvocado,
    setCargandoPanel, setCharData, setCharEstados, setCharEstadosMeta, setCharNombre, setCharProfs,
    setCharSkills, setEspecialidades, setEvoAuto, setHdPoke, setHdTrainer, setInvocadoSprite,
    setInvocadoTalla, setOpenControl, setPokeData, setPokeEstados, setPokeEstadosMeta, setRecursos,
    setRecursosFeat, setRecursosRasgos, setRecursosTitulo, setTickParty, trasEventoPokemon,
  })

  // Avisa a los demás (cuando el último guardado terminó) para que la Party se actualice en vivo
  const notifyParty = () => {
    Promise.resolve(pendingPersist.current).finally(() => partidaApiRef.current?.sendPartyUpdate?.())
  }

  // Cierra el control y avisa a los demás
  const closeControl = () => {
    setOpenControl(null)
    setObjetivoDirecto(null)
    notifyParty()
  }

  // Ataque del Pokémon invocado: objetivo, fórmula, PP, daño y lanzamiento, con «Atrás» en cada paso.
  const ataque = useAtaquePokemon({
    closeControl, id, invocadoSprite, invocadoTalla, partidaApiRef, personajeId, pokeData,
    pokemonInvocado, setPokeData,
  })
  const { tiposInvocado } = ataque

  const toBody = (patch) => {
    const b = {}
    // Con la diferencia (del panel de combate) suma el servidor; el valor a
    // secas queda para quien solo conoce el número final
    if ('hpDelta' in patch) { b.delta_hp = patch.hpDelta; if (patch.hpTope != null) b.tope_hp = patch.hpTope }
    else if ('hp' in patch) b.current_hp = patch.hp
    if ('exhaust' in patch) b.exhaust_lvl = patch.exhaust
    if ('dsts' in patch) b.dsts = patch.dsts
    if ('dstf' in patch) b.dstf = patch.dstf
    return b
  }
  const pendingPersist = useRef(Promise.resolve())
  // Tras guardar, avisa a la party para que se actualice (la propia incluida).
  // La vida se mueve de a un punto por clic: el aviso espera a que se dejen de
  // tocar los botones, así quitar 20 sale como un solo "−20" y no veinte "−1".
  const avisoTimer = useRef(null)
  const avisarParty = () => {
    clearTimeout(avisoTimer.current)
    avisoTimer.current = setTimeout(() => {
      Promise.resolve(pendingPersist.current).finally(() => partidaApiRef.current?.sendPartyUpdate?.())
    }, 700)
  }
  useEffect(() => () => clearTimeout(avisoTimer.current), [])
  const persistChar = (patch) => {
    // El "-N" de la mesa sale de miParty: se adelanta sin esperar a la party
    if ('exhaust' in patch) setMiParty(m => m && ({ ...m, personaje_exahust_lvl: patch.exhaust }))
    const p = apiFetch(`/personaje/${personajeId}/combate`, { method: 'PATCH', body: JSON.stringify(toBody(patch)) })
      .then(avisarParty).catch(() => {})
    pendingPersist.current = p
    return p
  }
  const persistPoke = (patch) => {
    if ('exhaust' in patch) {
      setMiParty(m => m && ({ ...m, pokemons: (m.pokemons || []).map(pk => String(pk.id_personaje_pokemon) === String(pokemonInvocado)
        ? { ...pk, personaje_pokemon_exahust_lvl: patch.exhaust } : pk) }))
    }
    const p = apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}/combate`, { method: 'PATCH', body: JSON.stringify(toBody(patch)) })
      .then(avisarParty).catch(() => {})
    pendingPersist.current = p
    return p
  }

  // Con mapa, el servidor no deja regresar (ni relevar) a un Pokémon que está lejos de su entrenador
  const [avisoPokebola, setAvisoPokebola] = useState(null)
  useEffect(() => {
    if (!avisoPokebola) return
    const t = setTimeout(() => setAvisoPokebola(null), 4500)
    return () => clearTimeout(t)
  }, [avisoPokebola])
  const returnPokemon = async () => {
    if (pokemonInvocado != null) {
      const r = await persistEnJuego(pokemonInvocado, false)
      if (r?.error) { setAvisoPokebola(r.error); return }
    }
    setPokemonInvocado(null); setInvocadoSprite(null); setInvocadoTalla(null)
    setOpenControl(null); setPokeData(null)
    notifyParty()
  }

  const sideBtn = `${ICONO_REDONDO} w-10 h-10`

  // En modo lucha, los no seleccionados no ven sus iconos inferiores
  const hideBottomIcons = fight.active && !fight.players.some(p => String(p.id_personaje) === String(personajeId))

  // Lo que comparten las piezas de la sala del jugador (trainerPartida/jugadorContext.js)
  // Atacar directo a algo del DM: abre el panel de quien ataca (el Pokémon
  // invocado, o el entrenador si no hay) con ese objetivo ya puesto
  // `con`: 'pokemon' o 'trainer' (sin él, el Pokémon si hay uno fuera).
  // `oportunidad`: texto si es un ataque de oportunidad: vale fuera del turno, solo cuerpo a cuerpo.
  const atacarA = (o, con = null, { oportunidad = null } = {}) => {
    setObjetivoDirecto({ ...o, oportunidad })
    ;((con ? con === 'pokemon' : !!pokemonInvocado) ? openPokemonControl : openTrainerControl)()
  }
  const bloqueoAtaque = objetivoDirecto?.oportunidad ? null : bloqueoMapa
  // El ataque de oportunidad va con la reacción, que se gasta al aceptarlo
  const casillasGastadas = objetivoDirecto?.oportunidad ? '' : casillasMapa
  const quitarEstado = (destino, clave) => guardarEstados(destino, clavesEstados(destino === 'trainer' ? charEstados : pokeEstados).filter(c => c !== clave))
  const jugador = { atacarA, objetivoDirecto, bloqueoAtaque, casillasGastadas, setCasillasMapa, quitarEstado, setBloqueoAtaque, setMapaALaVista, id, user, personajeId, pokemonInvocado, partidaApiRef, nombrePj, charEstados, charEstadosMeta, pokeEstados, pokeEstadosMeta, pokeData, invocadoSprite, clima, isEditable, isInspirado, turnoDelPokemon, openTrainerControl, openPokemonControl, returnPokemon, refreshRenames, setShowBelt, setShowChar, setShowEquip, setShowMochila, setShowPC, setShowPokedex, setShowInspiradoInfo, setEstadosPopup, setAvisoEditar, setPokedexListo }

  return (
    <JugadorContext.Provider value={jugador}>
    <PartidaRoom inspiracion={isInspirado ? gastarInspiracion : null} partyOculta={partyOculta} onPokedex={() => { setPokedexListo(false); setShowPokedex(true) }} onEfectos={setEfectosMesa} onEscena={setEscena} personajeId={personajeId} apiRef={partidaApiRef} pokemonInvocado={pokemonInvocado} onFight={setFight} onPartyVersion={setPartyVersion} nombreJugador={nombrePj || null} onIniciativa={setIniciativa} onPartyLocal={setTickParty} onClima={setClima}
      bloqueoEntrenador={incapacitado(charEstados, charEstadosMeta)}>
      {/* Mejora obligatoria por subida de nivel (una a la vez, no se puede cerrar) */}
      {pending.length > 0 && personajeId && (
        <PendingImprovementModal key={pending[0].id} personajeId={personajeId} pending={pending[0]}
          onConfirmed={() => trasMejora(pending[0].id_personaje_pokemon)} />
      )}
      {/* Experiencia que le asignó el DM: a qué Pokémon va. Espera a que no
          haya mejoras de nivel abiertas, para no pisarse con ellas. */}
      {pending.length === 0 && personajeId && (
        <RepartoXpEntrenador partidaId={id} personajeId={personajeId} pokemonInvocado={pokemonInvocado}
          revisar={partyVersion} onHecho={trasEventoPokemon} />
      )}
      {evoAuto && (
        <EvolucionModal personajeId={personajeId} pokemon={evoAuto}
          onClose={() => setEvoAuto(null)}
          onEvolved={(r) => alEvolucionar(r, evoAuto)} />
      )}

      <VentanasAtaque ataque={ataque} />

      <VentanasNivel apodoConfirmar={apodoConfirmar} apodoEdit={apodoEdit} levelUps={levelUps} refreshLevelUps={refreshLevelUps} renameBusy={renameBusy} renameError={renameError} renames={renames} setApodoConfirmar={setApodoConfirmar} setApodoEdit={setApodoEdit} setPartyVersion={setPartyVersion} setRenameBusy={setRenameBusy} setRenameError={setRenameError} />
      <div className="absolute inset-0">
        {/* El ojito: con el mapa a la vista esconde o muestra los iconos propios, que a veces tapan tokens */}
        {mapaALaVista && !hideBottomIcons && (
          <button type="button" onClick={() => { setSinIconosPropios(!algoOculto); setSinTop(!algoOculto) }} aria-pressed={algoOculto}
            title={i18next.t(algoOculto ? 'sala:CampoPropio.mostrarMisIconos' : 'sala:CampoPropio.ocultarMisIconos')}
            aria-label={i18next.t(algoOculto ? 'sala:CampoPropio.mostrarMisIconos' : 'sala:CampoPropio.ocultarMisIconos')}
            className="fixed bottom-4 right-4 z-[49] w-11 h-11 grid place-items-center rounded-full bg-superficie/95 border border-separador text-texto shadow-lg hover:bg-relleno-2 active:scale-95 transition">
            {algoOculto ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
        <CampoPropio abrirDescanso={abrirDescanso} alternarPartyCampo={alternarPartyCampo} avatarPx={avatarPx} efectosMesa={efectosMesa} escena={escena} exhaustInvocado={exhaustInvocado} exhaustTrainer={exhaustTrainer} sinTop={mapaALaVista && sinTop} hideBottomIcons={hideBottomIcons || (mapaALaVista && sinIconosPropios)} iniciativa={iniciativa} invocadoParty={invocadoParty} invocadoTalla={invocadoTalla} ladoBase={ladoBase} miParty={miParty} miTurno={miTurno} partyOculta={partyOculta} sideBtn={sideBtn} terminarTurno={terminarTurno} terrenoPokemon={terrenoPokemon} terrenoTrainer={terrenoTrainer} turnoBusy={turnoBusy} vidaInvocado={vidaInvocado} />
      </div>

      {avisoPokebola && (
        <div role="alert" className="fixed left-1/2 top-16 z-[9000] -translate-x-1/2 max-w-[92vw] rounded-xl bg-[#FF453A] px-4 py-2.5 text-center text-[13px] font-semibold text-white shadow-lg">
          {avisoPokebola}
        </div>
      )}
      <VentanasPersonaje alAvisar={setAvisoPokebola} alEvolucionar={alEvolucionar} avisoEditar={avisoEditar} avisoTurno={avisoTurno} cargandoPanel={cargandoPanel} enCentro={enCentro} estadosPopup={estadosPopup} guardarEstados={guardarEstados} quitarGracia={quitarGracia} combate={enCombate(iniciativa)} partyVersion={partyVersion} persistEnJuego={persistEnJuego} pokedexListo={pokedexListo} setInvocadoSprite={setInvocadoSprite} setInvocadoTalla={setInvocadoTalla} setPokemonInvocado={setPokemonInvocado} setShowDescanso={setShowDescanso} setShowEdit={setShowEdit} setSummonFx={setSummonFx} showBelt={showBelt} showChar={showChar} showDescanso={showDescanso} showEdit={showEdit} showEquip={showEquip} showInspiradoInfo={showInspiradoInfo} gastarInspiracion={gastarInspiracion} showMochila={showMochila} showPC={showPC} showPokedex={showPokedex} summonFx={summonFx} tiposInvocado={tiposInvocado} trasDescanso={trasDescanso} trasEventoPokemon={trasEventoPokemon} />

      <PanelesControl ataque={ataque} charData={charData} charNombre={charNombre} charProfs={charProfs} charSkills={charSkills} especialidades={especialidades} heldOpen={heldOpen} persistChar={persistChar} persistPoke={persistPoke} recursos={recursos} recursosFeat={recursosFeat} recursosRasgos={recursosRasgos} recursosTitulo={recursosTitulo} returnPokemon={returnPokemon} setHeldOpen={setHeldOpen} abrirLapizBond={abrirLapizBond} abrirLapizDados={abrirLapizDados} alAprenderTm={alAprenderTm} alCurar={alCurar} closeControl={closeControl} dadoBatalla={dadoBatalla} gastarBond={gastarBond} gastarRecurso={gastarRecurso} guardarRecurso={guardarRecurso} hdPoke={hdPoke} hdTrainer={hdTrainer} openControl={openControl} recursoEdit={recursoEdit} recursoVal={recursoVal} setDadoBatalla={setDadoBatalla} setRecursoEdit={setRecursoEdit} setRecursoVal={setRecursoVal} usarDadoBatalla={usarDadoBatalla} />
    </PartidaRoom>
    </JugadorContext.Provider>
  )
}
