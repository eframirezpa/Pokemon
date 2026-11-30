// Colores de tipo del panel de combate.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const MOVE_TYPE_COLORS = {
  Normal:'#A8A878', Fire:'#F08030', Water:'#6890F0', Grass:'#78C850', Electric:'#F8D030',
  Ice:'#98D8D8', Fighting:'#C03028', Poison:'#A040A0', Ground:'#E0C068', Flying:'#A890F0',
  Psychic:'#F85888', Bug:'#A8B820', Rock:'#B8A038', Ghost:'#705898', Dragon:'#7038F8',
  Dark:'#705848', Steel:'#B8B8D0', Fairy:'#EE99AC', Typeless:'#9CA3AF',
}

// El color de tipo ya existe para los movimientos (mayúscula inicial); las
// especialidades traen el nombre del tipo en minúscula, así que se normaliza
// antes de buscarlo.
export const colorDeTipoPokemon = (nombre) => {
  const n = String(nombre || '').trim()
  if (!n) return null
  const clave = n.charAt(0).toUpperCase() + n.slice(1).toLowerCase()
  return MOVE_TYPE_COLORS[clave] || '#9CA3AF'
}
