// Evento Hielo y Fuego: botones Hit y Heal, inicio del evento y su secuencia de textos.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect, useRef, useCallback } from 'react'
import { apiFetch } from '../api'

export function useEventoSala({
  eventFlashAt, eventIntroAt, fight, id, invocados, isMaster, sendEventFlash, sendEventIntro,
  sendEventState, sendHealFlash, sendHitFlash, sendMasterMessage, sendPartyUpdate,
}) {
  // ── Botón Hit — resta 1 HP a personajes y pokémon en combate ──
  const fightPlayersRef = useRef([])
  const invocadosRef = useRef({})
  useEffect(() => { fightPlayersRef.current = fight.players }, [fight.players])
  useEffect(() => { invocadosRef.current = invocados }, [invocados])

  const onHit = useCallback(async () => {
    sendHitFlash() // aviso en pantalla de los trainers (5s)
    try {
      const party = await apiFetch(`/personaje/party?id_partida=${id}`).then(r => r.json())
      const chars = Array.isArray(party) ? party : []
      const players = fightPlayersRef.current || []
      const inv = invocadosRef.current || {}
      await Promise.all(players.flatMap(p => {
        const c = chars.find(x => String(x.id_personaje) === String(p.id_personaje))
        if (!c) return []
        const calls = []
        // Solo se aplica si tiene 2 HP o más (con menos de 2, no se aplica)
        const curHp = c.personaje_current_hp ?? c.personaje_hp ?? 0
        if (curHp >= 2) {
          calls.push(apiFetch(`/personaje/${c.id_personaje}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: -1 }) }))
        }
        const invId = String(p.id_personaje) in inv ? inv[String(p.id_personaje)] : null
        if (invId != null) {
          const pk = (c.pokemons || []).find(x => String(x.id_personaje_pokemon) === String(invId))
          if (pk) {
            const curPHp = pk.pokemon_current_hp ?? pk.pokemon_hp ?? 0
            if (curPHp >= 2) {
              calls.push(apiFetch(`/personaje/${c.id_personaje}/pokemon/${invId}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: -1 }) }))
            }
          }
        }
        return calls
      }))
      sendPartyUpdate()
    } catch { /* noop */ }
  }, [id, sendPartyUpdate, sendHitFlash])

  const onHeal = useCallback(async () => {
    sendHealFlash() // aviso en pantalla de los trainers (5s)
    try {
      const party = await apiFetch(`/personaje/party?id_partida=${id}`).then(r => r.json())
      const chars = Array.isArray(party) ? party : []
      const players = fightPlayersRef.current || []
      const inv = invocadosRef.current || {}
      await Promise.all(players.flatMap(p => {
        const c = chars.find(x => String(x.id_personaje) === String(p.id_personaje))
        if (!c) return []
        const calls = []
        // Suma 1 HP sin exceder el máximo
        const curHp = c.personaje_current_hp ?? c.personaje_hp ?? 0
        const maxHp = c.personaje_hp ?? curHp
        if (curHp < maxHp) {
          calls.push(apiFetch(`/personaje/${c.id_personaje}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: 1, tope_hp: maxHp }) }))
        }
        const invId = String(p.id_personaje) in inv ? inv[String(p.id_personaje)] : null
        if (invId != null) {
          const pk = (c.pokemons || []).find(x => String(x.id_personaje_pokemon) === String(invId))
          if (pk) {
            const curPHp = pk.pokemon_current_hp ?? pk.pokemon_hp ?? 0
            const maxPHp = pk.pokemon_hp ?? curPHp
            if (curPHp < maxPHp) {
              calls.push(apiFetch(`/personaje/${c.id_personaje}/pokemon/${invId}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: 1, tope_hp: maxPHp }) }))
            }
          }
        }
        return calls
      }))
      sendPartyUpdate()
    } catch { /* noop */ }
  }, [id, sendPartyUpdate, sendHealFlash])

  // Al desbloquear el evento: mensaje, avatar del master y avatar central 5s
  const startEvent = () => {
    sendMasterMessage('¡ Llegó el master de masters ! RAVE.')
    sendEventState(true)
    sendEventFlash()
    sendEventIntro()
  }

  // Secuencia de textos al iniciar el evento (solo trainers):
  // 1) "¡Ha llegado el Master de Masters Rave!" 5s → espera 2s → 2) "Ha iniciado el evento Hielo y Fuego" 10s
  const [introPhase, setIntroPhase] = useState(0) // 0 nada, 1 primer texto, 2 segundo texto
  useEffect(() => {
    if (!eventIntroAt || isMaster) return
    setIntroPhase(1)
    const t1 = setTimeout(() => setIntroPhase(0), 5000)   // oculta el 1° a los 5s
    const t2 = setTimeout(() => setIntroPhase(2), 7000)   // tras 2s de espera, muestra el 2°
    const t3 = setTimeout(() => setIntroPhase(0), 17000)  // oculta el 2° a los 10s
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [eventIntroAt, isMaster])

  // Avatar central del evento durante 5s (solo trainers)
  const [eventFlash, setEventFlash] = useState(false)
  useEffect(() => {
    if (!eventFlashAt) return
    setEventFlash(true)
    const t = setTimeout(() => setEventFlash(false), 5000)
    return () => clearTimeout(t)
  }, [eventFlashAt])

  return {
    eventFlash, introPhase, onHeal, onHit, startEvent,
  }
}
