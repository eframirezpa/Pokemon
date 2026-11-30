// Datos y cuentas del asistente de creación del entrenador.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Skilled no tiene filas en feats_bonus: su forma son 3 elecciones entre
// proficiencias de skill y textos de 'Tool Prof'. Se pide aquí cuando lo otorga
// el origen o el background, igual que lo pide el lápiz.
const FEAT_SKILLED = 10
export const grantsSkilled = (o, b) =>
  Number(o?.origin_feat_id) === FEAT_SKILLED || Number(b?.background_feat_id) === FEAT_SKILLED

// Hay rasgos que traen un bono de terreno: el catálogo lista las opciones en el
// valor, separadas por coma, y hay que escoger una antes de crear. Igual que
// Skilled, se pide aquí cuando lo otorga el origen o el background.
export const opcionesDeTerreno = (featBonuses = []) => {
  const vistos = new Set()
  const out = []
  for (const b of featBonuses) {
    if (String(b?.feats_bonus_type || b?.type || '').trim().toLowerCase() !== 'terrain') continue
    for (const t of String(b.feats_bonus_valor ?? b.valor ?? '').split(',')) {
      const limpio = t.trim()
      if (!limpio || vistos.has(limpio.toLowerCase())) continue
      vistos.add(limpio.toLowerCase())
      out.push(limpio)
    }
  }
  return out
}

export const STEPS = ['Nombre', 'Origen', 'Background', 'Stats', 'Iniciales', 'Especialidad', 'Equipo', 'Detalles']

export const STAT_FIELDS = [
  { key: 'personaje_dex', label: 'DEX', name: 'Dexterity',    desc: 'Agilidad, reflejos, equilibrio, sigilo, precisión, coordinación y reacción ante peligro.' },
  { key: 'personaje_str', label: 'STR', name: 'Strength',     desc: 'Fuerza física, cargar peso, empujar, trepar con fuerza, sujetar, romper objetos y usar fuerza bruta.' },
  { key: 'personaje_con', label: 'CON', name: 'Constitution', desc: 'Salud, resistencia física, aguante, veneno, cansancio, clima extremo y Hit Points.' },
  { key: 'personaje_int', label: 'INT', name: 'Intelligence', desc: 'Memoria, lógica, estudio, análisis, tecnología, investigación y conocimiento técnico.' },
  { key: 'personaje_wis', label: 'WIS', name: 'Wisdom',       desc: 'Percepción, intuición, instinto, supervivencia, lectura de intenciones y conexión con el entorno.' },
  { key: 'personaje_cha', label: 'CHA', name: 'Charisma',     desc: 'Presencia, liderazgo, encanto, confianza, intimidación, persuasión, actuación y vínculos sociales.' },
]
export const EMPTY_STATS = { personaje_dex: 0, personaje_str: 0, personaje_con: 0, personaje_int: 0, personaje_wis: 0, personaje_cha: 0 }
export const BG_POINTS  = 3
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8]
export const AZAR_MIN = 4
export const MIN_DETALLES = 3
export const DETALLE_OPCIONES = [
  'Tono de piel', 'Estatura', 'Complexión', 'Edad', 'Cabello', 'Ojos', 'Cicatrices',
  'Ropa', 'Forma de hablar', 'Cultura', 'Manera de moverse', 'Actitud', 'Estilo personal',
]

export const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s
export const PROF_INICIAL = 2 // bono de proficiencia a nivel 1

/* ── Paso 4: asignación de stats (Azar / Predeterminados) ── */
export const fmtMod = (m) => (m >= 0 ? `+${m}` : `${m}`)

/* ── Paso 6: equipo inicial (asociado a personaje_equipo) ── */
export const PACK_IDS = [361, 362, 363]
export const PACK_NAMES = { 361: "Dungeoneer's Pack", 362: "Explorer's Pack", 363: "Filcher's Pack" }
