// Tipos de item con su color. Los comparten el catálogo de items, su panel de
// detalle y la mochila.
//
// `value` es el item_type de la base de datos (lo que compara la lógica); el
// texto visible sale del namespace 'catalogo' (tiposItem.<clave>) en el idioma
// de la interfaz, con etiquetaTipoItem.
import i18next from 'i18next'

export const ITEM_TYPES = [
  { value: 'berry',        clave: 'berry',      bg: '#78C850' },
  { value: 'evolution',    clave: 'evolution',  bg: '#7038F8' },
  { value: 'held item',    clave: 'heldItem',   bg: '#6890F0' },
  { value: 'medicine',     clave: 'medicine',   bg: '#F85888' },
  { value: 'pokeball',     clave: 'pokeball',   bg: '#C03028' },
  { value: 'trainer gear', clave: 'gear',       bg: '#F08030' },
  { value: 'Proyectil',    clave: 'projectile', bg: '#F8D030' },
  { value: 'TM',           clave: 'tm',         bg: '#1FA2B0' },
]

export const tipoItem = (value) => ITEM_TYPES.find(t => t.value === value) ?? null

/** Texto del tipo en el idioma actual; el valor tal cual si no es uno conocido */
export const etiquetaTipoItem = (value) => {
  const t = tipoItem(value)
  return t ? i18next.t(`catalogo:tiposItem.${t.clave}`) : value
}
