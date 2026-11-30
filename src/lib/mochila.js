// Datos y límites de la mochila.
// Salió de Mochila.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const ITEM_TYPES = [
  { value: 'berry',        label: 'Berry',           bg: '#78C850' },
  { value: 'evolution',    label: 'Evolución',       bg: '#7038F8' },
  { value: 'held item',    label: 'Objeto Equipado', bg: '#6890F0' },
  { value: 'medicine',     label: 'Medicina',        bg: '#F85888' },
  { value: 'pokeball',     label: 'Pokéball',        bg: '#C03028' },
  { value: 'trainer gear', label: 'Equipo',          bg: '#F08030' },
  { value: 'Proyectil',    label: 'Proyectil',       bg: '#F8D030' },
  { value: 'TM',           label: 'TM',              bg: '#1FA2B0' },
]
export const clampQty = v => Math.min(MAX_ITEM_QTY, Math.max(MIN_ITEM_QTY, Math.floor(Number(v)) || MIN_ITEM_QTY))
export const typeBg = t => ITEM_TYPES.find(x => x.value === t)?.bg || '#9CA3AF'
export const typeLabel = t => ITEM_TYPES.find(x => x.value === t)?.label || t
export const MAX_POKEDOLLARS = 50000000        // máximo a agregar de una vez
export const MAX_POKEDOLLARS_TOTAL = 999999999 // máximo que se puede llegar a tener
export const MIN_ITEM_QTY = 1                  // mínimo por item al agregarlo
export const MAX_ITEM_QTY = 999                // máximo por item (tope del stack)
