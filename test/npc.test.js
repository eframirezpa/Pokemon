import test from 'node:test'
import assert from 'node:assert/strict'
import { efectosDeFeats, fichaEfectiva, fichaDeDetalle, fichaDeSugerencia, cuerpoDeFicha, modDe } from '../src/lib/npcFicha.js'
import { leerAccion, accionesDe, calcularAtaque, gruposDeDano, totalDeDano, idDeArma, textoDeDano, listaDe } from '../src/lib/npcAcciones.js'

// Las plantillas tal como están en npc_monster (lo que toca a las cuentas)
const bandido5 = {
  npc_monster_proficiency_bonus: 2,
  npc_monster_str: 15, npc_monster_dex: 16, npc_monster_con: 14, npc_monster_int: 14, npc_monster_wis: 11, npc_monster_cha: 14,
  npc_monster_action_1: 'Multiattack. The bandit makes two attacks, using Tactical Machete or Semiautomatic Pistol in any combination.',
  npc_monster_action_2: 'Tactical Machete (Scimitar). Melee Attack Roll: +5, reach 5 ft., one target. Hit: 1d6 + 3 Slashing damage.',
  npc_monster_action_3: 'Semiautomatic Pistol (Pistol, Automatic). Ranged Attack Roll: +5, range 50/150 ft., one target. Hit: 2d6 + 3 Piercing damage. Reload (15 shots).',
}
const bandido11 = {
  npc_monster_proficiency_bonus: 3,
  npc_monster_str: 8, npc_monster_dex: 16, npc_monster_con: 14, npc_monster_int: 17, npc_monster_wis: 12, npc_monster_cha: 16,
}
const CUCHILLO = "Tactical Knife (Dagger). Melee or Ranged Attack Roll: +6, reach 5 ft. or range 20/60 ft., one target. Hit: 2d4 + 3 Piercing damage plus 3d6 Poison damage. The 2d4 applies to the bandit's attack. The knife's base weapon damage die is 1d4."
const DESTELLO = 'Blinding Flash (Recharge 4–6). The microdrone emits a flash at a point the bandit can see within 120 feet. Each creature in a 10-foot-radius Sphere centered on that point makes a DC 14 Constitution saving throw. On a failed save, the creature takes 3d6 + 3 Radiant damage and has the Blinded condition until the start of the bandit\'s next turn. On a successful save, the creature takes half as much damage.'
const RED = 'Restraint Net (1/Day). The microdrone deploys its restraint cartridge against up to three Humanoids the bandit can see within 60 feet. Each target makes a DC 14 Dexterity saving throw or has the Restrained condition for 1 minute.'
const DISFRAZ = 'Holographic Disguise (At Will). The wrist projector changes the appearance of the bandit. A creature that takes an action to examine the disguise can see through it with a successful DC 14 Intelligence (Investigation) check.'

const ficha = (monster, extra = {}) => ({
  nivel: 5, hp: 40, ac: 15, prof: monster.npc_monster_proficiency_bonus, initiative: 3, speed: 30,
  stats: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map(k => [k, monster[`npc_monster_${k}`]])),
  saves: { str: true, dex: true }, skills: [], feats: [], ...extra,
})

test('leerAccion: ataque cuerpo a cuerpo con su arma', () => {
  const a = leerAccion(bandido5.npc_monster_action_2)
  assert.equal(a.nombre, 'Tactical Machete'); assert.equal(a.arma, 'Scimitar'); assert.equal(a.uso, null)
  assert.deepEqual(a.ataque, { alcance: 'melee', bono: 5, dano: { dados: 1, caras: 6, tipo: 'Slashing', mod: 3 }, extra: [] })
  assert.equal(a.automatica, true)
  assert.equal(idDeArma(a), 'scimitar')
})

test('leerAccion: a distancia; lo que viene después del daño no estorba', () => {
  const a = leerAccion(bandido5.npc_monster_action_3)
  assert.equal(a.ataque.alcance, 'ranged')
  assert.deepEqual(a.ataque.dano, { dados: 2, caras: 6, tipo: 'Piercing', mod: 3 })
  assert.equal(idDeArma(a), 'pistol-automatic')
})

test('leerAccion: daño extra y "cuerpo a cuerpo o a distancia"', () => {
  const a = leerAccion(CUCHILLO)
  assert.equal(a.ataque.alcance, 'ambos'); assert.equal(a.ataque.bono, 6)
  assert.deepEqual(a.ataque.dano, { dados: 2, caras: 4, tipo: 'Piercing', mod: 3 })
  // Solo el veneno de la frase del golpe; el "1d4" de la aclaración no cuenta
  assert.deepEqual(a.ataque.extra, [{ dados: 3, caras: 6, tipo: 'Poison' }])
  assert.equal(textoDeDano(a.ataque), '2d4 + 3 Piercing + 3d6 Poison')
})

test('leerAccion: salvación con daño y mitad si la supera', () => {
  const a = leerAccion(DESTELLO)
  assert.equal(a.nombre, 'Blinding Flash'); assert.equal(a.uso, 'Recharge 4–6'); assert.equal(a.arma, null)
  assert.equal(a.ataque, null)
  assert.deepEqual(a.salvacion, { dc: 14, atributo: 'CON', dano: { dados: 3, caras: 6, tipo: 'Radiant', mod: 3 }, mitad: true })
  assert.equal(a.automatica, true)
})

test('leerAccion: lo que no se puede tirar queda informativo', () => {
  const red = leerAccion(RED)
  assert.equal(red.uso, '1/Day')
  assert.equal(red.salvacion.dc, 14); assert.equal(red.salvacion.atributo, 'DEX'); assert.equal(red.salvacion.dano, null)
  assert.equal(red.automatica, false)
  const disfraz = leerAccion(DISFRAZ)
  assert.equal(disfraz.salvacion, null); assert.equal(disfraz.automatica, false); assert.equal(disfraz.uso, 'At Will')
  const multi = leerAccion(bandido5.npc_monster_action_1)
  assert.equal(multi.nombre, 'Multiattack'); assert.equal(multi.automatica, false)
  assert.match(multi.descripcion, /two attacks/)
})

test('accionesDe y listaDe: solo las columnas con texto', () => {
  assert.equal(accionesDe(bandido5).length, 3)
  assert.deepEqual(listaDe({ npc_monster_gear_1: 'Radio', npc_monster_gear_2: ' ', npc_monster_gear_3: null }, 'gear'), ['Radio'])
})

test('calcularAtaque: con la ficha de la plantilla da el bono del texto', () => {
  const ef = fichaEfectiva(ficha(bandido5))
  // STR +2 y DEX +3 con prof 2: el +5 solo cuadra con DEX
  assert.deepEqual(calcularAtaque(leerAccion(bandido5.npc_monster_action_2), bandido5, ef), { stat: 'dex', mod: 3, prof: 2, bono: 5, modDano: 3 })
  assert.deepEqual(calcularAtaque(leerAccion(bandido5.npc_monster_action_3), bandido5, ef), { stat: 'dex', mod: 3, prof: 2, bono: 5, modDano: 3 })
  const ef11 = fichaEfectiva(ficha(bandido11))
  assert.deepEqual(calcularAtaque(leerAccion(CUCHILLO), bandido11, ef11), { stat: 'dex', mod: 3, prof: 3, bono: 6, modDano: 3 })
})

test('calcularAtaque: si el DM edita stats o proficiencia, el ataque cambia', () => {
  const f = ficha(bandido5, { prof: 3 })
  f.stats.dex = 20
  const c = calcularAtaque(leerAccion(bandido5.npc_monster_action_2), bandido5, fichaEfectiva(f))
  assert.deepEqual(c, { stat: 'dex', mod: 5, prof: 3, bono: 5 + 3, modDano: 5 })
})

test('calcularAtaque: un arma con bono propio lo conserva', () => {
  // +7 con DEX +3 y prof 2: sobran 2 (arma +2); el daño +4 trae 1 de más
  const a = leerAccion('Espada rara (Rapier). Melee Attack Roll: +7, reach 5 ft. Hit: 1d8 + 4 Piercing damage.')
  assert.deepEqual(calcularAtaque(a, bandido5, fichaEfectiva(ficha(bandido5))), { stat: 'dex', mod: 3, prof: 2, bono: 7, modDano: 4 })
})

test('gruposDeDano y totalDeDano: crítico dobla los dados, no el modificador', () => {
  const a = leerAccion(CUCHILLO).ataque
  assert.deepEqual(gruposDeDano(a).map(g => g.notacion), ['2d4', '3d6'])
  const crit = gruposDeDano(a, true)
  assert.deepEqual(crit.map(g => [g.notacion, g.min, g.max]), [['4d4', 4, 16], ['6d6', 6, 36]])
  assert.deepEqual(totalDeDano(gruposDeDano(a), { g0: '5', g1: '10' }, 3), { total: 18, dados: 15, mod: 3, adicional: 0 })
  assert.equal(totalDeDano(gruposDeDano(a), { g0: '5', g1: '10' }, 3, 7).total, 25)
  // Falta un grupo o está fuera de lo que pueden dar los dados
  assert.equal(totalDeDano(gruposDeDano(a), { g0: '5' }, 3), null)
  assert.equal(totalDeDano(gruposDeDano(a), { g0: '9', g1: '10' }, 3), null)
})

test('fichaEfectiva: salvaciones, habilidades y percepción pasiva', () => {
  const f = ficha(bandido11, { prof: 3, saves: { dex: true, int: true }, skills: [
    { id_skill: 12, skill_name: 'Perception', related: 'WIS', pref: true, expert: false, bonus: 0 },
    { id_skill: 17, skill_name: 'Stealth', related: 'DEX', pref: true, expert: true, bonus: 0 },
    { id_skill: 4, skill_name: 'Athletics', related: 'STR', pref: false, expert: false, bonus: 2 },
  ] })
  const ef = fichaEfectiva(f)
  assert.equal(ef.stats.dex.save, 6); assert.equal(ef.stats.str.save, -1); assert.equal(ef.stats.int.save, 6)
  const de = (n) => ef.skills.find(s => s.skill_name === n).mod
  assert.equal(de('Perception'), 4); assert.equal(de('Stealth'), 9); assert.equal(de('Athletics'), 1)
  assert.equal(ef.pasiva, 14)
})

test('efectosDeFeats: stat, habilidad, salvación y vida', () => {
  const feats = [
    { bonos: [{ type: 'stat', llave: 'dex', value: '1' }, { type: 'skill', llave: 'Stealth', value: 'prof' }] },
    { bonos: [{ type: 'saving', llave: 'con', value: 'prof' }, { type: 'healing', llave: 'hp', value: '2 per lvl' }] },
    { bonos: [{ type: 'skill', llave: 'Stealth', value: 'expert' }, { type: 'healing', llave: 'hp', value: '40' }, { type: 'text', llave: 'Talent', value: '1' }] },
  ]
  const fx = efectosDeFeats(feats, 6)
  assert.equal(fx.statAdd.dex, 1); assert.equal(fx.healing, 12 + 40)
  assert.ok(fx.saveProf.has('con')); assert.ok(fx.skillProf.has('stealth')); assert.ok(fx.skillExpert.has('stealth'))

  const f = ficha(bandido5, { nivel: 6, feats, skills: [{ id_skill: 17, skill_name: 'Stealth', related: 'DEX', pref: false, expert: false, bonus: 0 }] })
  f.stats.dex = 15
  const ef = fichaEfectiva(f)
  // 15 + 1 del feat = 16 (+3); competente y experto por feats: 3 + 2 + 2
  assert.equal(ef.stats.dex.score, 16); assert.equal(ef.skills[0].mod, 7)
  assert.equal(ef.stats.con.save, modDe(14) + 2)
})

test('fichaDeDetalle → cuerpoDeFicha: ida y vuelta sin perder nada', () => {
  const detalle = {
    master_npc_level: 12, master_npc_hp: 99, master_npc_ac: 16, master_npc_prof: 3, master_npc_initiative: 6, master_npc_speed: 30,
    stats: { npc_str: 8, npc_dex: 16, npc_con: 14, npc_int: 17, npc_wis: 12, npc_cha: 16, npc_stats_dex_prof: true },
    skills: [{ skill_id: 17, skill_name: 'Stealth', skill_related_ability: 'DEX', npc_skill_pref: true, npc_skill_expert: true, npc_skill_bonus: 0 },
             { skill_id: 3, skill_name: 'Arcana', skill_related_ability: 'INT', npc_skill_pref: false, npc_skill_expert: false, npc_skill_bonus: 0 }],
    feats: [{ master_npc_feat_id: 9, feat_id: 1, feat_name: 'Alert', bonos: [{ id: 1, type: 'stat', llave: 'dex', value: '1' }] }],
  }
  const c = cuerpoDeFicha(fichaDeDetalle(detalle))
  assert.equal(c.hp, 99); assert.equal(c.ac, 16); assert.equal(c.stats.int, 17); assert.equal(c.saves.dex, true); assert.equal(c.saves.str, false)
  // Solo viajan las habilidades que se salen de lo básico
  assert.deepEqual(c.skills, [{ id_skill: 17, pref: true, expert: true, bonus: 0 }])
  assert.deepEqual(c.feats, [{ feat_id: 1, bonos: [{ type: 'stat', llave: 'dex', value: '1' }] }])
})

test('fichaDeSugerencia: las 18 habilidades con lo que marca la plantilla', () => {
  const cat = [{ skill_id: 1, skill_name: 'Acrobatics', skill_related_ability: 'DEX' }, { skill_id: 17, skill_name: 'Stealth', skill_related_ability: 'DEX' }]
  const f = fichaDeSugerencia({ level: 12, hp: 100, ficha: { ac: 16, prof: 3, initiative: 6, speed: 30, stats: { dex: 16 }, saves: { dex: true },
    skills: [{ id_skill: 17, pref: true, expert: true, bonus: 0 }] } }, cat)
  assert.equal(f.skills.length, 2); assert.equal(f.skills[1].expert, true); assert.equal(f.skills[0].pref, false)
  assert.equal(f.stats.str, 10); assert.equal(f.stats.dex, 16)
})
