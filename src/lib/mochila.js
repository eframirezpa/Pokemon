// Datos y límites de la mochila.
// Salió de Mochila.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Los tipos y su texto salen de lib/tiposItem.js (uno solo para toda la app)
import { ITEM_TYPES, etiquetaTipoItem } from './tiposItem'
export { ITEM_TYPES }
export const clampQty = v => Math.min(MAX_ITEM_QTY, Math.max(MIN_ITEM_QTY, Math.floor(Number(v)) || MIN_ITEM_QTY))
export const typeBg = t => ITEM_TYPES.find(x => x.value === t)?.bg || '#9CA3AF'
export const typeLabel = t => etiquetaTipoItem(t)
export const MAX_POKEDOLLARS = 50000000        // máximo a agregar de una vez
export const MAX_POKEDOLLARS_TOTAL = 999999999 // máximo que se puede llegar a tener
export const MIN_ITEM_QTY = 1                  // mínimo por item al agregarlo
export const MAX_ITEM_QTY = 999                // máximo por item (tope del stack)
