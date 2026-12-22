// Lo que cada uno envía por el canal de la partida (mensajes, campo, combate, captura, iniciativa…).
// Salió de usePartidaPresence.js (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useCallback } from 'react'
import { formatAttackText } from '../lib/textoAtaque'
import { sinMoves } from '../lib/campoDifusion'

export function useEnviosPartida({
  applyAttack, backgroundRef, channelRef, countersRef, eventActiveRef, fightRef,
  iniciativaListaRef, iniciativaRef, messageRef, npcListoRef, npcRef, persistLog,
  pokemonListoRef, pokemonRef, pushLog, setActiveNpcs, setActivePokemons, setAtaquesJugador,
  setBackground, setCaptura, setCapturaAuto, setCapturaFx, setClima, setClimaMeta, setCounters,
  setEfectosAt, setEventActive, setEventFlashAt, setEventIntroAt, setFight, setFxMesa, setHealAt,
  setHitAt, setIniciativa, setInvocados, setMapaPin, setMasterMessage, setPartyLocalAt,
  setPartyUpdatedAt, setUltimaTirada,
}) {
  const sendMasterMessage = useCallback((text) => {
    const t = (text ?? '').trim()
    if (!t) return
    messageRef.current = t
    setMasterMessage(t)
    channelRef.current?.send({ type: 'broadcast', event: 'master_message', payload: { text: t } })
  }, [channelRef, messageRef, setMasterMessage])

  const sendPokemons = useCallback((pokemons) => {
    const list = Array.isArray(pokemons) ? pokemons : []
    pokemonRef.current = list
    pokemonListoRef.current = true
    setActivePokemons(list)
    channelRef.current?.send({ type: 'broadcast', event: 'pokemon_update', payload: { pokemons: sinMoves(list) } })
  }, [channelRef, pokemonListoRef, pokemonRef, setActivePokemons])

  const sendNpcs = useCallback((npcs) => {
    const list = Array.isArray(npcs) ? npcs : []
    npcRef.current = list
    npcListoRef.current = true
    setActiveNpcs(list)
    channelRef.current?.send({ type: 'broadcast', event: 'npc_update', payload: { npcs: list } })
  }, [channelRef, npcListoRef, npcRef, setActiveNpcs])

  // Para rehidratar el campo desde la BD al conectarse: deja el estado local
  // (y el ref, que es lo que se reenvía a quien se una después) sin volver a
  // difundirlo -cada cliente lo lee de la misma fuente, avisar a los demás
  // sería puro ruido repetido-.
  const setPokemonsLocal = useCallback((pokemons) => {
    const list = Array.isArray(pokemons) ? pokemons : []
    pokemonRef.current = list
    pokemonListoRef.current = true
    setActivePokemons(list)
  }, [pokemonListoRef, pokemonRef, setActivePokemons])

  // Quita un Pokémon del campo solo en esta pantalla. Lo usa la captura
  // automática: cada cliente lo retira al terminar la animación, en vez de que
  // uno difunda su lista entera y pise la del máster si cambió algo a la vez.
  const removePokemonLocal = useCallback((uid) => {
    const list = (pokemonRef.current || []).filter(p => p.uid !== uid)
    pokemonRef.current = list
    pokemonListoRef.current = true
    setActivePokemons(list)
  }, [pokemonListoRef, pokemonRef, setActivePokemons])

  const setNpcsLocal = useCallback((npcs) => {
    const list = Array.isArray(npcs) ? npcs : []
    npcRef.current = list
    npcListoRef.current = true
    setActiveNpcs(list)
  }, [npcListoRef, npcRef, setActiveNpcs])

  const sendAttack = useCallback((payload) => {
    applyAttack(payload) // efecto/registro local inmediato (broadcast no se envía a sí mismo)
    channelRef.current?.send({ type: 'broadcast', event: 'attack', payload })
    // Se guardan las dos versiones del texto -no la que le tocó ver a quien
    // originó el ataque-, para que quien lea el historial después vea lo que
    // le corresponde según su propio rol (ver partida_log.service.js).
    if (payload?.moveName && !payload.soloFx) {
      persistLog(
        formatAttackText(payload, payload.hidden ? 'el pokemon' : payload.pokemonName),
        payload.hidden ? formatAttackText(payload, payload.pokemonName) : null,
        'master',
        'ataque',
      )
    }
  }, [applyAttack, persistLog, channelRef])

  // persistir = false cuando el servidor ya guardó la línea (la captura
  // automática la escribe él, para que quede aunque se cierre la pestaña).
  // textoDm: versión que solo ve el DM (quien la envía). No sale por el canal:
  // queda en su pantalla y en la BD, que la entrega según el rol.
  const sendActivity = useCallback((text, role = 'master', tipo = null, persistir = true, textoDm = null) => {
    pushLog(textoDm || text, role, tipo) // registro local inmediato
    channelRef.current?.send({ type: 'broadcast', event: 'activity', payload: { text, role, tipo } })
    if (persistir) persistLog(text, textoDm, role, tipo)
  }, [pushLog, persistLog, channelRef])

  // Tirada de dados: el aviso con el resultado le sale a toda la mesa y queda
  // en el registro. Los dados 3D solo los ve quien tira.
  const sendTirada = useCallback((tirada) => {
    setUltimaTirada({ ...tirada, at: Date.now() })
    pushLog(tirada.texto, 'master', 'tirada')
    channelRef.current?.send({ type: 'broadcast', event: 'tirada', payload: tirada })
    persistLog(tirada.texto, null, 'master', 'tirada')
  }, [pushLog, persistLog, channelRef, setUltimaTirada])

  // Avisa a los demás que cambió el estado de la party (para que re-consulten)
  // (y relee la propia: sin esto lo que cambiaba uno mismo, como su vida, no
  // se veía en su pantalla hasta el siguiente aviso de otro)
  const sendPartyUpdate = useCallback(() => {
    setPartyLocalAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'party_update', payload: {} })
  }, [channelRef, setPartyLocalAt])

  // Igual, pero quien lo envía también recarga todo como si el cambio viniera
  // de otro: lo usa la captura automática, donde el propio jugador recibe un
  // Pokémon nuevo (cinturón, renombrar, pokelvls) y no solo un cambio de vida.
  const sendPartyUpdateTotal = useCallback(() => {
    setPartyUpdatedAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'party_update', payload: {} })
  }, [channelRef, setPartyUpdatedAt])

  // Difunde el Pokémon invocado del jugador (id_personaje_pokemon o null)
  const sendInvocado = useCallback((personaje_id, pokemon_invocado) => {
    if (personaje_id == null) return
    setInvocados(prev => ({ ...prev, [String(personaje_id)]: pokemon_invocado ?? null })) // local inmediato
    channelRef.current?.send({ type: 'broadcast', event: 'invocado_update', payload: { personaje_id, pokemon_invocado: pokemon_invocado ?? null } })
  }, [channelRef, setInvocados])

  // Difunde el fondo del evento (url o null)
  const sendBackground = useCallback((url) => {
    backgroundRef.current = url ?? null
    setBackground(url ?? null)
    channelRef.current?.send({ type: 'broadcast', event: 'background_update', payload: { background: url ?? null } })
  }, [backgroundRef, channelRef, setBackground])

  // Activa/desactiva el estado de evento (persistente)
  const sendEventState = useCallback((active) => {
    eventActiveRef.current = !!active
    setEventActive(!!active)
    channelRef.current?.send({ type: 'broadcast', event: 'event_state', payload: { active: !!active } })
  }, [channelRef, eventActiveRef, setEventActive])

  // Dispara el avatar central de 5s en los trainers
  const sendEventFlash = useCallback(() => {
    setEventFlashAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'event_flash', payload: {} })
  }, [channelRef, setEventFlashAt])

  // Ajusta un contador del evento (up/down) y lo difunde
  const changeCounter = useCallback((key, delta) => {
    const cur = countersRef.current
    const next = { ...cur, [key]: (Number(cur[key]) || 0) + delta }
    countersRef.current = next
    setCounters(next)
    channelRef.current?.send({ type: 'broadcast', event: 'counters_update', payload: next })
  }, [channelRef, countersRef, setCounters])

  // Inicia el modo lucha con los jugadores seleccionados
  const sendFight = useCallback((players) => {
    const f = { active: true, players: Array.isArray(players) ? players : [] }
    fightRef.current = f
    setFight({ ...f, at: Date.now() })
    channelRef.current?.send({ type: 'broadcast', event: 'fight_update', payload: f })
  }, [channelRef, fightRef, setFight])

  // Limpia el modo lucha
  const clearFight = useCallback(() => {
    const f = { active: false, players: [] }
    fightRef.current = f
    setFight({ ...f, at: Date.now() })
    channelRef.current?.send({ type: 'broadcast', event: 'fight_update', payload: f })
  }, [channelRef, fightRef, setFight])

  // Notifica a un personaje que recibió un premio (muestra el aviso 5s en su partida)
  const sendPrize = useCallback((personaje_id) => {
    if (personaje_id == null) return
    channelRef.current?.send({ type: 'broadcast', event: 'prize', payload: { personaje_id } })
  }, [channelRef])

  // Aviso central de 5s en la partida. Nació para las capturas y por eso el
  // texto por defecto es el de atrapar; `texto` lo reemplaza cuando el motivo es
  // otro (una transferencia entre trainers, una liberación).
  const sendCaptura = useCallback((trainer, pokemon, texto = null) => {
    if (!trainer) return
    channelRef.current?.send({ type: 'broadcast', event: 'captura', payload: { trainer, pokemon, texto } })
    setCaptura({ trainer, pokemon, texto, at: Date.now() }) // el emisor también lo ve
  }, [channelRef, setCaptura])

  // Dispara la secuencia de textos de inicio del evento en los trainers
  const sendEventIntro = useCallback(() => {
    setEventIntroAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'event_intro', payload: {} })
  }, [channelRef, setEventIntroAt])

  // Dispara el aviso de "Rave reclamó 1 HP" en los trainers
  const sendHitFlash = useCallback(() => {
    setHitAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'hit_flash', payload: {} })
  }, [channelRef, setHitAt])

  // Dispara el aviso de "Rave otorgó 1 HP" en los trainers
  const sendHealFlash = useCallback(() => {
    setHealAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'heal_flash', payload: {} })
  }, [channelRef, setHealAt])

  // Difunde el pin ya guardado. Quien lo mueve es el máster, y el guardado corre
  // por su cuenta: aquí solo se avisa a los que están conectados.
  // Difunde el orden ya guardado; quien lo cambia se encarga de persistirlo
  const sendIniciativa = useCallback((ini) => {
    iniciativaRef.current = ini ?? null
    iniciativaListaRef.current = true
    setIniciativa(ini ?? null)
    channelRef.current?.send({ type: 'broadcast', event: 'iniciativa', payload: { iniciativa: ini ?? null } })
  }, [channelRef, iniciativaListaRef, iniciativaRef, setIniciativa])

  // Para rehidratar desde la BD al conectarse (mismo motivo que
  // setPokemonsLocal/setNpcsLocal): si esto NO actualizara también el ref, el
  // master que recarga se queda con iniciativaRef.current en null aunque su
  // pantalla muestre bien la ronda -el ref solo lo tocaban sendIniciativa y el
  // handler de broadcast, nunca esta rehidratación-. La próxima vez que
  // alguien se conectara, el "reenvío al que se une" (líneas de arriba) le
  // mandaba ese null a toda la mesa y le borraba la barra de turno a los
  // entrenadores. Bug real, visto en una partida en curso el 2026-09-20.
  const setIniciativaLocal = useCallback((ini) => {
    iniciativaRef.current = ini ?? null
    iniciativaListaRef.current = true
    setIniciativa(ini ?? null)
  }, [iniciativaListaRef, iniciativaRef, setIniciativa])

  const sendClima = useCallback((c, meta = null) => {
    setClima(c ?? null)
    setClimaMeta(c ? (meta ?? null) : null)
    channelRef.current?.send({ type: 'broadcast', event: 'clima', payload: { clima: c ?? null, meta: c ? (meta ?? null) : null } })
  }, [channelRef, setClima, setClimaMeta])

  // Los efectos cambiaron (uno nuevo, uno quitado): que cada quien los relea
  const sendEfectos = useCallback(() => {
    setEfectosAt(Date.now())
    channelRef.current?.send({ type: 'broadcast', event: 'efectos', payload: {} })
  }, [channelRef, setEfectosAt])

  // Animación corta para toda la mesa: { tipo, clave, ... }. Quien la manda
  // también la ve.
  const sendFxMesa = useCallback((fx) => {
    if (!fx?.tipo) return
    setFxMesa({ ...fx, at: Date.now() })
    channelRef.current?.send({ type: 'broadcast', event: 'fx_mesa', payload: fx })
  }, [channelRef, setFxMesa])

  const sendCapturaAuto = useCallback((activa) => {
    setCapturaAuto(!!activa)
    channelRef.current?.send({ type: 'broadcast', event: 'captura_auto', payload: { activa: !!activa } })
  }, [channelRef, setCapturaAuto])

  // La animación de captura: quien lanza la difunde y también la ve
  const sendCapturaFx = useCallback((fx) => {
    if (!fx?.uid) return
    setCapturaFx({ ...fx, at: Date.now() })
    channelRef.current?.send({ type: 'broadcast', event: 'captura_fx', payload: fx })
  }, [channelRef, setCapturaFx])

  const sendMapaPin = useCallback((pin) => {
    setMapaPin(pin ?? null)
    channelRef.current?.send({ type: 'broadcast', event: 'mapa_pin', payload: { pin: pin ?? null } })
  }, [channelRef, setMapaPin])

  // Propone el intercambio de iniciativa (Alert / Alert Pokemon) a otro
  // participante. Puro aviso: el intercambio de verdad no se aplica hasta que
  // el otro acepta y su cliente llama al endpoint.
  const sendSwapPropuesta = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'iniciativa_swap_propuesta', payload })
  }, [channelRef])

  // Salvación: el DM la pide, el jugador responde con su tirada
  const sendSalvacionPedida = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'salvacion_pedida', payload })
  }, [channelRef])
  const sendSalvacionResultado = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'salvacion_resultado', payload })
  }, [channelRef])

  // Ataque de un jugador a un Pokémon o NPC del DM, y la respuesta del DM
  const sendAtaqueJugador = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'ataque_jugador', payload })
  }, [channelRef])
  const sendAtaqueResultado = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'ataque_resultado', payload })
  }, [channelRef])
  const consumirAtaqueJugador = useCallback((id) => {
    setAtaquesJugador(c => c.filter(a => a.id !== id))
  }, [setAtaquesJugador])

  // Responde una propuesta (aceptar o rechazar). paraClave es quien la mandó,
  // que es quien tiene que reaccionar a la respuesta.
  const sendSwapRespuesta = useCallback((payload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'iniciativa_swap_respuesta', payload })
  }, [channelRef])

  return {
    changeCounter, clearFight, consumirAtaqueJugador, removePokemonLocal, sendActivity,
    sendAtaqueJugador, sendAtaqueResultado, sendAttack, sendBackground, sendCaptura,
    sendCapturaAuto, sendCapturaFx, sendClima, sendEfectos, sendEventFlash, sendEventIntro,
    sendEventState, sendFight, sendFxMesa, sendHealFlash, sendHitFlash, sendIniciativa,
    sendInvocado, sendMapaPin, sendMasterMessage, sendNpcs, sendPartyUpdate, sendPartyUpdateTotal,
    sendPokemons, sendPrize, sendSalvacionPedida, sendSalvacionResultado, sendSwapPropuesta,
    sendSwapRespuesta, sendTirada, setIniciativaLocal, setNpcsLocal, setPokemonsLocal,
  }
}
