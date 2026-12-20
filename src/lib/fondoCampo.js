// De qué color y con qué horizonte se pinta el campo de los jugadores cuando
// no hay una imagen de evento: lo decide el terreno y lo tiñe el clima. Sin
// terreno se queda el fondo del escenario (index.css, .escenario-fondo), que ya
// cambia con el clima.
// Siempre oscuro, para que las tarjetas y los textos se sigan leyendo.

const ESCENAS = {
  forest:     { cielo: ['#0B1512', '#173524'], suelo: '#0C2116', forma: 'arboles' },
  swamp:      { cielo: ['#0E140C', '#2A351A'], suelo: '#171F0D', forma: 'juncos' },
  grassland:  { cielo: ['#0C1420', '#24401F'], suelo: '#16290F', forma: 'colinas' },
  hill:       { cielo: ['#12121E', '#3B3217'], suelo: '#231D0C', forma: 'colinas' },
  mountain:   { cielo: ['#0E1119', '#333844'], suelo: '#1A1D25', forma: 'montanas' },
  cave:       { cielo: ['#060507', '#231D22'], suelo: '#120E12', forma: 'cueva' },
  desert:     { cielo: ['#170F14', '#523016'], suelo: '#321C0B', forma: 'dunas' },
  arctic:     { cielo: ['#0A131F', '#2E4C61'], suelo: '#1C3343', forma: 'montanas' },
  tundra:     { cielo: ['#0F141B', '#39454F'], suelo: '#222B33', forma: 'colinas' },
  coastal:    { cielo: ['#0A1220', '#1B4560'], suelo: '#0D2A3D', forma: 'olas' },
  underwater: { cielo: ['#0B3350', '#061626'], suelo: '#040E19', forma: 'algas' },
}
ESCENAS.coast = ESCENAS.coastal

// El clima es un velo por encima
const VELO_CLIMA = {
  sol: 'rgba(251,170,40,.10)', lluvia: 'rgba(20,40,80,.30)', arena: 'rgba(190,130,50,.16)',
  granizo: 'rgba(120,180,210,.10)', nieve: 'rgba(210,225,240,.10)', niebla: 'rgba(150,155,165,.16)',
}

/** → { clave, cielo: [arriba, abajo], suelo, forma, velo } o null (sin terreno conocido). */
export const escenaDeCampo = ({ terreno = null, clima = null } = {}) => {
  const nombre = String(terreno || '').trim().toLowerCase()
  const base = ESCENAS[nombre]
  return base ? { clave: `${nombre}-${clima || 'despejado'}`, ...base, velo: VELO_CLIMA[clima] || null } : null
}

/**
 * El terreno que ve cada quien: un jugador, el de su Pokémon en el campo (o el
 * suyo); el espectador, el que más se repite en la mesa.
 */
export const terrenoDeEscena = ({ party = [], personajeId = null, pokemonInvocado = null }) => {
  if (personajeId != null) {
    const yo = party.find(c => String(c.id_personaje) === String(personajeId))
    const pk = (yo?.pokemons || []).find(p => String(p.id_personaje_pokemon) === String(pokemonInvocado))
    return pk?.personaje_pokemon_terreno || yo?.personaje_terreno || null
  }
  const cuenta = new Map()
  for (const c of party) if (c.personaje_terreno) cuenta.set(c.personaje_terreno, (cuenta.get(c.personaje_terreno) || 0) + 1)
  return [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
