// Reglas de los bonos de feats al editar el personaje.
// Salió de EditarPersonajeModal.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const lower = s => (s ?? '').toLowerCase()

const STAT_KEYS = ['dex', 'str', 'con', 'int', 'wis', 'cha']
export const statLabel = k => k.toUpperCase()

// Analiza un feat_bonus de tipo 'stat' (misma lógica que el backend)
export function analyzeStatBonus(b) {
  if (lower(b.type) !== 'stat') return null
  const llave = lower(b.llave).trim()
  const valor = (b.valor || '').trim()
  if (llave === 'any') {
    if (/or/i.test(valor)) {
      const patterns = valor.split(/or/i)
        .map(p => p.trim().split(',').map(n => parseInt(n, 10)).filter(n => !isNaN(n)).sort((a, c) => c - a))
        .filter(p => p.length)
      const total  = patterns[0] ? patterns[0].reduce((a, c) => a + c, 0) : 0
      const maxPer = patterns.length ? Math.max(...patterns.flat()) : 0
      return { mode: 'distribute', options: STAT_KEYS, patterns, total, maxPer, raw: valor }
    }
    return { mode: 'single', options: STAT_KEYS, value: parseInt(valor, 10) || 0 }
  }
  if (/or/i.test(llave)) {
    const options = llave.split(/or/i).map(s => s.trim()).filter(s => STAT_KEYS.includes(s))
    return { mode: 'single', options, value: parseInt(valor, 10) || 0 }
  }
  if (STAT_KEYS.includes(llave)) return { mode: 'fixed', llave, value: parseInt(valor, 10) || 0 }
  return null
}
const matchesPattern = (values, patterns) => {
  const chosen = values.filter(v => v > 0).sort((a, c) => c - a)
  return patterns.some(p => p.length === chosen.length && p.every((v, i) => v === chosen[i]))
}
// ¿La elección de un bono stat (índice i) está completa y es válida?
export const bonusResolved = (st, picks) => {
  if (!st || st.mode === 'fixed') return true
  const list = picks || []
  if (st.mode === 'single') return list.length === 1 && st.options.includes(list[0].llave) && list[0].value === st.value
  return matchesPattern(list.map(p => p.value), st.patterns)
}

// Analiza un feat_bonus de tipo 'skill' (misma lógica que el backend)
export function analyzeSkillBonus(b) {
  if (lower(b.type) !== 'skill') return null
  const kind = lower(b.valor)
  if (kind !== 'prof' && kind !== 'expert') return null
  return { mode: lower(b.llave).trim() === 'any' ? 'choose' : 'fixed', kind }
}

// Analiza un feat_bonus de tipo 'armor prof' (misma lógica que el backend)
export function analyzeArmorProfBonus(b) {
  if (lower(b.type).trim() !== 'armor prof') return null
  const llave = (b.llave || '').trim()
  if (/\s+or\s+/i.test(llave))  return { mode: 'or',  options: llave.split(/\s+or\s+/i).map(s => s.trim()).filter(Boolean) }
  if (/\s+and\s+/i.test(llave)) return { mode: 'and', items:   llave.split(/\s+and\s+/i).map(s => s.trim()).filter(Boolean) }
  return { mode: 'direct', items: [llave] }
}

// Analiza un feat_bonus de tipo 'text'. valor = cantidad de cajas a capturar.
export function analyzeTextBonus(b) {
  if (lower(b.type).trim() !== 'text') return null
  return { count: Math.max(1, parseInt(b.valor, 10) || 1), llave: b.llave || '' }
}

/* Confirmación de agregado (irreversible) + selección de stats/skills/armadura para bonos que lo requieran */
// Bono de terreno: el catálogo trae las opciones en el valor, separadas por
// coma, y el jugador escoge una. Se quitan los repetidos porque el catálogo
// trae "Swamp" dos veces y saldría duplicado en el selector.
export function analyzeTerrainBonus(b) {
  if (String(b?.type || '').trim().toLowerCase() !== 'terrain') return null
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

// Feats que usan selector de armas en vez de cajas de texto → feat_id: ¿solo armas Martial?
export const WEAPON_FEATS = { 32: true, 48: false } // 32 Martial Weapon Training (solo Martial), 48 Weapon Master (todas)

/* Selector de armas (weapon_types): elige N armas. Si martialOnly, solo las de categoría "Martial".
   Los nombres elegidos se guardan igual que los textos (bono tipo 'text'). */
