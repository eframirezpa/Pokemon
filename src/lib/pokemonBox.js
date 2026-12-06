import i18next from 'i18next'
// Datos y formato de la caja de Pokémon.
// Salió de PokemonBox.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Lo mismo que responde el back cuando el jugador no está en un centro Pokémon
export const narrativa = () => i18next.t('reglas:pokemonBox.narrativa')

export const TYPE_COLORS = {
  Normal:'#A8A878', Fire:'#F08030', Water:'#6890F0', Grass:'#78C850', Electric:'#F8D030',
  Ice:'#98D8D8', Fighting:'#C03028', Poison:'#A040A0', Ground:'#E0C068', Flying:'#A890F0',
  Psychic:'#F85888', Bug:'#A8B820', Rock:'#B8A038', Ghost:'#705898', Dragon:'#7038F8',
  Dark:'#705848', Steel:'#B8B8D0', Fairy:'#EE99AC', Typeless:'#9CA3AF',
}
export const fmtSign = v => (Number(v) >= 0 ? `+${v}` : `${v}`)
export const fmtMod  = m => (m >= 0 ? `+${m}` : `${m}`)
