// El campo del DM viaja a todos en cada cambio (vida, oculto, pokébola…). Los movimientos de sus
// Pokémon —con descripción y traducciones— eran casi todo el peso del mensaje (unos 7 KB por Pokémon,
// ~80 KB con once en el campo) y solo le sirven al DM, que los lee de la base. Se difunde sin ellos.

/** La lista tal como se difunde: sin `moves` */
export const sinMoves = (lista) => (lista || []).map(p => {
  if (!p || !('moves' in p)) return p
  const resto = { ...p }
  delete resto.moves
  return resto
})

/** Al recibirla: cada Pokémon conserva los movimientos que ya se le conocían (por uid) */
export const conMovesDe = (lista, previa) => {
  const antes = new Map((previa || []).filter(p => p?.moves).map(p => [String(p.uid), p.moves]))
  return (lista || []).map(p => (p && !p.moves && antes.has(String(p.uid)) ? { ...p, moves: antes.get(String(p.uid)) } : p))
}
