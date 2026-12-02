// La ficha de un NPC del DM: de lo guardado (stats, competencias, feats) a los
// números que se usan en mesa (modificadores, salvaciones, habilidades, pasiva).
//
// Una sola cuenta para todos los sitios donde se lee: la ventana de creación,
// la ficha que ve el DM, sus ataques y la resolución de lo que le atacan.
//
// Forma común ("ficha"):
//   { nivel, hp, ac, prof, initiative, speed,
//     stats:  { str, dex, con, int, wis, cha },          puntuación base
//     saves:  { str: bool, … },                           competente en la salvación
//     skills: [{ id_skill, skill_name, related, pref, expert, bonus }],
//     feats:  [{ feat_id, feat_name, bonos: [{ type, llave, value }] }] }
//
// Los feats NO se suman a lo guardado: su efecto en stats, habilidades y
// salvaciones se calcula al leer (efectosDeFeats), así quitar un feat no deja
// restos. La excepción es la vida: master_npc_hp ya es la vida máxima final
// -la leen las tarjetas y el campo tal cual-, así que la ventana le suma o le
// resta lo de "healing" al agregar o quitar el feat (vidaDeFeats).

export const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha']
export const NOMBRE_STAT = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
export const TOPE_STAT = 30

export const modDe = (puntuacion) => Math.floor(((Number(puntuacion) || 0) - 10) / 2)
export const signo = (n) => (n >= 0 ? `+${n}` : `${n}`)
const lower = (s) => String(s ?? '').toLowerCase().trim()

/** Lo que los feats le cambian a la ficha */
export function efectosDeFeats(feats = [], nivel = 1) {
  const statAdd = Object.fromEntries(STATS.map(k => [k, 0]))
  const skillProf = new Set(), skillExpert = new Set(), saveProf = new Set()
  let healing = 0
  for (const f of (feats || [])) {
    for (const b of (f.bonos || [])) {
      const tipo = lower(b.type), llave = lower(b.llave), valor = lower(b.value)
      if (tipo === 'stat' && llave in statAdd) statAdd[llave] += Number(b.value) || 0
      else if (tipo === 'skill') { if (valor === 'expert') skillExpert.add(llave); else if (valor === 'prof') skillProf.add(llave) }
      else if (tipo === 'saving' && STATS.includes(llave)) saveProf.add(llave)
      else if (tipo === 'healing') {
        const porNivel = /(\d+)\s*per\s*l/i.exec(b.value || '')
        healing += porNivel ? Number(porNivel[1]) * (Number(nivel) || 0) : (Number(b.value) || 0)
      }
    }
  }
  return { statAdd, skillProf, skillExpert, saveProf, healing }
}

/** La vida que suman los feats (para ajustar la vida máxima al agregarlos o quitarlos) */
export const vidaDeFeats = (feats, nivel) => efectosDeFeats(feats, nivel).healing

/** Del detalle que devuelve la API (/master/npc/:id) a la forma común */
export function fichaDeDetalle(d) {
  const st = d?.stats || {}
  return {
    nivel: Number(d?.master_npc_level) || 1,
    hp: Number(d?.master_npc_hp) || 0,
    ac: Number(d?.master_npc_ac) || 0,
    prof: Number(d?.master_npc_prof) || 0,
    initiative: Number(d?.master_npc_initiative) || 0,
    speed: Number(d?.master_npc_speed) || 0,
    stats: Object.fromEntries(STATS.map(k => [k, Number(st[`npc_${k}`]) || 10])),
    saves: Object.fromEntries(STATS.map(k => [k, !!st[`npc_stats_${k}_prof`]])),
    skills: (d?.skills || []).map(s => ({
      id_skill: s.skill_id, skill_name: s.skill_name, related: s.skill_related_ability,
      pref: !!s.npc_skill_pref, expert: !!s.npc_skill_expert, bonus: Number(s.npc_skill_bonus) || 0,
    })),
    feats: (d?.feats || []).map((f, i) => ({
      key: `${f.feat_id}-${f.master_npc_feat_id ?? i}`, feat_id: f.feat_id, feat_name: f.feat_name,
      feat_benefits: f.feat_benefits, feat_type: f.feat_type,
      bonos: (f.bonos || []).map(b => ({ type: b.type, llave: b.llave, value: b.value })),
    })),
  }
}

/** De lo que propone la plantilla (/master/npc/sugerencia) a la forma común */
export function fichaDeSugerencia(s, catalogoSkills = []) {
  const f = s?.ficha || {}
  const porId = new Map((f.skills || []).map(k => [Number(k.id_skill), k]))
  return {
    nivel: Number(s?.level) || 1,
    hp: Number(s?.hp) || 0,
    ac: Number(f.ac) || 0, prof: Number(f.prof) || 0, initiative: Number(f.initiative) || 0, speed: Number(f.speed) || 0,
    stats: Object.fromEntries(STATS.map(k => [k, Number(f.stats?.[k]) || 10])),
    saves: Object.fromEntries(STATS.map(k => [k, !!f.saves?.[k]])),
    skills: (catalogoSkills || []).map(c => {
      const k = porId.get(Number(c.skill_id))
      return { id_skill: c.skill_id, skill_name: c.skill_name, related: c.skill_related_ability,
        pref: !!k?.pref, expert: !!k?.expert, bonus: Number(k?.bonus) || 0 }
    }),
    feats: [],
  }
}

/**
 * Los números de mesa. Cada stat trae su puntuación final (con feats, hasta
 * 30), su modificador y su salvación; cada habilidad, su modificador.
 */
export function fichaEfectiva(ficha) {
  const fx = efectosDeFeats(ficha?.feats, ficha?.nivel)
  const prof = Number(ficha?.prof) || 0
  const stats = {}
  for (const k of STATS) {
    const score = Math.min(TOPE_STAT, (Number(ficha?.stats?.[k]) || 0) + fx.statAdd[k])
    const mod = modDe(score)
    const saveProf = !!ficha?.saves?.[k] || fx.saveProf.has(k)
    stats[k] = { score, mod, saveProf, save: mod + (saveProf ? prof : 0), porFeat: fx.statAdd[k] }
  }
  const skills = (ficha?.skills || []).map(s => {
    const nombre = lower(s.skill_name)
    let pref = !!s.pref || !!s.expert, expert = !!s.expert
    if (fx.skillProf.has(nombre)) pref = true
    // Experto por un feat: si aún no era competente, el feat lo deja competente
    if (fx.skillExpert.has(nombre)) { if (pref) expert = true; else pref = true }
    const stat = lower(s.related)
    const mod = (stats[stat]?.mod ?? 0) + (pref ? prof : 0) + (expert ? prof : 0) + (Number(s.bonus) || 0)
    return { ...s, pref, expert, mod }
  })
  const percepcion = skills.find(s => lower(s.skill_name) === 'perception')
  return {
    nivel: Number(ficha?.nivel) || 1,
    hp: Number(ficha?.hp) || 0,
    ac: Number(ficha?.ac) || 0,
    prof,
    initiative: Number(ficha?.initiative) || 0,
    speed: Number(ficha?.speed) || 0,
    stats, skills,
    pasiva: 10 + (percepcion ? percepcion.mod : (stats.wis?.mod ?? 0)),
    fx,
  }
}

/** Salvaciones en la forma que usan las ventanas de ataque: [{ key: 'STR', mod, prof }] */
export const salvacionDe = (efectiva, atributo) => {
  const k = lower(atributo).slice(0, 3)
  return efectiva?.stats?.[k]?.save ?? 0
}

/** El cuerpo que se manda al guardar (POST/PATCH /master/npc) */
export function cuerpoDeFicha(ficha) {
  return {
    hp: Number(ficha.hp) || 0,
    ac: Number(ficha.ac) || 0,
    prof: Number(ficha.prof) || 0,
    initiative: Number(ficha.initiative) || 0,
    speed: Number(ficha.speed) || 0,
    stats: Object.fromEntries(STATS.map(k => [k, Math.max(1, Math.min(TOPE_STAT, Number(ficha.stats?.[k]) || 10))])),
    saves: Object.fromEntries(STATS.map(k => [k, !!ficha.saves?.[k]])),
    skills: (ficha.skills || []).filter(s => s.pref || s.expert || Number(s.bonus))
      .map(s => ({ id_skill: s.id_skill, pref: !!s.pref || !!s.expert, expert: !!s.expert, bonus: Number(s.bonus) || 0 })),
    feats: (ficha.feats || []).map(f => ({ feat_id: f.feat_id, bonos: f.bonos || [] })),
  }
}
