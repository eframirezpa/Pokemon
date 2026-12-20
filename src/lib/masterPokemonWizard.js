// Datos y cuentas del asistente de Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const STRUGGLE_ID = 705
export const MAX_MOVES = 4          // movimientos aparte de Struggle
const TOPE_MOVES = 6                // techo de Extra Move, el mismo del back (lib/pokemon_feats.js)

/** Movimientos que puede saber según sus feats: 4, y uno más por cada Extra Move hasta 6. */
export const maxMovesDe = (feats = []) => Math.min(TOPE_MOVES, feats.reduce((n, f) =>
  n + (f.bonos || []).reduce((a, b) =>
    a + (String(b.type || '').toLowerCase().trim() === 'known_moves' ? parseInt(b.value, 10) || 0 : 0), 0), MAX_MOVES))
export const DEFAULT_BOND = 4       // Neutral
export const PROF = 2               // bono de competencia del Pokémon (nivel 1)

export const STAT_FIELDS = [['dex','DEX'], ['str','STR'], ['con','CON'], ['int','INT'], ['wis','WIS'], ['cha','CHA']]
export const splitList = s => s ? s.split(',').map(x => x.trim()).filter(Boolean) : []
export const fmtMod = m => (m >= 0 ? `+${m}` : `${m}`)
export const pick = arr => arr[Math.floor(Math.random() * arr.length)]

// Habilidades pasivas visibles (no ocultas) del Pokémon → ids
export const nonHiddenAbilities = (pk) => !pk ? [] : [
  !pk.pokemon_ability_1_is_hidden && pk.pokemon_ability_1,
  !pk.pokemon_ability_2_is_hidden && pk.pokemon_ability_2,
  !pk.pokemon_ability_3_is_hidden && pk.pokemon_ability_3,
  !pk.pokemon_ability_4_is_hidden && pk.pokemon_ability_4,
].filter(Boolean)

export const natureAdjOf = (n) => {
  const adj = {}
  if (n && n.nature_effect_increase && n.nature_effect_increase !== '-') {
    adj[n.nature_effect_increase.toLowerCase()] = (adj[n.nature_effect_increase.toLowerCase()] || 0) + (Number(n.nature_effect_increase_value) || 0)
    adj[n.nature_effect_decrease.toLowerCase()] = (adj[n.nature_effect_decrease.toLowerCase()] || 0) + (Number(n.nature_effect_decrease_value) || 0)
  }
  return adj
}

/* Popup de búsqueda genérico (habilidades / movimientos), paginado */
export const PAGE_SIZE = 20
export const generoCode = (g) => g === 'Male' ? 'M' : g === 'Female' ? 'F' : 'N'
// El score mostrado no supera 20, salvo nivel 20 que puede llegar a 22 (Peak Power)
export const capStat = (v, lvl) => Math.min(v, lvl >= 20 ? 22 : 20)
