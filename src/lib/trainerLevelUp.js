// Datos y cuentas de la subida de nivel del entrenador.
// Salió de TrainerLevelUpModal.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export const STAT_KEYS  = ['str', 'dex', 'con', 'int', 'wis', 'cha']
export const STAT_LABEL = { str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA' }
export const ASI_PUNTOS = 2
export const STAT_CAP   = 20
export const fmtMod = m => (m >= 0 ? `+${m}` : `${m}`)
export const norm = s => (s ?? '').toLowerCase().trim()

// Nombres tal como vienen en trainer_level_features
export const F = {
  CONTROL:  'control upgrade',
  ASI:      'ability score improvement',
  SPEC:     'specialization',
  POKESLOT: 'pokeslot',
  RESOLVE:  "trainer's resolve",
  BOON:     'epic boon',
  MASTER:   'master trainer',
  PATH:     'trainer path',
  PATH_FEAT:'trainer path feature',
  TRACKER:  'pokemon tracker',
}

/* Skills en las que el personaje YA es proficiente o experto, de cualquier vía:
   personaje_skill, feats, especializaciones y ruta. El selector las pinta en
   verde suave para que se vea que elegirlas no aporta nada nuevo. */
export function skillsProficientes(d) {
  const out = new Set()
  for (const s of (d?.skills || [])) {
    if (s.personaje_skill_pref || s.personaje_skill_expert) out.add(norm(s.skill_name))
  }
  const desdeBonos = (bonos) => {
    for (const b of (bonos || [])) {
      if (norm(b.type) !== 'skill') continue
      const v = norm(b.value)
      if (v === 'prof' || v === 'expert' || v === 'exp') out.add(norm(b.llave))
    }
  }
  for (const f of (d?.extra_feats || [])) desdeBonos(f.bonos)
  for (const sp of (d?.specializations || [])) desdeBonos(sp.bonos)
  desdeBonos((d?.path_bonos || []).filter(b => norm(b.target) === 'trainer'))
  return out
}

/* Selector de especialización con el mismo aspecto que la pestaña del lápiz:
   la lista entera a la vista, cada una con su tipo y sus bonos, en vez de un
   desplegable que obliga a abrir y cerrar para comparar. */
