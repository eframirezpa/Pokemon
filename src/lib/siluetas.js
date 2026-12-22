// Siluetas genéricas para lo que el DM tiene oculto. La silueta del sprite real
// delataba la especie; estas son siempre las mismas y no se parecen a ninguna.
export const TOTAL_SILUETAS = 4

/** Número estable a partir de un texto (FNV-1a con mezcla final). */
export const semilla = (texto) => {
  let h = 2166136261
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

/** Un NPC misterioso (oculto) no es una criatura: lleva el signo de interrogación amarillo */
export const SILUETA_NPC = '/siluetas/npc.svg'

/** La silueta de una criatura oculta: la misma en toda la mesa y toda la sesión. */
export const siluetaDe = (clave) => `/siluetas/${1 + (semilla(clave ?? 'x') % TOTAL_SILUETAS)}.svg`
