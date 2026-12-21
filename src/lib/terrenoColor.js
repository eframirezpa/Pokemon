// Color por terreno; el que no esté aquí cae en gris. Solo es visual.
const COLORES = {
  coastal: '#38bdf8', coast: '#38bdf8', swamp: '#4d7c0f', forest: '#15803d',
  arctic: '#7dd3fc', desert: '#d97706', grassland: '#65a30d', hill: '#a16207',
  mountain: '#78716c', cave: '#57534e', tundra: '#94a3b8', underwater: '#1d4ed8',
}
export const colorTerreno = (t) => COLORES[String(t || '').toLowerCase()] || '#6b7280'
