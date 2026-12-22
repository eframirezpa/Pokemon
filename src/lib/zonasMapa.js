// Zonas que duran: un movimiento de área con duración (Hail, Smog, Electric Terrain…) usado con la
// iniciativa en marcha deja su área pintada en el mapa hasta que se le acaban las rondas.
// Se guarda como un efecto más de la mesa (lib/efectos.js): toda la geometría va en su `objetivo_clave`,
// así caduca con las rondas, se limpia al acabar el combate y llega a todos sin tabla nueva.
//   zona:<mapa>:<forma>:<casillas>:<col>,<fila>,<lado>:<dir>:<cuadro>:<tipo>
import { casillasDeArea, seSolapan } from './mapa.js'
import { rondasDeDuracion } from './efectos.js'
import { tieneDano, esCuracion, dadosPorNivel, parseDados } from './danoMove.js'
import { estadoDeMovimiento } from './estadoMovimiento.js'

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
export function claveZona(mapaId, area, tipo = null, datos = null) {
  if (mapaId == null || !area?.origen || !LETRA[area.forma]) return null
  const o = area.origen, d = area.dir
  const dir = !d ? '-' : d.col != null ? `${d.col},${d.fila}` : `${d.dx},${d.dy}`
  const base = `zona:${mapaId}:${LETRA[area.forma]}:${Math.floor(area.casillas) || 0}:${o.col},${o.fila},${o.lado || 1}:${dir}:${area.cuadro ? 1 : 0}:${tipo || ''}`
  // Con qué se resuelve después (DC, «Move», nivel y STAB de quien la lanzó, y de qué bando es): si no cabe, va sin eso
  const n = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.trunc(Number(v)) : '')
  const cola = datos ? `:${n(datos.dc)}.${n(datos.mod)}.${n(datos.nivel)}.${n(datos.stab)}.${datos.bando === 'd' || datos.bando === 'j' ? datos.bando : ''}` : ''
  return (base + cola).length <= 60 ? base + cola : base
}

/** Al revés: { mapa, area, tipo } o null si la clave no es de una zona */
export function leerZona(clave) {
  const p = String(clave || '').split(':')
  if (p[0] !== 'zona' || p.length < 8 || !FORMAS[p[2]]) return null
  const forma = FORMAS[p[2]]
  const [col, fila, lado] = p[4].split(',').map(Number)
  const d = p[5] === '-' ? null : p[5].split(',').map(Number)
  if (![col, fila].every(Number.isFinite) || (d && !d.every(Number.isFinite))) return null
  const x = (p[8] || '').split('.')
  const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v))
  return {
    mapa: p[1], tipo: p[7] || null,
    datos: { dc: num(x[0]), mod: num(x[1]), nivel: num(x[2]), stab: num(x[3]), bando: x[4] === 'd' || x[4] === 'j' ? x[4] : null },
    area: { forma, casillas: Number(p[3]) || 0, origen: { col, fila, lado: lado || 1 }, dir: !d ? null : forma === 'punto' ? { col: d[0], fila: d[1] } : { dx: d[0], dy: d[1] }, cuadro: p[6] === '1' },
  }
}

/** De los efectos de la mesa, las zonas de ese mapa: [{ id, nombre, descripcion, origenNombre, area, tipo, efecto }] */
export function zonasDeEfectos(efectos, mapaId) {
  const out = []
  for (const e of efectos || []) {
    const z = leerZona(e?.objetivo_clave)
    if (!z || String(z.mapa) !== String(mapaId)) continue
    out.push({ id: e.id_efecto, nombre: e.efecto_nombre, descripcion: e.efecto_descripcion || null, origenNombre: e.origen_nombre || null, area: z.area, tipo: z.tipo, datos: z.datos, efecto: e })
  }
  return out
}

/** Las casillas de la zona en un mapa de cols × filas */
export const casillasDeZona = (zona, cols, filas) => casillasDeArea({ ...zona.area, cols, filas })

/** ¿Pisa la zona una ficha en { col, fila } de ese lado? (`casillas`: las de casillasDeZona) */
export const pisaZona = (casillas, token, lado = 1) => !!token && casillas.some(c => seSolapan(c, { col: token.col, fila: token.fila, lado }))

const TIPOS = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy']
const ENTRA = /\benters?\b/i
const INICIO = /\b(?:starts?|begins?) (?:its|their|his|her|a) turns?\b|\b(?:beginning|start) of (?:its|their) turns?\b/i
const FIN = /\bends? (?:its|it|their) turns?\b|\bat the end of (?:its|their) turns?\b/i

/**
 * Qué hace la zona mientras dura, leído del movimiento (basta con { move_name, move_description } para `cuando`,
 * `quienes` y `salvo`; `resolver` necesita el movimiento entero):
 *   cuando   — { entra, inicio, fin }: al entrar, al empezar el turno dentro, al terminarlo dentro. Sin ninguno, la zona solo se pinta.
 *   quienes  — 'enemigos' | 'aliados' | 'todos' (respecto a quien la lanzó)
 *   salvo    — tipos a los que no les hace nada («non ice-type creature») → ['Ice']
 *   resolver — null (solo recordatorio) | { salvacion, dano, dados?, mitadNivel?, nota? }
 */
export function reglaDeZona(move) {
  const d = String(move?.move_description || '').replace(/\s+/g, ' ')
  const nombre = String(move?.move_name || '').trim().toLowerCase()
  const cuando = { entra: ENTRA.test(d), inicio: INICIO.test(d), fin: FIN.test(d) }
  const quienes = /\benemy creatures?\b/i.test(d) ? 'enemigos' : /\b(?:allied creatures?|any ally|all allies)\b/i.test(d) ? 'aliados' : 'todos'
  const non = /\bnon[- ]((?:[a-z]+-?,? (?:or )?)*[a-z]+)-type\b/i.exec(d)
  const salvo = non ? TIPOS.filter(t => new RegExp(`\\b${t}\\b`, 'i').test(non[1])).map(t => t[0].toUpperCase() + t.slice(1)) : []
  let resolver = null
  const attr = String(move?.move_save_attribute || '').trim()
  const entero = !!move && 'move_has_damage' in move
  const dados = () => { const x = parseDados(dadosPorNivel(move, 1)); return x.tipo === 'dados' || x.tipo === 'fijo' }
  if (!cuando.entra && !cuando.inicio && !cuando.fin) resolver = null
  else if (/\bhalf your level\b/i.test(d)) resolver = { salvacion: false, dano: true, mitadNivel: true }
  // Grassy Terrain: cada quien recupera su propia proficiencia
  else if (/\bheal for an amount of hit points equal to their proficiency bonus\b/i.test(d)) resolver = { cura: true, prof: true }
  else if (entero && esCuracion(move)) resolver = tieneDano(move) && dados() ? { cura: true, quitaEstados: /\bcured of\b/i.test(d) } : null
  // Syrup Bomb: el daño es solo el del estallido; después, DEX o Derribado
  else if (nombre === 'syrup bomb') resolver = { salvacion: true, dano: false, estado: { estado: 'derribado', auto: true } }
  // Poison Gas: el daño entra siempre; la salvación es solo para no quedar envenenado
  else if (nombre === 'poison gas') resolver = { salvacion: true, dano: true, danoSiempre: true }
  else if (entero) {
    if (attr) resolver = !tieneDano(move) ? { salvacion: true, dano: false } : dados() ? { salvacion: true, dano: true } : null
    else if (tieneDano(move) && dados()) resolver = { salvacion: false, dano: true }
  }
  // El estado al fallar la salvación (Quemado, Paralizado…); «si falla por 5 o más» lleva su margen
  if (resolver?.salvacion && !resolver.estado) {
    const e = estadoDeMovimiento(move)
    if (e?.auto) resolver.estado = { estado: e.estado, auto: true }
    else if (e && /\bfail (?:this save |the save )?by 5 or more\b/i.test(d) && !/asleep|sleep/i.test(e.estado)) resolver.estado = { estado: e.estado, auto: true, margen: 5 }
  }
  // Springtide Storm: quien falla ataca con desventaja hasta el final de su siguiente turno (queda como efecto sobre él)
  if (resolver?.salvacion && /\bdisadvantage on all attack rolls it makes until the end of its next turn\b/i.test(d)) resolver.efecto = 'desventajaAtaques'
  return { cuando, quienes, salvo, resolver }
}

/** Los dados de la zona para LoteArea: { dano, dados } */
export function loteDeZona(move, regla, nivel) {
  const r = regla?.resolver
  if (!r) return null
  if (!r.dano) return { dano: false }
  if (r.mitadNivel) return { dano: true, dados: { tipo: 'fijo', valor: Math.ceil((Number(nivel) || 1) / 2) } }
  const dados = parseDados(dadosPorNivel(move, nivel))
  return dados.tipo === 'dados' || dados.tipo === 'fijo' ? { dano: true, dados } : null
}

/** ¿Le toca a esa ficha? `bandoFicha`: 'd' (lo del DM) | 'j' (jugadores) · `tipos`: los suyos si se saben */
export function zonaAfecta(regla, bandoZona, bandoFicha, tipos = []) {
  if (regla.quienes !== 'todos' && bandoZona && bandoFicha) {
    if (regla.quienes === 'enemigos' && bandoZona === bandoFicha) return false
    if (regla.quienes === 'aliados' && bandoZona !== bandoFicha) return false
  }
  const mios = (tipos || []).filter(Boolean).map(t => String(t).toLowerCase())
  return !regla.salvo.some(t => mios.includes(t.toLowerCase()))
}

/** Las tormentas: «When used during the rain, creatures have disadvantage on the save» → el motivo, o null */
export const desventajaPorLluvia = (move, clima) => (clima === 'lluvia' && /\bduring the rain, creatures have disadvantage on the save\b/i.test(String(move?.move_description || '').replace(/\s+/g, ' ')) ? 'Lluvia' : null)
