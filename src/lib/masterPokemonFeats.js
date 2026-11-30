// Reglas de los feats de los Pokémon del DM: qué elige cada bono (stat, terreno, elemento, habilidad) y cómo se muestran.
// Salió de MasterPokemonFeats.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


const STAT_KEYS = ['dex', 'str', 'con', 'int', 'wis', 'cha']
export const statLabel = k => k.toUpperCase()
export const lower = s => (s ?? '').toLowerCase()

// Analizadores (mismo criterio que la herramienta lápiz), acotados a los feats Pokemon
export function analyzeStat(b) {
  if (lower(b.type) !== 'stat') return null
  const llave = lower(b.llave).trim()
  const value = parseInt(b.valor, 10) || 0
  // Regla 4: 'any' deja elegir entre las seis. Antes devolvía null y un feat
  // como Gifted no ofrecía ninguna elección.
  if (llave === 'any') return { mode: 'choose', options: STAT_KEYS, value }
  if (/\s+or\s+/i.test(llave)) {
    const options = llave.split(/\s+or\s+/i).map(s => s.trim()).filter(s => STAT_KEYS.includes(s))
    return { mode: 'choose', options, value }
  }
  if (STAT_KEYS.includes(llave)) return { mode: 'fixed', llave, value }
  return null
}

// Regla 6: el bono de ataque solo vale en un terreno, que elige el jugador.
export const TERRENOS = ['Coastal', 'Swamp', 'Forest', 'Arctic', 'Desert', 'Grassland', 'Hill', 'Mountain', 'Underwater']
export function analyzeTerrain(b) {
  if (lower(b.type) !== 'attack' || lower(b.llave).trim() !== 'attack_roll') return null
  return { mode: 'choose', value: parseInt(b.valor, 10) || 0 }
}

// Bono de terreno del entrenador: el catálogo trae las opciones en el valor,
// separadas por coma, y el jugador escoge una. No se confunde con el de arriba:
// aquel es de tipo 'attack' sobre las tiradas del Pokémon, este es su propio
// tipo y lo que se elige es el terreno del rasgo.
export function analyzeTerrainSelect(b) {
  if (lower(b.type).trim() !== 'terrain') return null
  const vistos = new Set()
  const options = []
  for (const t of String(b.valor || '').split(',')) {
    const limpio = t.trim()
    if (!limpio || vistos.has(limpio.toLowerCase())) continue
    vistos.add(limpio.toLowerCase())
    options.push(limpio)
  }
  return options.length ? { options } : null
}

// Bono de elemento: el jugador elige un tipo de Pokémon. Las opciones salen de
// la tabla pokemon_types, no de una lista escrita aquí, para que no haya dos
// vocabularios para lo mismo.
export function analyzeElement(b) {
  return lower(b.type).trim() === 'element' ? { mode: 'choose' } : null
}

// Regla 3: sube el tope de movimientos y, de paso, se aprende uno del learnset.
export function analyzeKnownMoves(b) {
  if (lower(b.type) !== 'known_moves') return null
  return { mode: 'choose', value: parseInt(b.valor, 10) || 0 }
}

// Regla 5: cambia la pasiva actual por la oculta. Solo hay que elegir cuando la
// especie tiene más de una oculta (el caso de Squawkabilly).
export function analyzeAbility(b) {
  if (lower(b.type) !== 'ability' || lower(b.llave).trim() !== 'hidden_ability') return null
  return { mode: 'choose' }
}
export function analyzeSkill(b) {
  if (lower(b.type) !== 'skill') return null
  const kind = lower(b.valor)
  if (kind !== 'prof' && kind !== 'expert') return null
  if (lower(b.llave).trim() === 'any') {
    // Regla 3.1: excluir los skills listados en feats_bonus_limit (separados por 'and')
    const excluded = new Set((b.limit || '').split(/\s+and\s+/i).map(s => s.trim().toLowerCase()).filter(Boolean))
    return { mode: 'choose', kind, excluded }
  }
  return { mode: 'fixed', kind, llave: b.llave }
}
const perLvlNum = (v) => { const m = /(\d+)\s*per\s*l/i.exec(v || ''); return m ? Number(m[1]) : null }

// Regla 3.2: healing 'N per lvl' → N × nivel (solo para mostrar; se persiste crudo)
export const displayBonos = (bonos, level) => (bonos || []).map(b => {
  if (lower(b.type) === 'healing') { const n = perLvlNum(b.value); if (n != null) return { ...b, value: String(n * level) } }
  return b
})

// Bonos "reales" del feat (los que se persisten); ignora los portadores de prerequisito
export const bonusList = (feat) => (feat.feat_bonuses || []).filter(b => (b.type || '').trim())

// Bonos "preview" para el badge del listado (elección sin resolver → muestra opciones)
export function previewBonos(feat) {
  return bonusList(feat).map(b => {
    const st = analyzeStat(b); const sk = analyzeSkill(b)
    if (st) return { type: 'stat', llave: st.mode === 'fixed' ? st.llave : b.llave, value: String(st.value) }
    if (sk) return { type: 'skill', llave: sk.mode === 'fixed' ? sk.llave : 'any', value: sk.kind }
    return { type: b.type, llave: b.llave, value: b.valor }
  })
}
