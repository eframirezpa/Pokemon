// Zonas que duran: un movimiento de área con duración (Hail, Smog, Electric Terrain…) usado con la
// iniciativa en marcha deja su área pintada en el mapa hasta que se le acaban las rondas.
// Se guarda como un efecto más de la mesa (lib/efectos.js): toda la geometría va en su `objetivo_clave`,
// así caduca con las rondas, se limpia al acabar el combate y llega a todos sin tabla nueva.
//   zona:<mapa>:<forma>:<casillas>:<col>,<fila>,<lado>:<dir>:<cuadro>:<tipo>
import { casillasDeArea, seSolapan } from './mapa.js'
import { rondasDeDuracion } from './efectos.js'

const FORMAS = { r: 'radio', c: 'cono', l: 'linea', p: 'punto' }
const LETRA = Object.fromEntries(Object.entries(FORMAS).map(([k, v]) => [v, k]))

// El texto habla de lo que pasa DENTRO o al ENTRAR, no solo de a quién golpea al lanzarlo
const QUEDA = /\b(?:enters? the|starts? (?:its|their|a) turn|begins? (?:its|their|a) turn|begin their turn|ends? (?:its|their|a) turn|(?:in|inside|within|subject to) (?:the|this|that|the affected) (?:area|mist|cloud|gas|storm|fog|terrain|radius|circle)|creatures? in the area|inside the area)\b/i

/** ¿Deja zona? → sus rondas, o null. Los que se cargan un turno y sueltan el golpe al siguiente (Solar Beam) no. */
export function rondasDeZona(move) {
  const rondas = rondasDeDuracion(move?.move_duration)
  if (!rondas) return null
  const d = String(move?.move_description || '').replace(/\s+/g, ' ')
  if (/\bon your next turn\b/i.test(d)) return null
  return QUEDA.test(d) || /terrain$|room$/i.test(String(move?.move_name || '').trim()) ? rondas : null
}

/** El área (la de MapaSala: { forma, casillas, origen, dir, cuadro }) hecha clave de efecto (cabe en 60 letras) */
export function claveZona(mapaId, area, tipo = null) {
  if (mapaId == null || !area?.origen || !LETRA[area.forma]) return null
  const o = area.origen, d = area.dir
  const dir = !d ? '-' : d.col != null ? `${d.col},${d.fila}` : `${d.dx},${d.dy}`
  return `zona:${mapaId}:${LETRA[area.forma]}:${Math.floor(area.casillas) || 0}:${o.col},${o.fila},${o.lado || 1}:${dir}:${area.cuadro ? 1 : 0}:${tipo || ''}`
}

/** Al revés: { mapa, area, tipo } o null si la clave no es de una zona */
export function leerZona(clave) {
  const p = String(clave || '').split(':')
  if (p[0] !== 'zona' || p.length < 8 || !FORMAS[p[2]]) return null
  const forma = FORMAS[p[2]]
  const [col, fila, lado] = p[4].split(',').map(Number)
  const d = p[5] === '-' ? null : p[5].split(',').map(Number)
  if (![col, fila].every(Number.isFinite) || (d && !d.every(Number.isFinite))) return null
  return {
    mapa: p[1], tipo: p[7] || null,
    area: { forma, casillas: Number(p[3]) || 0, origen: { col, fila, lado: lado || 1 }, dir: !d ? null : forma === 'punto' ? { col: d[0], fila: d[1] } : { dx: d[0], dy: d[1] }, cuadro: p[6] === '1' },
  }
}

/** De los efectos de la mesa, las zonas de ese mapa: [{ id, nombre, descripcion, origenNombre, area, tipo, efecto }] */
export function zonasDeEfectos(efectos, mapaId) {
  const out = []
  for (const e of efectos || []) {
    const z = leerZona(e?.objetivo_clave)
    if (!z || String(z.mapa) !== String(mapaId)) continue
    out.push({ id: e.id_efecto, nombre: e.efecto_nombre, descripcion: e.efecto_descripcion || null, origenNombre: e.origen_nombre || null, area: z.area, tipo: z.tipo, efecto: e })
  }
  return out
}

/** Las casillas de la zona en un mapa de cols × filas */
export const casillasDeZona = (zona, cols, filas) => casillasDeArea({ ...zona.area, cols, filas })

/** ¿Pisa la zona una ficha en { col, fila } de ese lado? (`casillas`: las de casillasDeZona) */
export const pisaZona = (casillas, token, lado = 1) => !!token && casillas.some(c => seSolapan(c, { col: token.col, fila: token.fila, lado }))
