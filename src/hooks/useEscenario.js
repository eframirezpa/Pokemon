// Datos del escenario: la party de la mesa (compañeros en el campo), los efectos por objetivo y el turno actual.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect, useMemo } from 'react'
import { apiFetch } from '../api'
import { participanteEnTurno } from '../lib/turno'
import { actorDeTurno } from '../lib/actorTurno'
import { porObjetivo } from '../lib/efectos'
import { terrenoDeEscena } from '../lib/fondoCampo'

export function useEscenario({
  activeNpcs, activePokemons, efectos, id, iniciativa, invocados, isMaster, partyVista, personajeId, pokemonInvocado, presentes, resync,
}) {
  // ── Escenario (jugadores y espectadores) ──
  // Los compañeros: la party de la partida, releída con cada aviso
  const [partyMesa, setPartyMesa] = useState([])
  // Si entra a la sala alguien cuyo personaje no estaba en la lista (se unió
  // a la partida o creó su personaje con la sala ya abierta), se relee: si no,
  // no salía en el campo hasta recargar.
  const faltanEnParty = (presentes || [])
    .filter(p => p.role !== 'master' && p.personaje_id != null
      && !partyMesa.some(c => String(c.id_personaje) === String(p.personaje_id)))
    .map(p => p.personaje_id).sort().join(',')
  useEffect(() => {
    if (isMaster || !id) return
    let vigente = true
    apiFetch(`/personaje/party?id_partida=${id}`).then(r => r.json())
      .then(d => { if (vigente) setPartyMesa(Array.isArray(d) ? d : []) }).catch(() => {})
    return () => { vigente = false }
  }, [id, isMaster, partyVista, resync, faltanEnParty])
  // Todos los de la mesa, el propio incluido
  const jugadores = useMemo(() => {
    if (isMaster) return []
    const vistos = new Set()
    const out = []
    for (const pres of (presentes || [])) {
      if (pres.role === 'master' || pres.personaje_id == null) continue
      const k = String(pres.personaje_id)
      if (vistos.has(k)) continue
      vistos.add(k)
      const c = partyMesa.find(x => String(x.id_personaje) === k)
      if (!c) continue
      const inv = personajeId != null && k === String(personajeId) ? pokemonInvocado : k in invocados ? invocados[k] : pres.pokemon_invocado
      const pk = inv != null ? (c.pokemons || []).find(x => String(x.id_personaje_pokemon) === String(inv)) : null
      out.push({
        id: c.id_personaje, userId: pres.user_id, nombre: c.nombre_personaje || pres.user_name, avatar: pres.avatar_face_url || null,
        hp: Number(c.personaje_current_hp ?? c.personaje_hp) || 0, hpMax: Number(c.personaje_hp) || 0, estados: c.personaje_estados || null,
        pokemon: pk ? {
          id: pk.id_personaje_pokemon, nombre: pk.pokemon_apodo, especial: pk.pokemon_especial || null, talla: pk.pokemon_size,
          sprite: (pk.pokemon_is_shiny && pk.pokemon_media_sprite_shiny) || pk.pokemon_media_sprite || pk.pokemon_media_main,
          grande: (pk.pokemon_is_shiny && pk.pokemon_media_main_shiny) || pk.pokemon_media_main || null,
          hp: Number(pk.pokemon_current_hp ?? pk.pokemon_hp) || 0, hpMax: Number(pk.pokemon_hp) || 0, estados: pk.personaje_pokemon_estados || null,
        } : null,
      })
    }
    return out
  }, [isMaster, presentes, partyMesa, invocados, personajeId, pokemonInvocado])
  // El propio lo pinta TrainerPartida en el centro
  const aliados = useMemo(() => jugadores.filter(j => personajeId == null || String(j.id) !== String(personajeId)), [jugadores, personajeId])
  const efectosPorClave = useMemo(() => porObjetivo(efectos), [efectos])
  const turnoActual = participanteEnTurno(iniciativa)
  const rondaActual = iniciativa?.estado === 'activa' ? (Number(iniciativa.ronda) || 1) : null

  // Quién sale al óvalo: con su Pokémon, o un NPC del DM al azar
  const actor = isMaster ? null : actorDeTurno({
    turno: turnoActual, ronda: rondaActual, puesto: Number(iniciativa?.turno) || 0, jugadores,
    ids: partyMesa.map(c => c.id_personaje), npcs: activeNpcs, pokemons: activePokemons,
  })

  const terrenoEscena = terrenoDeEscena({ party: partyMesa, personajeId, pokemonInvocado })

  return {
    actor, aliados, efectosPorClave, rondaActual, terrenoEscena, turnoActual,
  }
}
