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

export function leerAlcance(texto) {
  const t = String(texto ?? '').trim().toLowerCase()
  if (!t || t === 'varies') return { tipo: 'libre' }
  // «Self (20ft radius)», «Self (80ft line)», «Self (100f radius)»
  const area = /^self\s*\(\s*(\d+)\s*f?t?\s*(radius|cone|line)\s*\)$/.exec(t)
  if (area) return { tipo: 'area', forma: FORMAS[area[2]], ft: Number(area[1]) }
  if (t === 'self') return { tipo: 'propio' }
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
  if (Number(arma.weapon_type_is_ranged) === 1) return largo ? { tipo: 'distancia', ft: largo } : { tipo: 'libre' }
  return largo ? { tipo: 'distancia', ft: Math.max(cuerpo, largo) } : { tipo: 'melee', ft: cuerpo }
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
 */
export const vetoDeAlcance = (con, objetivo, alcance) =>
  (tablero && objetivo && tieneTope(alcance) ? tablero.veto(con, objetivo, alcance) : null)

/** De una lista de objetivos, los que se ven en el tablero (sin tablero, todos): lo que está bajo la niebla no se ataca */
export const soloALaVista = (lista) => (tablero?.ve ? (lista || []).filter(o => tablero.ve(o)) : lista || [])

/** Apuntar un ataque de área en el tablero: promesa con { objetivos, otros } o null si se cancela; undefined si no hay tablero */
export const apuntarArea = (con, alcance, titulo) =>
  (tablero && alcance?.tipo === 'area' ? tablero.apuntar(con, alcance, titulo) : undefined)
