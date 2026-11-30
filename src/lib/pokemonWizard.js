// Datos y cuentas del asistente del Pokémon inicial.
// Salió de PokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const STEPS = ['Básicos', 'Stats', 'Iniciales', 'Movimientos', 'Pasivas', 'Confirmación']
// Habilidades pasivas visibles (no ocultas) del Pokémon
export const nonHiddenAbilities = (pk) => !pk ? [] : [
  !pk.pokemon_ability_1_is_hidden && pk.pokemon_ability_1,
  !pk.pokemon_ability_2_is_hidden && pk.pokemon_ability_2,
  !pk.pokemon_ability_3_is_hidden && pk.pokemon_ability_3,
  !pk.pokemon_ability_4_is_hidden && pk.pokemon_ability_4,
].filter(Boolean)
export const STRUGGLE_ID = 705
export const MAX_MOVES = 4
export const DEFAULT_BOND = 4 // Neutral

export const TYPE_COLORS = {
  Normal:'#A8A878', Fire:'#F08030', Water:'#6890F0', Grass:'#78C850', Electric:'#F8D030',
  Ice:'#98D8D8', Fighting:'#C03028', Poison:'#A040A0', Ground:'#E0C068', Flying:'#A890F0',
  Psychic:'#F85888', Bug:'#A8B820', Rock:'#B8A038', Ghost:'#705898', Dragon:'#7038F8',
  Dark:'#705848', Steel:'#B8B8D0', Fairy:'#EE99AC', Typeless:'#9CA3AF',
}
export const splitList = s => s ? s.split(',').map(x => x.trim()).filter(Boolean) : []

export const fmtSign = v => (Number(v) >= 0 ? `+${v}` : `${v}`)
export const natureHasEffect = n => n && n.nature_effect_increase && n.nature_effect_increase !== '-'

export const STAT_FIELDS = [
  { key: 'dex', label: 'DEX', name: 'Dexterity',    desc: 'Agilidad, reflejos, equilibrio, sigilo, precisión, coordinación y reacción ante peligro.' },
  { key: 'str', label: 'STR', name: 'Strength',     desc: 'Fuerza física, cargar peso, empujar, trepar con fuerza, sujetar, romper objetos y usar fuerza bruta.' },
  { key: 'con', label: 'CON', name: 'Constitution', desc: 'Salud, resistencia física, aguante, veneno, cansancio, clima extremo y Hit Points.' },
  { key: 'int', label: 'INT', name: 'Intelligence', desc: 'Memoria, lógica, estudio, análisis, tecnología, investigación y conocimiento técnico.' },
  { key: 'wis', label: 'WIS', name: 'Wisdom',       desc: 'Percepción, intuición, instinto, supervivencia, lectura de intenciones y conexión con el entorno.' },
  { key: 'cha', label: 'CHA', name: 'Charisma',     desc: 'Presencia, liderazgo, encanto, confianza, intimidación, persuasión, actuación y vínculos sociales.' },
]
export const fmtMod = m => (m >= 0 ? `+${m}` : `${m}`)
export const PROF = 2 // bono de competencia del Pokémon (nivel 1)
