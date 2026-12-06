// Arma la entrada de un Pokémon del DM para el campo a partir de su detalle.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


/**
 * Arma la entrada de un Pokémon del campo a partir de su detalle
 * (`/master/pokemon/:id`). La usan tanto invocar uno nuevo como rehidratar
 * el campo guardado al conectarse -misma forma en los dos casos, solo cambia
 * de dónde salen `uid`/`hidden`/`inBall`-.
 */
export function construirEntradaPokemon(d, { uid, master_pokemon_id, hidden, inBall, estados = null, estadosMeta = null }) {
  const moves = (d.moves || []).map(m => ({ ...m, name: m.move_name, type: m.move_type || null }))
  // Healing de feats (ej. Tough 'N per lvl') sumado a la vida
  const lvl = d.pokemon_level || 1
  let healing = 0
  for (const f of (d.feats || [])) for (const b of (f.bonos || [])) {
    if ((b.type || '').toLowerCase() !== 'healing') continue
    const m = /(\d+)\s*per\s*l/i.exec(b.value || '')
    healing += m ? Number(m[1]) * lvl : (Number(b.value) || 0)
  }
  return {
    uid,
    master_pokemon_id,
    pokemon_id:  d.id_pokemon,
    name:        d.pokemon_apodo || d.pokemon_name,
    type1:       d.type_1_name || null,
    type2:       d.type_2_name || null,
    sr:          d.pokemon_sr || null,
    level:       lvl,
    hp_max:      (d.pokemon_hp ?? 0) + healing,
    hp_current:  (d.pokemon_current_hp ?? d.pokemon_hp ?? 0) + healing,
    healing,
    sprite:      d.pokemon_media_sprite || d.pokemon_media_main,
    grande:      d.pokemon_media_main || null, // para el óvalo del turno
    talla:       d.pokemon_size || null,
    moves,
    hidden,
    // Por defecto salvaje; el DM lo cambia en la tarjeta (Partners, Ranger nv 9)
    salvaje:     d.pokemon_salvaje !== false,
    estados: estados || null,
    estadosMeta: estadosMeta || null,
    ...(inBall ? { inBall: true } : {}),
  }
}
