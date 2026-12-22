// Hasta dónde llega un ataque, leído de los textos de la base
// (`move_range` de los movimientos, `weapon_type_range` de las armas).
//
// Alcance: { tipo, ft?, forma? }
//   'melee'     → cuerpo a cuerpo, hasta `ft` (5, o más si el texto da un alcance)
//   'distancia' → a un objetivo hasta `ft`
//   'propio'    → sobre uno mismo
//   'area'      → sale de uno mismo: `forma` 'radio' | 'cono' | 'linea', de `ft`
//   'libre'     → no se sabe o depende («Varies»): no se comprueba nada

const pies = (s) => { const m = /(\d+)\s*f/i.exec(s); return m ? Number(m[1]) : null }
const FORMAS = { radius: 'radio', cone: 'cono', line: 'linea' }

import { esStruggle } from './danoMove.js'

export function leerAlcance(texto) {
  const t = String(texto ?? '').trim().toLowerCase()
  if (!t || t === 'varies') return { tipo: 'libre' }
  // «Self (20ft radius)», «Self (80ft line)», «Self (100f radius)»
  const area = /^self\s*\(\s*(\d+)\s*f?t?\s*(radius|cone|line)\s*\)$/.exec(t)
  if (area) return { tipo: 'area', forma: FORMAS[area[2]], ft: Number(area[1]) }
  if (t === 'self') return { tipo: 'propio' }
  // «40ft line»: sale de uno mismo aunque no diga «Self»
  const suelta = /^(\d+)\s*ft\s*(radius|cone|line)$/.exec(t)
  if (suelta) return { tipo: 'area', forma: FORMAS[suelta[2]], ft: Number(suelta[1]) }
  // «Melee (15ft reach)»
  const reach = /^melee\s*\(\s*(\d+)\s*ft\s*reach\s*\)$/.exec(t)
  if (reach) return { tipo: 'melee', ft: Number(reach[1]) }
  if (t === 'melee') return { tipo: 'melee', ft: 5 }
  // «Melee/20ft», «30ft, self»: a distancia hasta lo que diga (cuerpo a cuerpo o uno mismo también valen)
  const ft = pies(t)
  if (ft != null && /^(melee\s*\/\s*)?\d+\s*ft(\s*,\s*self)?$/.test(t)) return { tipo: 'distancia', ft }
  return { tipo: 'libre' }
}

/** El alcance de un arma del entrenador (null = sin arma: el puño) */
export function alcanceDeArma(arma) {
  if (!arma) return { tipo: 'melee', ft: 5 }
  // «20/60»: normal / largo. Se deja lanzar hasta el largo
  const m = /(\d+)\s*\/\s*(\d+)/.exec(String(arma.weapon_type_range ?? ''))
  const largo = m ? Number(m[2]) : pies(String(arma.weapon_type_range ?? ''))
  const reach = [1, 2, 3, 4, 5, 6].some(i => /reach/i.test(String(arma[`weapon_type_property_${i}`] ?? '')))
  const cuerpo = reach ? 10 : 5
  // `normal`: hasta ahí se tira sin problema; de ahí al largo, con desventaja
  const normal = m ? Number(m[1]) : null
  if (Number(arma.weapon_type_is_ranged) === 1) return largo ? { tipo: 'distancia', ft: largo, normal } : { tipo: 'libre' }
  return largo ? { tipo: 'distancia', ft: Math.max(cuerpo, largo), normal: normal != null ? Math.max(cuerpo, normal) : null } : { tipo: 'melee', ft: cuerpo }
}

const NUMEROS = { two: 2, three: 3, four: 4, five: 5 }

/**
 * A cuántos alcanza un movimiento, leído de su alcance y de su descripción:
 *   { tipo: 'area', forma: 'radio' | 'cono' | 'linea', ft }      → sale de uno mismo
 *   { tipo: 'area', forma: 'punto', ft, alcance, cuadro? }       → cae en un punto a `alcance` pies o menos y cubre
 *                                                                  `ft` a la redonda (`cuadro`: un cubo, no un círculo)
 *   { tipo: 'varios', max }                                      → «up to two creatures»: se eligen uno por uno
 *   null                                                         → un solo objetivo
 * «40 foot circle» es el diámetro (así se juega en la mesa); «radius» y «within N feet of that point», el radio.
 */
export function objetivosDeMovimiento(m) {
  const al = leerAlcance(rangoDe(m))
  if (al.tipo === 'area') return al
  // (los textos de la base traen saltos de línea y guiones en medio de las frases)
  const d = String(m?.move_description ?? '').toLowerCase().replace(/[-‐‑–]/g, ' ').replace(/\s+/g, ' ')
  const N = '(\\d+)\\s*(?:foot|feet|ft)\\.?'
  const num = (re) => { const r = new RegExp(re).exec(d); return r ? Number(r[1]) : null }
  if (al.tipo === 'distancia' && /\bpoint\b/.test(d)) {
    const radio = num(`${N}\\s*radius`) ?? num(`within\\s*${N}\\s*of (?:that|the) point`)
    if (radio) return { tipo: 'area', forma: 'punto', ft: radio, alcance: al.ft }
    const circulo = num(`${N}\\s*circle`)
    if (circulo) return { tipo: 'area', forma: 'punto', ft: Math.max(5, Math.floor(circulo / 2)), alcance: al.ft }
    const cubo = num(`${N}\\s*cube`)
    if (cubo) return { tipo: 'area', forma: 'punto', ft: Math.max(5, Math.floor(cubo / 2)), alcance: al.ft, cuadro: true }
  }
  // «All creatures within melee range» (Rapid Spin) y «all creatures in range» (Snore): a la redonda
  if (al.tipo === 'melee' && /(all|any|each) creatures? within melee range/.test(d)) return { tipo: 'area', forma: 'radio', ft: al.ft }
  if (al.tipo === 'distancia' && /all creatures (?:with)?in range/.test(d)) return { tipo: 'area', forma: 'radio', ft: al.ft }
  if (al.tipo === 'distancia') {
    // Dragon Ascent: cae sobre uno y alcanza a quien esté a N pies de él → un punto con ese radio
    const junto = num(`creatures? within\\s*${N}\\s*of the target`)
    if (junto) return { tipo: 'area', forma: 'punto', ft: junto, alcance: al.ft }
    // Glacial Lance: lo que haya en la recta entre uno y el objetivo → una línea de todo el alcance
    if (/straight line path between you and the target/.test(d)) return { tipo: 'area', forma: 'linea', ft: al.ft }
    // Sing: «creatures within 30 feet of you»
    const alrededor = num(`creatures within\\s*${N}\\s*of you\\b`)
    if (alrededor) return { tipo: 'area', forma: 'radio', ft: alrededor }
  }
  // Terrain Pulse: el alcance «varía»; sin terreno especial es «Self (30ft radius)», escrito en el texto
  if (al.tipo === 'libre') {
    const propio = num(`self \\(\\s*${N}\\s*radius\\s*\\)`)
    if (propio) return { tipo: 'area', forma: 'radio', ft: propio }
  }
  const varios = /up to (two|three|four|five|\d+) (?:creatures|targets)/.exec(d)
    // Swift, Hyperspace Fury, Origin Pulse, Precipice Blades: «two projectiles», «three beams», «three ranged attack rolls»
    || (al.tipo === 'distancia' && /\b(two|three|four|five) (?:projectiles|balls|beams|ranged attack rolls)\b/.exec(d))
  if (varios) { const max = NUMEROS[varios[1]] || Number(varios[1]); if (max > 1) return { tipo: 'varios', max } }
  return null
}

/** ¿Se comprueba contra la distancia a un objetivo? */
export const tieneTope = (a) => !!a && (a.tipo === 'melee' || a.tipo === 'distancia') && a.ft > 0

// ── El puente con el tablero ──
// Quien tenga un tablero a la vista se apunta aquí; sin él todo responde
// «sin datos» y los ataques siguen como siempre.
let tablero = null
export const ponerTablero = (t) => { tablero = t }
export const quitarTablero = (t) => { if (tablero === t) tablero = null }

/**
 * Por qué `con` ('pokemon' | 'trainer', o { campo: uid } en lo del DM) no puede
 * atacar a `objetivo` con ese alcance: un texto, o null si llega (o no se sabe).
 * Sin tope de alcance igual se pregunta: un muro en medio tampoco deja.
 */
export const vetoDeAlcance = (con, objetivo, alcance) =>
  (tablero && objetivo ? tablero.veto(con, objetivo, tieneTope(alcance) ? alcance : null) : null)

/** Motivo de desventaja por distancia (más allá del alcance normal del arma), o null */
export const desventajaDeAlcance = (con, objetivo, alcance) =>
  (tablero?.lejos && objetivo && tieneTope(alcance) && alcance.normal > 0 && alcance.normal < alcance.ft ? tablero.lejos(con, objetivo, alcance) : null)

/** Motivo de desventaja por cobertura: el objetivo está en hierba alta, humo… y el ataque es a distancia. O null */
export const desventajaDeCobertura = (objetivo, alcance) =>
  (tablero?.cubierto && objetivo && alcance?.tipo === 'distancia' ? tablero.cubierto(objetivo) : null)

/** De una lista de objetivos, los que se ven en el tablero (sin tablero, todos): lo que está bajo la niebla no se ataca */
export const soloALaVista = (lista) => (tablero?.ve ? (lista || []).filter(o => tablero.ve(o)) : lista || [])

/** DM: ¿ese objetivo quedó dentro del área que apuntó? (`cubiertos`: lo que devolvió apuntarArea) */
export const enAreaApuntada = (o, cubiertos) => (tablero?.enArea && cubiertos ? tablero.enArea(o, cubiertos) : true)

/** Apuntar un ataque de área en el tablero: promesa con { objetivos, otros } o null si se cancela; undefined si no hay tablero */
export const apuntarArea = (con, alcance, titulo) =>
  (tablero && alcance?.tipo === 'area' ? tablero.apuntar(con, alcance, titulo) : undefined)

/**
 * Remate de un ataque de área: ya con todo calculado, la ráfaga de animaciones por toda el área que se apuntó
 * y la marca del tamaño del área, en todas las pantallas. `tipo`: el del movimiento. Sin área apuntada no hace nada.
 * `zona`: { move, quien } — si el movimiento dura y hay iniciativa, su área se queda pintada (lib/zonasMapa.js).
 */
export const rematarArea = (tipo, zona = null) => { tablero?.rematar?.(tipo, zona) }

/** ¿Hay un tablero a la vista? */
export const hayTablero = () => !!tablero

/** ¿`con` ('pokemon' | 'trainer' | { campo: uid }) tiene ficha puesta en el tablero? */
export const enTablero = (con) => !!tablero?.puesto?.(con)

/**
 * Remate de un ataque a varios objetivos sin área («hasta dos criaturas», tres rayos…): con todo ya calculado,
 * un tiro a cada uno a la vez. `claves`: las de las figuras golpeadas (lib/efectos.js).
 */
export const rematarVarios = (con, claves, tipo) => { tablero?.rematarVarios?.(con, claves, tipo) }

/** ¿Es `o` (un objetivo de useObjetivosDm) la ficha { tipo: 'personaje' | 'pokemon', ref } del mapa? */
export const esObjetivoDe = (o, ficha) => !!o && !!ficha && (ficha.tipo === 'pokemon'
  ? o.tipo === 'pokemon' && String(o.id_personaje_pokemon) === String(ficha.ref)
  : o.tipo === 'trainer' && String(o.id_personaje) === String(ficha.ref))

/** El alcance escrito de un movimiento. Struggle no lo trae en la tabla, pero es cuerpo a cuerpo. */
export const rangoDe = (m) => (esStruggle(m) ? 'Melee' : m?.move_range ?? null)
/** ¿Es cuerpo a cuerpo? (lo único que vale en un ataque de oportunidad) */
export const esMelee = (m) => String(rangoDe(m) || '').trim().toLowerCase() === 'melee'
