// Datos de la ficha del entrenador.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const STATS = [
  ['STR', 'str'], ['DEX', 'dex'], ['CON', 'con'],
  ['INT', 'int'], ['WIS', 'wis'], ['CHA', 'cha'],
]
export const fmtMod = m => (m >= 0 ? `+${m}` : `${m}`)
export const FEAT_MEDIUM_ARMOR_MASTER = 33 // sube a +3 el tope del modificador de DEX en la armadura
