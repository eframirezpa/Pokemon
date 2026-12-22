// A quién puede atacar el DM (con un Pokémon o con un NPC): los entrenadores
// conectados y el Pokémon que cada uno tiene invocado, con su AC, sus tipos y
// sus salvaciones leídos de la ficha con las mismas reglas que usa la pantalla
// del jugador. Salió de AtaqueDm.jsx para compartirlo con AtaqueNpc.jsx.
import { useEffect, useState } from 'react'
import { apiFetch } from '../api'
import { getEffectivenessRows, typeNamesByIds } from '../lib/typeEffect'
import { construirSkillsTrainer, statModPokemon } from '../lib/trainerStats'
import { acDelTrainer } from '../lib/trainerCombatShared'
import { hpValues } from '../lib/hp'
import { bonoAcPorClima } from '../lib/clima'

const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha']

/** AC, tipos y salvaciones de un entrenador o de su Pokémon, leídos de su ficha (falla si no hay ficha) */
export async function leerFichaObjetivo(o, efectividades, clima = null) {
  if (o.tipo === 'trainer') {
    const d = await apiFetch(`/personaje/${o.id_personaje}/full`).then(r => r.json())
    const { dexMod, stats: st } = construirSkillsTrainer(d)
    const { max } = hpValues(d)
    return { ...o, ac: acDelTrainer(d, dexMod), tipos: [], hpMax: max ?? o.hpMax, saves: st, prof: Number(d.personaje_prof) || 2 }
  }
  const d = await apiFetch(`/personaje/${o.id_personaje}/pokemon/${o.id_personaje_pokemon}`).then(r => r.json())
  const tipos = typeNamesByIds(efectividades, d.personaje_pokemon_type_1, d.personaje_pokemon_type_2)
  const tiposObj = tipos.length ? tipos : [d.pokemon_type_1, d.pokemon_type_2].filter(Boolean)
  // Roca en tormenta de arena y Hielo en la nieve: +1 AC
  const porClima = bonoAcPorClima(clima, tiposObj)
  const acBase = Number(d.personaje_pokemon_ac) || null
  return { ...o, ac: acBase != null ? acBase + porClima.bono : null, acNota: porClima.motivo,
    tipos: tiposObj,
    // Resistencia que le da la ruta de su entrenador (Type Master, Storing)
    resistenciaRuta: d.resistencia_ruta || null,
    // Nurse nv 15 (Tip-top): ventaja en salvaciones contra estados
    ventajaEstados: !!d.ventaja_contra_estados,
    saves: STATS.map(k => ({ key: k.toUpperCase(), mod: statModPokemon(d, k), prof: !!d.stats?.[`pokemon_stats_${k}_prof`] })),
    prof: Number(d.pokemon_proficient) || 2 }
}

/**
 * @returns {
 *   listo            ya llegaron la party y la tabla de efectividades
 *   efectividades    filas de type_effectiveness
 *   objetivos        [{ clave, tipo: 'trainer'|'pokemon', id_personaje, id_personaje_pokemon?, nombre, dueno?, sprite, hp, hpMax, estados, estadosMeta }]
 *   cargarObjetivo   (o) => Promise<{ ...o, ac, acNota?, tipos, saves: [{ key, mod, prof }], prof }>  (falla si no hay ficha)
 * }
 */
export function useObjetivosDm({ partidaId, presentes = [], invocados = {}, clima = null }) {
  const [efectividades, setEfectividades] = useState(null)
  const [party, setParty] = useState(null)

  useEffect(() => {
    let vigente = true
    apiFetch(`/personaje/party?id_partida=${partidaId}`).then(r => r.json()).then(d => { if (vigente) setParty(Array.isArray(d) ? d : []) }).catch(() => {})
    getEffectivenessRows().then(e => { if (vigente) setEfectividades(e) })
    return () => { vigente = false }
  }, [partidaId])

  const deTrainer = (c, p = null) => ({ clave: `t-${c.id_personaje}`, tipo: 'trainer', id_personaje: c.id_personaje, nombre: c.nombre_personaje,
    sprite: p?.avatar_face_url || null, hp: c.personaje_current_hp ?? c.personaje_hp, hpMax: c.personaje_hp,
    estados: c.personaje_estados || null, estadosMeta: c.personaje_estados_meta || null })
  const dePokemon = (c, pk) => ({ clave: `p-${pk.id_personaje_pokemon}`, tipo: 'pokemon', id_personaje: c.id_personaje,
    id_personaje_pokemon: pk.id_personaje_pokemon, nombre: pk.pokemon_apodo, dueno: c.nombre_personaje,
    sprite: (pk.pokemon_is_shiny && pk.pokemon_media_sprite_shiny) || pk.pokemon_media_sprite || pk.pokemon_media_main,
    hp: pk.pokemon_current_hp ?? pk.pokemon_hp, hpMax: pk.pokemon_hp,
    estados: pk.personaje_pokemon_estados || null, estadosMeta: pk.personaje_pokemon_estados_meta || null })

  // Objetivos: los entrenadores conectados y su Pokémon invocado
  const objetivos = []
  const vistos = new Set()
  for (const p of presentes) {
    if (p.role === 'master' || p.personaje_id == null) continue
    const k = String(p.personaje_id)
    if (vistos.has(k)) continue
    vistos.add(k)
    const c = (party || []).find(x => String(x.id_personaje) === k)
    if (!c) continue
    objetivos.push(deTrainer(c, p))
    const inv = k in invocados ? invocados[k] : p.pokemon_invocado
    const pk = inv != null ? (c.pokemons || []).find(x => String(x.id_personaje_pokemon) === String(inv)) : null
    if (pk) objetivos.push(dePokemon(c, pk))
  }
  /** Alguien de la party por su ficha del mapa ('personaje' | 'pokemon', ref), esté o no conectado: { o, conectado } o null */
  const buscar = (tipo, ref) => {
    for (const c of party || []) {
      const conectado = vistos.has(String(c.id_personaje))
      if (tipo === 'personaje' && String(c.id_personaje) === String(ref)) return { o: deTrainer(c, presentes.find(p => String(p.personaje_id) === String(ref))), conectado }
      const pk = tipo === 'pokemon' ? (c.pokemons || []).find(x => String(x.id_personaje_pokemon) === String(ref)) : null
      if (pk) return { o: dePokemon(c, pk), conectado }
    }
    return null
  }

  const cargarObjetivo = (o) => leerFichaObjetivo(o, efectividades, clima)

  return { listo: !!party && !!efectividades, efectividades, objetivos, cargarObjetivo, buscar }
}
