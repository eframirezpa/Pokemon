import i18next from 'i18next'
// Efectos con duración (recordatorios de mesa) y casillas de acción.
// Las mismas reglas que back/src/lib/efectos.js. Sin llamadas al servidor
// (esas van en efectosApi.js): así se prueba con node --test.

export const RONDAS_POR_MINUTO = 10
const MAX_RONDAS = 600

/** Rondas de un texto de duración de poke5e; null si es instantáneo o no se entiende. */
export const rondasDeDuracion = (texto) => {
  const t = String(texto || '').toLowerCase()
  if (!t || /instant/.test(t)) return null
  const n = (re) => { const m = t.match(re); return m ? Number(m[1]) : null }
  const rondas = n(/(\d+)\s*round/)
  if (rondas) return Math.min(MAX_RONDAS, rondas)
  const minutos = n(/(\d+)\s*min/)
  if (minutos) return Math.min(MAX_RONDAS, minutos * RONDAS_POR_MINUTO)
  if (n(/(\d+)\s*hour/)) return MAX_RONDAS
  if (/\bround\b/.test(t)) return 1
  if (/\bminute\b/.test(t)) return RONDAS_POR_MINUTO
  return null
}

/** Rondas que le quedan a un efecto en la ronda actual (null = sin cuenta atrás). */
export const rondasRestantes = (efecto, ronda) => (efecto?.ronda_fin == null || ronda == null ? null
  : Math.max(0, Number(efecto.ronda_fin) - Number(ronda)))

/** "10 rondas", "1 ronda", "último turno" o '' */
export const textoRestante = (efecto, ronda) => {
  const r = rondasRestantes(efecto, ronda)
  if (r == null) return efecto?.rondas ? i18next.t('reglas:efectos.rondas', { count: efecto.rondas }) : ''
  if (r <= 0) return i18next.t('reglas:efectos.seAcabaEsteTurno')
  return i18next.t('reglas:efectos.rondas', { count: r })
}

// A quién se le pinta: mismas claves en toda la app
export const claveCampo = (uid) => `campo-${uid}`
export const clavePokemon = (idpp) => `pp-${idpp}`
export const clavePersonaje = (id) => `pj-${id}`

/** Agrupa la lista por objetivo: { clave: [efectos] } */
export const porObjetivo = (efectos = []) => {
  const m = {}
  for (const e of efectos) (m[e.objetivo_clave] ||= []).push(e)
  return m
}

// ── Casillas de acción ──────────────────────────────────────────────────────
export const CASILLAS = [
  { mini: 'Acc', clave: 'accion',     get corto() { return i18next.t('reglas:efectos.accion') },    get largo() { return i18next.t('reglas:efectos.accion') } },
  { mini: 'Adi', clave: 'adicional',  get corto() { return i18next.t('reglas:efectos.adicional') }, get largo() { return i18next.t('reglas:efectos.accionAdicional') } },
  { mini: 'Rea', clave: 'reaccion',   get corto() { return i18next.t('reglas:efectos.reaccion') },  get largo() { return i18next.t('reglas:efectos.reaccion') } },
  { mini: 'Mov', clave: 'movimiento', get corto() { return i18next.t('reglas:efectos.mov') },      get largo() { return i18next.t('reglas:efectos.movimiento') } },
]

/** Qué casilla gasta un tiempo de poke5e ("1 action", "1 bonus action", "1 reaction"). */
export const casillaDeTiempo = (texto) => {
  const t = String(texto || '').toLowerCase()
  if (!t) return null
  if (/bonus/.test(t)) return 'adicional'
  if (/reaction/.test(t)) return 'reaccion'
  if (/action/.test(t)) return 'accion'
  return null
}

/** Las casillas de un participante dentro de la iniciativa. */
export const casillasDe = (iniciativa, clave) => {
  const c = iniciativa?.acciones?.[clave] || {}
  return { accion: !!c.accion, adicional: !!c.adicional, reaccion: !!c.reaccion, movimiento: !!c.movimiento }
}
