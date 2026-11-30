// Climas de combate de poke5e (https://poke5e.app/rules/weather). Las claves
// son las que guarda el servidor (partida_clima).
export const CLIMAS = [
  {
    clave: 'sol', nombre: 'Sol intenso', icono: '☀️', color: '#f59e0b',
    reglas: ['Daño de tipo Fuego con ventaja.', 'Daño de tipo Agua con desventaja.'],
  },
  {
    clave: 'lluvia', nombre: 'Lluvia', icono: '🌧️', color: '#3b82f6',
    reglas: ['Daño de tipo Agua con ventaja.', 'Daño de tipo Fuego con desventaja.'],
  },
  {
    clave: 'arena', nombre: 'Tormenta de arena', icono: '🌪️', color: '#b45309',
    reglas: ['Zona ligeramente oscurecida.', 'Los Pokémon de tipo Roca ganan +1 AC.',
      'Si la provocó un Pokémon: daño de Roca cada turno igual a la mitad de su nivel.'],
  },
  {
    clave: 'granizo', nombre: 'Granizo', icono: '🧊', color: '#7dd3fc',
    reglas: ['Si lo provocó un Pokémon: daño de Hielo cada turno igual a la mitad de su nivel.'],
  },
  {
    clave: 'nieve', nombre: 'Nieve', icono: '❄️', color: '#e0f2fe',
    reglas: ['Los Pokémon de tipo Hielo ganan +1 AC (más si la provocó un Pokémon).'],
  },
  {
    clave: 'niebla', nombre: 'Niebla', icono: '🌫️', color: '#9ca3af',
    reglas: ['Zona muy oscurecida.'],
  },
]

export const climaPorClave = (clave) => CLIMAS.find(c => c.clave === clave) || null

// ── Reglas que la app aplica sola ────────────────────────────────────────────
// (el resto de `reglas` de arriba sigue siendo un recordatorio para la mesa)

const TIPO_ES = { Fire: 'Fuego', Water: 'Agua', Rock: 'Roca', Ice: 'Hielo' }
const norm = (t) => String(t || '').trim().toLowerCase()

/**
 * Cómo se tira el DAÑO de un movimiento con este clima: 'ventaja' (dos
 * tiradas, la mayor), 'desventaja' (la menor) o null.
 *   sol:    Fuego con ventaja, Agua con desventaja
 *   lluvia: Agua con ventaja, Fuego con desventaja
 */
export const modoDanoPorClima = (clima, tipoMove) => {
  const t = norm(tipoMove)
  if (clima === 'sol') return t === 'fire' ? 'ventaja' : t === 'water' ? 'desventaja' : null
  if (clima === 'lluvia') return t === 'water' ? 'ventaja' : t === 'fire' ? 'desventaja' : null
  return null
}

/**
 * Junta el clima con Quemado (que ya obliga a usar la menor de dos tiradas):
 * ventaja y desventaja se anulan, como en las tiradas de d20.
 *   → { menorDeDos, mayorDeDos, nota }  (motivos en texto, o null)
 */
export const ajusteDanoClima = ({ clima, tipoMove, quemado = null, curacion = false }) => {
  if (curacion) return { menorDeDos: null, mayorDeDos: null, nota: null }
  const modo = modoDanoPorClima(clima, tipoMove)
  const nombre = climaPorClave(clima)?.nombre || null
  const tipo = TIPO_ES[tipoMove] || tipoMove
  if (modo === 'ventaja' && quemado) {
    return { menorDeDos: null, mayorDeDos: null, nota: `${nombre} le da ventaja al daño de ${tipo} y ${quemado} desventaja: se anulan, tira normal` }
  }
  if (modo === 'ventaja') return { menorDeDos: null, mayorDeDos: `${nombre}: daño de ${tipo} con ventaja`, nota: null }
  if (modo === 'desventaja') return { menorDeDos: quemado ? `${quemado} y ${nombre}` : `${nombre}: daño de ${tipo} con desventaja`, mayorDeDos: null, nota: null }
  return { menorDeDos: quemado, mayorDeDos: null, nota: null }
}

/** +1 de AC por el clima: Roca en tormenta de arena, Hielo en nieve. → { bono, motivo } */
export const bonoAcPorClima = (clima, tipos = []) => {
  const ts = (tipos || []).map(norm)
  if (clima === 'arena' && ts.includes('rock')) return { bono: 1, motivo: 'Roca en tormenta de arena: +1 AC' }
  if (clima === 'nieve' && ts.includes('ice')) return { bono: 1, motivo: 'Hielo en la nieve: +1 AC' }
  return { bono: 0, motivo: null }
}

/**
 * Daño del clima al final del turno de un Pokémon. Solo arena y granizo, y
 * solo si los provocó un Pokémon (meta.causante): la mitad de su nivel. No lo
 * sufren los Pokémon que comparten tipo con el causante (regla de la mesa).
 *   → { dano, tipo, texto } o null
 */
export const danoClimaFinTurno = (clima, meta, tipos = []) => {
  if (clima !== 'arena' && clima !== 'granizo') return null
  const c = meta?.causante
  const nivel = Number(c?.nivel) || 0
  if (!nivel) return null
  const propios = (tipos || []).map(norm).filter(Boolean)
  const delCausante = (c.tipos || []).map(norm).filter(Boolean)
  if (propios.some(t => delCausante.includes(t))) return null
  const dano = Math.max(1, Math.floor(nivel / 2))
  const tipo = clima === 'arena' ? 'Roca' : 'Hielo'
  const nombre = climaPorClave(clima)?.nombre || clima
  return { dano, tipo, texto: `${nombre}: ${dano} de daño de ${tipo}` }
}

/** ¿Este clima admite causante (daño por turno)? */
export const climaConCausante = (clima) => clima === 'arena' || clima === 'granizo'
