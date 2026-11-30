/**
 * Progreso de experiencia de un Pokémon dentro de su nivel.
 *
 *   umbrales — Map nivel → experiencia total necesaria para llegar a él
 *              (tabla pokemon_experience_levels: nivel 1 = 0, 2 = 200…)
 *   → { pct, actual, desde, hasta, falta } o null si no hay datos.
 *     En el nivel máximo (sin umbral siguiente) pct = 100 y hasta = null.
 */
export function progresoXp(exp, nivel, umbrales) {
  if (!umbrales || !umbrales.size) return null
  const n = Number(nivel) || 1
  const actual = Math.max(0, Number(exp) || 0)
  const desde = umbrales.get(n) ?? 0
  const hasta = umbrales.get(n + 1) ?? null
  if (hasta == null || hasta <= desde) return { pct: 100, actual, desde, hasta: null, falta: 0 }
  const pct = Math.max(0, Math.min(100, ((actual - desde) / (hasta - desde)) * 100))
  return { pct, actual, desde, hasta, falta: Math.max(0, hasta - actual) }
}
