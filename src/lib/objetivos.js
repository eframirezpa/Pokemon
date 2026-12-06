import i18next from 'i18next'
// Objetivo de un ataque y lo que su tipo hace con el daño.
//
// El daño no se aplica solo (el DM decide con dados o narrativa): esto solo
// calcula y anuncia. Reglas de la mesa, las mismas de la ficha de tipos:
//   vulnerable → ×2 · resistente → ÷2 hacia abajo · inmune → 0
// No hay ×4: con doble tipo la relación ya viene combinada (typeEffect.js).
// Las armas del entrenador no pasan por aquí: no hay bonos elementales.

// Lo que no está en el campo (otro entrenador, uno mismo, algo narrativo)
export const OTRO_OBJETIVO = { clave: 'otro', tipo: 'otro', get nombre() { return i18next.t('reglas:objetivos.otroObjetivo') }, nombreChat: null }

const norm = (s) => String(s ?? '').trim().toLowerCase()

/** Relación de un tipo de ataque con { resist, vuln, immune } (de effectivenessBy*) */
export const relacionContra = (relaciones, tipoAtaque) => {
  const t = norm(tipoAtaque)
  if (!t || !relaciones) return 'neutral'
  if ((relaciones.immune || []).some(x => norm(x) === t)) return 'immune'
  if ((relaciones.vuln || []).some(x => norm(x) === t)) return 'vuln'
  if ((relaciones.resist || []).some(x => norm(x) === t)) return 'resist'
  return 'neutral'
}

export const danoTrasRelacion = (dano, rel) => {
  const d = Math.max(0, Number(dano) || 0)
  if (rel === 'immune') return 0
  if (rel === 'vuln') return d * 2
  if (rel === 'resist') return Math.floor(d / 2)
  return d
}

const PALABRA = {
  get vuln() { return i18next.t('reglas:objetivos.vulnerable') },
  get resist() { return i18next.t('reglas:objetivos.resistente') },
  get immune() { return i18next.t('reglas:objetivos.inmune') },
}
const CUENTA = { vuln: '×2', resist: '÷2', immune: '×0' }

export const etiquetaRelacion = (rel) => PALABRA[rel] || null
export const cuentaRelacion = (rel) => CUENTA[rel] || null

/** Línea del chat; null si es neutral (no hay nada que avisar) */
export const textoRelacion = (nombre, rel, tipoAtaque, dano) => {
  if (!PALABRA[rel]) return null
  const sujeto = String(nombre).charAt(0).toUpperCase() + String(nombre).slice(1)
  return i18next.t('reglas:objetivos.esAlAtaqueDe', { sujeto, v: PALABRA[rel], tipoAtaque, v2: danoTrasRelacion(dano, rel), dano, v3: CUENTA[rel] })
}

/** STAB: el movimiento es de alguno de los tipos del Pokémon */
export const aplicaStab = (tipoMovimiento, tiposPokemon = []) => {
  const t = norm(tipoMovimiento)
  return !!t && tiposPokemon.some(x => norm(x) === t)
}

/* Resistencia que no sale de los tipos sino de la ruta del entrenador (Type
   Master nv 9, Storing). Un tipo al que era vulnerable pasa a neutral ("it
   now takes the regular amount of damage"); uno neutral pasa a resistido; si
   ya lo resistía o era inmune, no cambia: las resistencias no se acumulan. */
export function conResistenciaExtra(eff, tipo) {
  const t = norm(tipo)
  if (!t || !eff) return eff
  const tiene = lista => (lista || []).some(x => norm(x) === t)
  if (tiene(eff.immune) || tiene(eff.resist)) return eff
  if (tiene(eff.vuln)) return { ...eff, vuln: eff.vuln.filter(x => norm(x) !== t) }
  return { ...eff, resist: [...(eff.resist || []), tipo] }
}
