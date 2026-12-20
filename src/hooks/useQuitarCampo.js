// Quitar del campo un Pokémon o un NPC del DM, con vuelta atrás desde Deshacer.
import { apiFetch } from '../api'

export function useQuitarCampo({ anotarDeshacer, id, npcsVivos, pokemonsVivos, sendNpcs, sendPokemons, uids }) {
  const piezas = (tipo) => (tipo === 'pokemon'
    ? { ref: pokemonsVivos, enviar: sendPokemons, cuerpo: p => ({ id_master_pokemon: p.master_pokemon_id }) }
    : { ref: npcsVivos, enviar: sendNpcs, cuerpo: n => ({ id_master_npc: n.master_npc_id }) })
  const poner = (tipo, lista) => {
    const { ref, enviar } = piezas(tipo)
    ref.current = lista
    enviar(lista)
  }

  // Vuelve con su vida, oculto o no, en la pokébola y con sus estados. La fila
  // del campo es nueva, así que cambia de uid: `uids` lo apunta para que lo que
  // se deshaga después (su vida, sus estados) encuentre al que volvió.
  const devolver = async (tipo, ent, borrado) => {
    const { ref, cuerpo } = piezas(tipo)
    let uid = ent.uid
    if (await borrado) {
      const res = await apiFetch(`/partida/${id}/campo/${tipo}`, { method: 'POST', body: JSON.stringify(cuerpo(ent)) })
      if (!res.ok) throw new Error('campo')
      uid = String((await res.json()).id_campo)
      uids.current.set(ent.uid, uid)
      await apiFetch(`/partida/${id}/campo/${uid}`, {
        method: 'PATCH', body: JSON.stringify({
          hidden: !!ent.hidden, in_ball: !!ent.inBall,
          estados: ent.estados ? String(ent.estados).split(',') : [], meta: ent.estadosMeta || null,
        }),
      })
    }
    poner(tipo, [...ref.current.filter(x => x.uid !== uid), { ...ent, uid }])
  }

  const quitar = (tipo, uid) => {
    const { ref } = piezas(tipo)
    const ent = ref.current.find(x => x.uid === uid)
    if (!ent) return
    poner(tipo, ref.current.filter(x => x.uid !== uid))
    const borrado = apiFetch(`/partida/${id}/campo/${uid}`, { method: 'DELETE' }).then(r => r.ok).catch(() => false)
    anotarDeshacer({
      clave: `quitar-${uid}`, texto: `quitar a ${ent.name}`,
      // Lo que leen los jugadores en el registro: sin delatar a quien estaba oculto
      publico: ent.hidden ? (tipo === 'pokemon' ? 'quitar a un Pokémon' : 'quitar a alguien') : null,
      revertir: () => devolver(tipo, ent, borrado),
    })
  }

  return { handleRemove: (uid) => quitar('pokemon', uid), handleNpcRemove: (uid) => quitar('npc', uid) }
}
