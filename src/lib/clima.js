import i18next from 'i18next'
// Climas de combate de poke5e (https://poke5e.app/rules/weather). Las claves
// son las que guarda el servidor (partida_clima).
export const CLIMAS = [
  {
    clave: 'sol', get nombre() { return i18next.t('reglas:clima.solIntenso') }, icono: '☀️', color: '#f59e0b',
    get reglas() { return [i18next.t('reglas:clima.danoDeTipoFuego'), i18next.t('reglas:clima.danoDeTipoAgua')] },
  },
  {
    clave: 'lluvia', get nombre() { return i18next.t('reglas:clima.lluvia') }, icono: '🌧️', color: '#3b82f6',
    get reglas() { return [i18next.t('reglas:clima.danoDeTipoAgua2'), i18next.t('reglas:clima.danoDeTipoFuego2')] },
  },
  {
    clave: 'arena', get nombre() { return i18next.t('reglas:clima.tormentaDeArena') }, icono: '🌪️', color: '#b45309',
    get reglas() { return [i18next.t('reglas:clima.zonaLigeramenteOscurecida'), i18next.t('reglas:clima.losPokemonDeTipo'),
      i18next.t('reglas:clima.siLaProvocoUn')] },
  },
  {
    clave: 'granizo', get nombre() { return i18next.t('reglas:clima.granizo') }, icono: '🧊', color: '#7dd3fc',
    get reglas() { return [i18next.t('reglas:clima.siLoProvocoUn')] },
  },
  {
    clave: 'nieve', get nombre() { return i18next.t('reglas:clima.nieve') }, icono: '❄️', color: '#e0f2fe',
    get reglas() { return [i18next.t('reglas:clima.losPokemonDeTipo2')] },
  },
  {
    clave: 'niebla', get nombre() { return i18next.t('reglas:clima.niebla') }, icono: '🌫️', color: '#9ca3af',
    get reglas() { return [i18next.t('reglas:clima.zonaMuyOscurecida')] },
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
    return { menorDeDos: null, mayorDeDos: null, nota: i18next.t('reglas:clima.leDaVentajaAl', { nombre, tipo, quemado }) }
  }
  if (modo === 'ventaja') return { menorDeDos: null, mayorDeDos: i18next.t('reglas:clima.danoDeConVentaja', { nombre, tipo }), nota: null }
  if (modo === 'desventaja') return { menorDeDos: quemado ? `${quemado} y ${nombre}` : i18next.t('reglas:clima.danoDeConDesventaja', { nombre, tipo }), mayorDeDos: null, nota: null }
  return { menorDeDos: quemado, mayorDeDos: null, nota: null }
}

/** +1 de AC por el clima: Roca en tormenta de arena, Hielo en nieve. → { bono, motivo } */
export const bonoAcPorClima = (clima, tipos = []) => {
  const ts = (tipos || []).map(norm)
  if (clima === 'arena' && ts.includes('rock')) return { bono: 1, motivo: i18next.t('reglas:clima.rocaEnTormentaDe') }
  if (clima === 'nieve' && ts.includes('ice')) return { bono: 1, motivo: i18next.t('reglas:clima.hieloEnLaNieve') }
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
  return { dano, tipo, texto: i18next.t('reglas:clima.deDanoDe', { nombre, dano, tipo }) }
}

/** ¿Este clima admite causante (daño por turno)? */
export const climaConCausante = (clima) => clima === 'arena' || clima === 'granizo'
