// Al entrar o recargar, el campo (quién está invocado, oculto o en la pokébola) se relee de la base de datos.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useEffect } from 'react'
import { apiFetch } from '../api'
import { construirEntradaPokemon } from '../lib/entradaPokemon'

export function useRehidratarCampo({
  id, resync, setNpcsLocal, setPokemonsLocal,
}) {
  // Rehidrata el campo (quién está invocado, oculto, en la pokébola) desde la
  // BD al entrar o recargar: antes solo sobrevivía si algún otro conectado se
  // lo reenviaba por presencia al volver a unirse, y si el máster estaba solo
  // se perdía seguro. Se hace local -setPokemonsLocal/setNpcsLocal- y no con
  // sendPokemons/sendNpcs: cada conectado lo lee de la misma BD, difundirlo de
  // vuelta sería puro eco.
  useEffect(() => {
    if (!id) return
    let cancelado = false
    apiFetch(`/partida/${id}/campo`).then(r => r.json()).then(async (data) => {
      if (cancelado) return
      setNpcsLocal((data.npcs || []).map(n => ({
        uid:          String(n.id_campo),
        master_npc_id: n.id_master_npc,
        name:         n.master_npc_apodo,
        level:        Number(n.master_npc_level) || 1,
        hp_max:       Number(n.master_npc_hp) || 0,
        hp_current:   Number(n.master_npc_current_hp ?? n.master_npc_hp) || 0,
        avatar:       n.master_npc_avatar,
        hidden:       n.hidden,
        estados:      n.estados || null,
        estadosMeta:  n.estados_meta || null,
      })))

      const pokemones = await Promise.all((data.pokemones || []).map(async (c) => {
        try {
          const d = await apiFetch(`/master/pokemon/${c.id_master_pokemon}`).then(r => r.json())
          return construirEntradaPokemon(d, {
            uid: String(c.id_campo), master_pokemon_id: c.id_master_pokemon, hidden: c.hidden, inBall: c.in_ball,
            estados: c.estados, estadosMeta: c.estados_meta,
          })
        } catch { return null }
      }))
      if (!cancelado) setPokemonsLocal(pokemones.filter(Boolean))
    }).catch(() => {})
    return () => { cancelado = true }
  }, [id, resync, setPokemonsLocal, setNpcsLocal])
}
