// Pokémon del DM en el campo: sacarlos, su vida (persistida) y ocultarlos o revelarlos.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { MAX_POKEMON } from '../lib/limitesCampo'
import { useEffect, useRef } from 'react'
import { apiFetch } from '../api'
import { crearXpPendiente } from '../lib/xpMesa'
import { xpAlDerrotar, textoXpDerrota } from '../lib/xpAtrapar'
import { construirEntradaPokemon } from '../lib/entradaPokemon'

export function useCampoPokemon({
  activeNpcs, activePokemons, anotarVidaCampo, id, sendActivity, sendFxMesa,
  sendMasterMessage, sendPokemons, setShowPokedex, setXpRevisar,
}) {
  // El master elige uno de SUS Pokémon → se carga su detalle y se pone en el campo
  const handlePickPokemon = async (mp) => {
    setShowPokedex(false)
    if (activePokemons.length >= MAX_POKEMON) return
    try {
      // Se registra en la BD primero: si ya está en el campo o se llegó al
      // tope (puede pasar por una carrera entre dos pestañas del máster), el
      // 201 no llega y no se agrega nada a medias.
      const campoRes = await apiFetch(`/partida/${id}/campo/pokemon`, {
        method: 'POST', body: JSON.stringify({ id_master_pokemon: mp.id_master_pokemon }),
      })
      if (!campoRes.ok) return
      const campo = await campoRes.json()

      const d = await apiFetch(`/master/pokemon/${mp.id_master_pokemon}`).then(r => r.json())
      const nuevo = construirEntradaPokemon(d, {
        uid: String(campo.id_campo), master_pokemon_id: mp.id_master_pokemon, hidden: campo.hidden,
      })
      sendPokemons([...activePokemons, nuevo])

      const text = 'Apareció un pokémon salvaje'
      sendMasterMessage(text)
      sendActivity(text, 'master', 'aparicion')
    } catch { /* noop */ }
  }

  // Lista viva del campo: dos cambios seguidos en el mismo instante (vida y
  // estado al acertar un proyectil, el daño por turno de varios) parten del
  // último y no de la foto del render, que pisaría al anterior.
  const pokemonsVivos = useRef(activePokemons)
  const npcsVivos = useRef(activeNpcs)
  useEffect(() => { pokemonsVivos.current = activePokemons }, [activePokemons])
  useEffect(() => { npcsVivos.current = activeNpcs }, [activeNpcs])
  const updatePokemon = (uid, patch) => {
    const l = pokemonsVivos.current.map(p => (p.uid === uid ? { ...p, ...patch } : p))
    pokemonsVivos.current = l
    sendPokemons(l)
  }

  // El HP del Pokémon invocado se persiste además de propagarse por presencia:
  // sin esto las bajas se perdían al reloguear o al volver a invocarlo.
  const handleHpChange = (uid, delta) => {
    const p = pokemonsVivos.current.find(x => x.uid === uid)
    if (!p) return
    const nuevo = Math.max(0, Math.min(p.hp_max, p.hp_current + delta))
    updatePokemon(uid, { hp_current: nuevo })
    anotarVidaCampo('pokemon', uid, p.hidden ? 'un Pokémon' : p.name, nuevo - p.hp_current)
    // Se debilitó: la mesa lo ve caer
    if (p.hp_current > 0 && nuevo === 0) sendFxMesa({ tipo: 'debilitado', clave: `campo-${uid}` })
    // Derrotado: la vida acaba de llegar a 0. Queda en el chat la experiencia
    // que otorga y la mesa lo ve como mensaje del DM.
    if (p.hp_current > 0 && nuevo === 0) {
      // Queda pendiente para repartirla al cerrar la iniciativa
      crearXpPendiente(id, p, 'derrota').then(() => setXpRevisar(v => v + 1))
      const texto = textoXpDerrota(p.hidden ? 'Un Pokémon salvaje' : p.name, xpAlDerrotar(p.level, p.sr))
      sendMasterMessage(texto)
      sendActivity(texto, 'master', 'experiencia')
    }
    if (p.master_pokemon_id != null) {
      apiFetch(`/master/pokemon/${p.master_pokemon_id}/combate`, {
        method: 'PATCH',
        body: JSON.stringify({ current_hp: Math.max(0, nuevo - (p.healing || 0)) }),
      }).catch(() => {})
    }
  }

  const handleToggleHidden = (uid) => {
    const p = activePokemons.find(x => x.uid === uid)
    if (!p) return
    const nowHidden = !p.hidden
    updatePokemon(uid, { hidden: nowHidden })
    apiFetch(`/partida/${id}/campo/${uid}`, { method: 'PATCH', body: JSON.stringify({ hidden: nowHidden }) }).catch(() => {})
    if (!nowHidden) {
      // Se revela el Pokémon → mostrar el nombre real
      const text = `Apareció un ${p.name} salvaje`
      sendMasterMessage(text)
      sendActivity(text, 'master', 'aparicion')
    }
  }

  // Salvaje o de un entrenador: Ranger nv 9 (Partners) solo suma la WIS
  // contra salvajes. Se guarda en el Pokémon del DM, no en el campo.
  const handleToggleSalvaje = (uid) => {
    const p = pokemonsVivos.current.find(x => x.uid === uid)
    if (!p || p.master_pokemon_id == null) return
    const salvaje = p.salvaje === false
    updatePokemon(uid, { salvaje })
    apiFetch(`/master/pokemon/${p.master_pokemon_id}/salvaje`, { method: 'PATCH', body: JSON.stringify({ salvaje }) }).catch(() => {})
  }

  return {
    handleHpChange, handlePickPokemon, handleToggleHidden, handleToggleSalvaje, npcsVivos, pokemonsVivos, updatePokemon,
  }
}
