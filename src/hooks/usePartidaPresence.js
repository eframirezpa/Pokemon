import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { apiFetch } from '../api'
import { formatAttackText } from '../lib/textoAtaque'
import { useEnviosPartida } from './useEnviosPartida'
import { sinMoves, conMovesDe } from '../lib/campoDifusion'
import { construirEntradaPokemon } from '../lib/entradaPokemon'

const DEFAULT_MASTER_MESSAGE = '¡Bienvenido a la partida entrenador!'

const TOPE_LOG = 300   // líneas del registro que se guardan en pantalla (lo mismo que trae la BD al entrar)
// Envíos que llevan el estado completo: si no salieron, se repiten una vez
const REPETIBLES = new Set(['ataque_jugador', 'salvacion_pedida', 'salvacion_resultado', 'party_update', 'iniciativa', 'pokemon_update', 'npc_update', 'invocado_update', 'fight_update', 'counters_update'])
const REPETIBLES_MAPA = new Set(['recargar', 'token', 'quita', 'capa'])

export function usePartidaPresence(partidaId, userInfo) {
  const [presentes, setPresentes]         = useState([])
  const [log,       setLog]               = useState([])
  const [ultimaTirada, setUltimaTirada]   = useState(null) // { nombre, texto, total, ... at }
  const [masterMessage, setMasterMessage] = useState(DEFAULT_MASTER_MESSAGE)
  const [activePokemons, setActivePokemons] = useState([])
  // NPC invocados por el máster. Viven en la difusión igual que los Pokémon del
  // campo: lo único que se guarda de ellos es la vida, en su propia tabla.
  const [activeNpcs, setActiveNpcs] = useState([])
  const [lastAttack,    setLastAttack]    = useState(null)
  const [partyUpdatedAt, setPartyUpdatedAt] = useState(0)
  // Lo mismo para los cambios propios: el broadcast no vuelve a quien lo manda
  const [partyLocalAt, setPartyLocalAt] = useState(0)
  const [invocados, setInvocados] = useState({}) // personaje_id → id_personaje_pokemon invocado
  const [background, setBackground] = useState(null) // fondo del evento (url)
  const [eventActive, setEventActive] = useState(false) // evento desbloqueado
  const [eventFlashAt, setEventFlashAt] = useState(0)    // disparo del avatar central (5s)
  const [counters, setCounters] = useState({ up: 0, down: 0 }) // contadores del evento fire
  const [fight, setFight] = useState({ active: false, players: [], at: 0 }) // modo lucha
  const [prize, setPrize] = useState({ personaje_id: null, at: 0 }) // premio entregado a un personaje
  const [captura, setCaptura] = useState({ trainer: null, pokemon: null, at: 0 }) // aviso de Pokémon atrapado
  const [eventIntroAt, setEventIntroAt] = useState(0) // secuencia de textos al iniciar el evento
  const [hitAt, setHitAt] = useState(0) // aviso de "Rave reclamó 1 HP"
  const [healAt, setHealAt] = useState(0) // aviso de "Rave otorgó 1 HP"
  // Pin de la party en el mapa. A diferencia del resto de esto, está guardado en
  // la partida: el broadcast solo adelanta el cambio a quien ya está dentro, y
  // quien entra después lo recibe igual al consultar la partida.
  const [mapaPin, setMapaPin] = useState(null)
  // Clima de combate: guardado en la partida igual que el pin; el broadcast
  // solo adelanta el cambio a quien ya está dentro.
  const [clima, setClima] = useState(null)
  // Quién provocó el clima ({ causante: { nombre, nivel, tipos } }): de eso
  // depende el daño por turno de la arena y el granizo
  const [climaMeta, setClimaMeta] = useState(null)
  // Efectos con duración: están en la BD; esto solo avisa de que cambiaron
  const [efectosAt, setEfectosAt] = useState(0)
  // Animaciones cortas de la mesa (debilitado, subida de nivel, golpe...)
  const [fxMesa, setFxMesa] = useState(null)
  // Captura automática (check del máster): guardada en la partida como el
  // clima; el broadcast solo adelanta el cambio a quien ya está dentro.
  const [capturaAuto, setCapturaAuto] = useState(false)
  // Animación de una captura automática en curso, la misma para toda la mesa
  const [capturaFx, setCapturaFx] = useState(null)
  // Orden de turno. Como el pin, está guardado en la partida: el broadcast solo
  // adelanta el cambio, y quien entre o recargue lo recibe al consultarla.
  const [iniciativa, setIniciativa] = useState(null)
  // Intercambio de iniciativa (Alert / Alert Pokemon): propuesta pendiente que
  // me llega, y la respuesta a la que yo mandé. Es puro broadcast efímero, no
  // se guarda en la partida -si alguien recarga a mitad, la propuesta se
  // pierde y hay que repetirla, que es lo de menos para algo de un segundo-.
  const [swapPropuesta, setSwapPropuesta] = useState(null) // { deClave, deNombre, deTotal, aClave, aTotal } o null
  const [swapRespuesta, setSwapRespuesta] = useState(null) // { deClave, aClave, aceptado, at }
  // Tirada de salvación que pide el DM al jugador dueño del objetivo (etapa 5C)
  // (en cola: un área puede pedirle dos a la vez al mismo jugador, la suya y la de su Pokémon)
  const [colaSalvacion, setColaSalvacion] = useState([])             // jugador: [{ id, personaje_id, atributo, dc, bono, ... }]
  const salvacionPedida = colaSalvacion[0] || null
  // null: ya respondió la primera, pasa la siguiente
  const setSalvacionPedida = useCallback((v) => setColaSalvacion(c => (v == null ? c.slice(1) : c.some(x => x.id === v.id) ? c : [...c, v])), [])
  const [salvacionResultado, setSalvacionResultado] = useState(null) // DM: { id, d20, bono, total, at }
  // DM: todas las que han llegado, por id (la salvación en lote espera varias a la vez)
  const [salvacionesRecibidas, setSalvacionesRecibidas] = useState({})
  // Ataques de los jugadores a lo del DM (etapa 7): el DM los resuelve en cola
  const [ataquesJugador, setAtaquesJugador] = useState([])
  // Al jugador: si acertó o no (aviso breve)
  const [resultadoAtaque, setResultadoAtaque] = useState(null)

  // Conexión con el canal: 'conectando' | 'ok' | 'caida'. Y `resync`, un
  // contador que sube cada vez que hay que releer de la BD lo que se pudo
  // perder: el broadcast no se reenvía, así que quien estuvo desconectado
  // (celular dormido, red caída) se quedó sin esos eventos.
  const [conexion, setConexion] = useState('conectando')
  const [resync, setResync] = useState(0)
  const caidaRef = useRef(false)
  const ocultoDesdeRef = useRef(0)

  const channelRef  = useRef(null)
  const userInfoRef = useRef(userInfo)
  const messageRef  = useRef(DEFAULT_MASTER_MESSAGE)
  const pokemonRef  = useRef([])
  const npcRef      = useRef([])
  const iniciativaRef = useRef(null)
  // ¿Ya se cargó el campo / la iniciativa? El máster que vuelve a entrar
  // recibe el evento de presencia ANTES de que termine de leerlos de la BD: si
  // reenviara sus refs en ese momento, mandaría listas vacías y le borraría el
  // campo a los entrenadores hasta que refrescaran. Solo se reenvía lo cargado.
  const pokemonListoRef = useRef(false)
  const npcListoRef = useRef(false)
  const iniciativaListaRef = useRef(false)
  const backgroundRef = useRef(null)
  const eventActiveRef = useRef(false)
  const countersRef = useRef({ up: 0, down: 0 })
  const fightRef = useRef({ active: false, players: [] })
  const subscribedRef = useRef(false)
  // Mapa de combate: quien lo use se apunta aquí para recibir sus eventos. Van
  // por oyentes y no por estado porque dos movimientos seguidos tienen que
  // llegar los dos, y un estado se quedaría solo con el último.
  const mapaOyentesRef = useRef(new Set())
  const onMapa = useCallback((fn) => {
    mapaOyentesRef.current.add(fn)
    return () => { mapaOyentesRef.current.delete(fn) }
  }, [])
  const sendMapa = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'mapa', payload })
  }, [])

  // En un efecto de layout, no durante el render: queda al día antes de que
  // corra cualquier otro efecto o llegue un evento del canal
  useLayoutEffect(() => { userInfoRef.current = userInfo })

  // Datos que se publican en la presencia (incluye el personaje activo)
  const buildTrack = () => {
    const u = userInfoRef.current || {}
    return {
      user_id:          u.user_id,
      user_name:        u.user_name,
      role:             u.role,
      avatar_face_url:  u.role === 'master' ? '/avatars/chuckface.png' : (u.avatar_face_url || null),
      personaje_id:     u.personaje_id ?? null,
      pokemon_invocado: u.pokemon_invocado ?? null,
    }
  }

  // Agrega una entrada a la actividad de la partida
  const pushLog = useCallback((text, role = 'master', tipo = null) => {
    // (con tope: en una sesión larga el registro crecía sin fin y se repintaba entero con cada línea)
    setLog(prev => [...prev.slice(-(TOPE_LOG - 1)), { text, role, tipo, time: new Date().toISOString() }])
  }, [])

  // Deja el registro tal como llegó de la BD al conectarse. Sin ref que
  // reenviar a quien se una después -a diferencia del campo o la
  // iniciativa-: cada cliente lo trae de la misma fuente al entrar, así que
  // avisar a los demás sería puro ruido repetido.
  const setLogLocal = useCallback((entries) => {
    setLog(Array.isArray(entries) ? entries : [])
  }, [])

  // Guarda una línea en la BD para que sobreviva a un refresco o una
  // reconexión. La escribe solo quien origina la acción (sendActivity o
  // sendAttack, llamadas una vez por quien la dispara), nunca quien la recibe
  // por broadcast -si no, cada persona conectada duplicaría la fila-.
  // tipo (captura, evolucion, nivel, item, ataque, tirada...) es lo que usa el
  // resumen de la sesión anterior para no tener que adivinar leyendo el texto.
  const persistLog = useCallback((texto, texto_master, role, tipo = null) => {
    if (!partidaId) return
    apiFetch(`/partida/${partidaId}/log`, {
      method: 'POST', body: JSON.stringify({ texto, texto_master, role, tipo }),
    }).catch(() => { /* si falla, la mesa lo sigue viendo por broadcast; solo se pierde del historial */ })
  }, [partidaId])

  // Registra el ataque en la actividad y dispara el efecto visual
  const applyAttack = useCallback((payload) => {
    if (!payload?.moveName) return
    // Si el Pokémon está oculto, los jugadores (no master) no ven su nombre
    const isMaster = userInfoRef.current?.role === 'master'
    const displayName = (payload.hidden && !isMaster) ? 'el pokemon' : payload.pokemonName
    // soloFx: el ataque del entrenador ya se anunció por su cuenta; aquí solo
    // viaja la animación, sin repetir la línea en la actividad
    if (!payload.soloFx) pushLog(formatAttackText(payload, displayName), 'master', 'ataque')
    setLastAttack({ ...payload, id: Date.now() })
  }, [pushLog])

  useEffect(() => {
    if (!partidaId || !userInfo?.user_id) return

    const relojes = []
    const movesPedidos = new Set()
    let firmaPresentes = null
    const channel = supabase.channel(`partida:${partidaId}`, {
      // ack: el servidor confirma cada envío, y así se sabe cuándo uno no salió
      config: { presence: { key: String(userInfo.user_id) }, broadcast: { ack: true } },
    })
    // Lo que lleva el estado completo (repetirlo no hace daño) se reintenta una vez si no salió:
    // antes un envío perdido dejaba a los demás con la vida o el turno viejos hasta recargar
    const crudo = channel.send.bind(channel)
    channel.send = (m, ...resto) => {
      const p = Promise.resolve(crudo(m, ...resto)).catch(() => 'error')
      const repetible = m?.type === 'broadcast' && (REPETIBLES.has(m.event) || (m.event === 'mapa' && REPETIBLES_MAPA.has(m.payload?.t)))
      if (!repetible) return p
      return p.then(r => (r === 'ok' ? r : new Promise(res => setTimeout(() => res(Promise.resolve(crudo(m, ...resto)).catch(() => 'error')), 600))))
    }
    channelRef.current = channel

    const addLog = (text, role) =>
      setLog(prev => [...prev.slice(-(TOPE_LOG - 1)), { text, role, time: new Date().toISOString() }])
    // Avisos de «cambió la party»: cada pantalla vuelve a pedirla. Se juntan los que llegan seguidos y cada
    // pantalla espera un poco distinto, para que no caigan todas a la vez sobre el servidor.
    let relojParty = null
    const avisarParty = () => {
      clearTimeout(relojParty)
      relojParty = setTimeout(() => setPartyUpdatedAt(Date.now()), 250 + Math.random() * 450)
    }
    relojes.push(() => clearTimeout(relojParty))
    // Al entrar alguien, cada uno le repite lo suyo: se juntan las entradas seguidas (varios celulares que
    // vuelven a la vez) en un solo reenvío
    let relojEntrada = null
    const reenviarAlEntrar = () => {
      clearTimeout(relojEntrada)
      relojEntrada = setTimeout(() => {
        if (userInfoRef.current?.role === 'master') {
          channel.send({ type: 'broadcast', event: 'master_message', payload: { text: messageRef.current } })
          if (pokemonListoRef.current) channel.send({ type: 'broadcast', event: 'pokemon_update', payload: { pokemons: sinMoves(pokemonRef.current) } })
          if (npcListoRef.current) channel.send({ type: 'broadcast', event: 'npc_update', payload: { npcs: npcRef.current } })
          if (iniciativaListaRef.current) channel.send({ type: 'broadcast', event: 'iniciativa', payload: { iniciativa: iniciativaRef.current } })
          channel.send({ type: 'broadcast', event: 'background_update', payload: { background: backgroundRef.current } })
          channel.send({ type: 'broadcast', event: 'event_state', payload: { active: eventActiveRef.current } })
          channel.send({ type: 'broadcast', event: 'counters_update', payload: countersRef.current })
          channel.send({ type: 'broadcast', event: 'fight_update', payload: fightRef.current })
        }
        // Re-emito mi Pokémon invocado para los que recién entran
        const u = userInfoRef.current
        if (u?.personaje_id != null) {
          channel.send({ type: 'broadcast', event: 'invocado_update', payload: { personaje_id: u.personaje_id, pokemon_invocado: u.pokemon_invocado ?? null } })
        }
      }, 300 + Math.random() * 500)
    }
    relojes.push(() => clearTimeout(relojEntrada))

    channel
      .on('presence', { event: 'sync' }, () => {
        // (si no cambió quién está ni con qué, se deja la lista de antes: no hay nada que repintar)
        const lista = Object.values(channel.presenceState()).flat()
        const firma = lista.map(p => `${p.user_id}:${p.user_name ?? ''}:${p.role ?? ''}:${p.personaje_id ?? ''}:${p.pokemon_invocado ?? ''}:${p.avatar_face_url ?? ''}`).sort().join('|')
        if (firma === firmaPresentes) return
        firmaPresentes = firma
        setPresentes(lista)
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        newPresences.forEach(p => addLog(`${p.user_name} se unió a la partida`, p.role))
        // Cada uno reenvía su estado para los que recién entran (junto, si entran varios seguidos)
        reenviarAlEntrar()
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        leftPresences.forEach(p => addLog(`${p.user_name} salió de la partida`, p.role))
      })
      .on('broadcast', { event: 'master_message' }, ({ payload }) => {
        if (payload?.text) {
          messageRef.current = payload.text
          setMasterMessage(payload.text)
        }
      })
      .on('broadcast', { event: 'pokemon_update' }, ({ payload }) => {
        // Llegan sin movimientos (solo le sirven al DM y pesaban casi todo el mensaje): se conservan los que ya se tenían
        const list = conMovesDe(Array.isArray(payload?.pokemons) ? payload.pokemons : [], pokemonRef.current)
        pokemonRef.current = list
        pokemonListoRef.current = true
        setActivePokemons(list)
        // Otra pantalla del DM (la TV, el portátil recargado): los que le falten los lee de la base
        if (userInfoRef.current?.role === 'master') {
          for (const pk of list) {
            if (pk.moves || pk.master_pokemon_id == null || movesPedidos.has(pk.uid)) continue
            movesPedidos.add(pk.uid)
            apiFetch(`/master/pokemon/${pk.master_pokemon_id}`).then(r => r.json()).then(d => {
              const moves = construirEntradaPokemon(d, { uid: pk.uid, master_pokemon_id: pk.master_pokemon_id }).moves
              if (!moves) return
              const poner = (l) => l.map(x => (x.uid === pk.uid && !x.moves ? { ...x, moves } : x))
              pokemonRef.current = poner(pokemonRef.current)
              setActivePokemons(poner)
            }).catch(() => movesPedidos.delete(pk.uid))
          }
        }
      })
      .on('broadcast', { event: 'npc_update' }, ({ payload }) => {
        const list = Array.isArray(payload?.npcs) ? payload.npcs : []
        npcRef.current = list
        npcListoRef.current = true
        setActiveNpcs(list)
      })
      .on('broadcast', { event: 'attack' }, ({ payload }) => {
        applyAttack(payload)
      })
      .on('broadcast', { event: 'activity' }, ({ payload }) => {
        if (payload?.text) pushLog(payload.text, payload.role, payload.tipo ?? null)
      })
      .on('broadcast', { event: 'tirada' }, ({ payload }) => {
        if (!payload?.texto) return
        setUltimaTirada({ ...payload, at: Date.now() })
        pushLog(payload.texto, 'master', 'tirada')
      })
      .on('broadcast', { event: 'party_update' }, () => {
        avisarParty()
      })
      .on('broadcast', { event: 'invocado_update' }, ({ payload }) => {
        if (payload?.personaje_id != null) {
          const k = String(payload.personaje_id), v = payload.pokemon_invocado ?? null
          // (sin cambio no se toca: cada entrada a la sala repite el de todos)
          setInvocados(prev => (k in prev && prev[k] === v ? prev : { ...prev, [k]: v }))
        }
      })
      .on('broadcast', { event: 'background_update' }, ({ payload }) => {
        backgroundRef.current = payload?.background ?? null
        setBackground(payload?.background ?? null)
      })
      .on('broadcast', { event: 'event_state' }, ({ payload }) => {
        eventActiveRef.current = !!payload?.active
        setEventActive(!!payload?.active)
      })
      .on('broadcast', { event: 'event_flash' }, () => {
        setEventFlashAt(Date.now())
      })
      .on('broadcast', { event: 'counters_update' }, ({ payload }) => {
        const c = { up: Number(payload?.up) || 0, down: Number(payload?.down) || 0 }
        countersRef.current = c
        setCounters(c)
      })
      .on('broadcast', { event: 'fight_update' }, ({ payload }) => {
        const f = { active: !!payload?.active, players: Array.isArray(payload?.players) ? payload.players : [] }
        fightRef.current = f
        setFight({ ...f, at: Date.now() })
      })
      .on('broadcast', { event: 'prize' }, ({ payload }) => {
        if (payload?.personaje_id != null) setPrize({ personaje_id: payload.personaje_id, at: Date.now() })
      })
      .on('broadcast', { event: 'captura' }, ({ payload }) => {
        if (payload?.trainer) setCaptura({ trainer: payload.trainer, pokemon: payload.pokemon, texto: payload.texto ?? null, at: Date.now() })
      })
      .on('broadcast', { event: 'event_intro' }, () => {
        setEventIntroAt(Date.now())
      })
      .on('broadcast', { event: 'hit_flash' }, () => {
        setHitAt(Date.now())
      })
      .on('broadcast', { event: 'heal_flash' }, () => {
        setHealAt(Date.now())
      })
      .on('broadcast', { event: 'mapa_pin' }, ({ payload }) => {
        setMapaPin(payload?.pin ?? null)
      })
      .on('broadcast', { event: 'clima' }, ({ payload }) => {
        setClima(payload?.clima ?? null)
        setClimaMeta(payload?.meta ?? null)
      })
      .on('broadcast', { event: 'efectos' }, () => {
        setEfectosAt(Date.now())
      })
      .on('broadcast', { event: 'fx_mesa' }, ({ payload }) => {
        if (payload?.tipo) setFxMesa({ ...payload, at: Date.now() })
      })
      .on('broadcast', { event: 'captura_auto' }, ({ payload }) => {
        setCapturaAuto(!!payload?.activa)
      })
      .on('broadcast', { event: 'captura_fx' }, ({ payload }) => {
        if (payload?.uid) setCapturaFx({ ...payload, at: Date.now() })
      })
      .on('broadcast', { event: 'iniciativa' }, ({ payload }) => {
        iniciativaRef.current = payload?.iniciativa ?? null
        iniciativaListaRef.current = true
        setIniciativa(payload?.iniciativa ?? null)
      })
      .on('broadcast', { event: 'iniciativa_swap_propuesta' }, ({ payload }) => {
        const miClave = `u${userInfoRef.current?.user_id}`
        if (payload?.aClave === miClave) setSwapPropuesta(payload)
      })
      .on('broadcast', { event: 'salvacion_pedida' }, ({ payload }) => {
        // Solo al jugador del personaje objetivo (el suyo o el de su invocado)
        if (payload?.personaje_id != null && String(payload.personaje_id) === String(userInfoRef.current?.personaje_id)) {
          setSalvacionPedida(payload)
        }
      })
      .on('broadcast', { event: 'salvacion_resultado' }, ({ payload }) => {
        if (userInfoRef.current?.role !== 'master') return
        setSalvacionResultado({ ...payload, at: Date.now() })
        if (payload?.id) setSalvacionesRecibidas(m => {
          if (m[payload.id]) return m
          const ids = Object.keys(m)
          const base = ids.length >= 40 ? Object.fromEntries(ids.slice(-20).map(k => [k, m[k]])) : m
          return { ...base, [payload.id]: payload }
        })
      })
      .on('broadcast', { event: 'ataque_jugador' }, ({ payload }) => {
        // (por id: un envío que se repite por si no llegó no entra dos veces)
        if (userInfoRef.current?.role === 'master' && payload?.id) setAtaquesJugador(c => (c.some(a => a.id === payload.id) ? c : [...c, payload]))
      })
      .on('broadcast', { event: 'ataque_resultado' }, ({ payload }) => {
        if (payload?.user_id != null && String(payload.user_id) === String(userInfoRef.current?.user_id)) {
          setResultadoAtaque({ ...payload, at: Date.now() })
        }
      })
      .on('broadcast', { event: 'iniciativa_swap_respuesta' }, ({ payload }) => {
        const miClave = `u${userInfoRef.current?.user_id}`
        if (payload?.paraClave === miClave) setSwapRespuesta({ ...payload, at: Date.now() })
      })
      .on('broadcast', { event: 'mapa' }, ({ payload }) => {
        mapaOyentesRef.current.forEach(fn => { try { fn(payload) } catch { /* un oyente roto no tumba el canal */ } })
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          subscribedRef.current = true
          setConexion('ok')
          // Volvió tras una caída: se relee todo lo guardado
          if (caidaRef.current) { caidaRef.current = false; setResync(n => n + 1); setPartyUpdatedAt(Date.now()) }
          // Quien solo mira (la pantalla del espectador) no figura entre los presentes
          if (!userInfoRef.current?.pasivo) await channel.track(buildTrack())
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          subscribedRef.current = false
          caidaRef.current = true
          setConexion('caida')
        }
      })

    // El navegador avisa antes que el canal: sin red no hay nada que esperar
    const alCaer = () => { caidaRef.current = true; setConexion('caida') }
    // Al volver la red o la pestaña (el celular estuvo bloqueado) se relee
    // aunque el canal diga que sigue bien: pudo perder eventos sin enterarse.
    const releer = () => { setResync(n => n + 1); setPartyUpdatedAt(Date.now()) }
    const alVolver = () => { if (subscribedRef.current) { caidaRef.current = false; setConexion('ok') } releer() }
    const alCambiarVista = () => {
      if (document.hidden) { ocultoDesdeRef.current = Date.now(); return }
      const fuera = ocultoDesdeRef.current ? Date.now() - ocultoDesdeRef.current : 0
      ocultoDesdeRef.current = 0
      if (fuera > 15000) releer()
    }
    window.addEventListener('offline', alCaer)
    window.addEventListener('online', alVolver)
    document.addEventListener('visibilitychange', alCambiarVista)

    return () => {
      window.removeEventListener('offline', alCaer)
      window.removeEventListener('online', alVolver)
      document.removeEventListener('visibilitychange', alCambiarVista)
      relojes.forEach(f => f()); subscribedRef.current = false; supabase.removeChannel(channel); channelRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  }, [partidaId])

  // Re-publica la presencia cuando cambia el personaje activo (se resuelve después de entrar)
  useEffect(() => {
    if (subscribedRef.current && channelRef.current && !userInfoRef.current?.pasivo) {
      channelRef.current.track(buildTrack()).catch(() => {})
    }
  }, [userInfo?.personaje_id, userInfo?.pokemon_invocado])

  // Lo que cada uno envía por el canal de la partida (mensajes, campo, combate, captura, iniciativa…).
  const {
    changeCounter, clearFight, consumirAtaqueJugador, removePokemonLocal, sendActivity,
    sendAtaqueJugador, sendAtaqueResultado, sendAttack, sendBackground, sendCaptura,
    sendCapturaAuto, sendCapturaFx, sendClima, sendEfectos, sendEventFlash, sendEventIntro,
    sendEventState, sendFight, sendFxMesa, sendHealFlash, sendHitFlash, sendIniciativa,
    sendInvocado, sendMapaPin, sendMasterMessage, sendNpcs, sendPartyUpdate, sendPartyUpdateTotal,
    sendPokemons, sendPrize, sendSalvacionPedida, sendSalvacionResultado, sendSwapPropuesta,
    sendSwapRespuesta, sendTirada, setIniciativaLocal, setNpcsLocal, setPokemonsLocal,
  } = useEnviosPartida({
    applyAttack, backgroundRef, channelRef, countersRef, eventActiveRef, fightRef,
    iniciativaListaRef, iniciativaRef, messageRef, npcListoRef, npcRef, persistLog,
    pokemonListoRef, pokemonRef, pushLog, setActiveNpcs, setActivePokemons, setAtaquesJugador,
    setBackground, setCaptura, setCapturaAuto, setCapturaFx, setClima, setClimaMeta, setCounters,
    setEfectosAt, setEventActive, setEventFlashAt, setEventIntroAt, setFight, setFxMesa, setHealAt,
    setHitAt, setIniciativa, setInvocados, setMapaPin, setMasterMessage, setPartyLocalAt,
    setPartyUpdatedAt, setUltimaTirada,
  })

  return { conexion, resync, climaMeta, setClimaMeta, efectosAt, sendEfectos, fxMesa, sendFxMesa, presentes, log, setLogLocal, ultimaTirada, sendTirada, masterMessage, sendMasterMessage, activePokemons, sendPokemons, setPokemonsLocal, activeNpcs, sendNpcs, setNpcsLocal, lastAttack, sendAttack, sendActivity, partyUpdatedAt, partyLocalAt, sendPartyUpdate, sendPartyUpdateTotal, invocados, sendInvocado, background, sendBackground, eventActive, eventFlashAt, sendEventState, sendEventFlash, counters, changeCounter, fight, sendFight, clearFight, prize, sendPrize, captura, sendCaptura, eventIntroAt, sendEventIntro, hitAt, sendHitFlash, healAt, sendHealFlash, mapaPin, setMapaPin, sendMapaPin, clima, setClima, sendClima, capturaAuto, setCapturaAuto, sendCapturaAuto, capturaFx, setCapturaFx, sendCapturaFx, removePokemonLocal, iniciativa, setIniciativa, sendIniciativa, setIniciativaLocal, swapPropuesta, setSwapPropuesta, sendSwapPropuesta, swapRespuesta, sendSwapRespuesta, salvacionPedida, setSalvacionPedida, sendSalvacionPedida, salvacionResultado, salvacionesRecibidas, sendSalvacionResultado, ataquesJugador, sendAtaqueJugador, sendAtaqueResultado, consumirAtaqueJugador, resultadoAtaque, setResultadoAtaque, onMapa, sendMapa }
}
