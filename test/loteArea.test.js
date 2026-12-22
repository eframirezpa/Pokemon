import test from 'node:test'
import assert from 'node:assert/strict'
import { loteDe, modDelPower, tirarDanoLote, tirarSalvacionLote, alSuperar, danoSegun } from '../src/lib/loteArea.js'

const blizzard = { move_save_attribute: 'DEX', move_has_damage: 1, move_damage_level_1: '2d8', move_damage_level_5: '3d8', move_damage_modifier: 'MOVE', move_power_1: 'WIS', move_power_2: 'CHA', move_description: 'taking half as much on a success' }

test('salvación en lote: solo movimientos de salvación con daño que se tira solo', () => {
  assert.deepEqual(loteDe(blizzard, 6), { dano: true, dados: { tipo: 'dados', n: 3, caras: 8 } })
  assert.equal(loteDe({ ...blizzard, move_attack_scope: 'Ranged' }, 6), null)
  assert.equal(loteDe({ ...blizzard, move_save_attribute: '' }, 6), null)
  assert.equal(loteDe({ ...blizzard, move_damage_level_5: 'Rd6' }, 6), null)
  assert.equal(loteDe({ ...blizzard, move_damage_type: 'Healing' }, 6), null)
  assert.deepEqual(loteDe({ move_save_attribute: 'WIS', move_has_damage: 0 }, 6), { dano: false })
})

test('salvación en lote: el Move del daño, la tirada y el resultado', () => {
  const stats = [{ key: 'WIS', mod: 1 }, { key: 'CHA', mod: 4 }]
  assert.equal(modDelPower(blizzard, stats, null), 4)
  assert.equal(modDelPower(blizzard, stats, { nombre: 'WIS', mod: 1 }), 1)
  assert.equal(modDelPower({ ...blizzard, move_damage_modifier: 'LEVEL' }, stats, null), 0)
  // azar fijo: cada d8 saca 5 (0.5 → 1 + floor(4))
  const dados = { tipo: 'dados', n: 3, caras: 8 }
  assert.deepEqual(tirarDanoLote(blizzard, 6, dados, { modMove: 4, stab: 2, azar: () => 0.5 }), { total: 21, dados: 15, otra: null })
  // el menor de dos tiradas
  const sec = [0, 0, 0, 0.99, 0.99, 0.99]; let i = 0
  assert.deepEqual(tirarDanoLote(blizzard, 6, dados, { dosVeces: 'menor', azar: () => sec[i++] }), { total: 3, dados: 3, otra: 24 })
  assert.deepEqual(tirarDanoLote({ move_damage_modifier: '' }, 1, { tipo: 'fijo', valor: 16 }, { dosVeces: 'mayor' }), { total: 16, dados: 16, otra: null })
  assert.deepEqual(tirarSalvacionLote(3, { azar: () => 0.5 }), { d20: 11, bono: 3, total: 14 })
  const s2 = [0.9, 0.1]; let j = 0
  assert.equal(tirarSalvacionLote(0, { desventaja: true, azar: () => s2[j++] }).d20, 3)
  assert.equal(alSuperar(blizzard), 'mitad')
  assert.equal(alSuperar({ move_description: 'or become frozen' }), 'nada')
  assert.equal(danoSegun(15, 'mitad'), 7)
  assert.equal(danoSegun(15, 'nada'), 0)
  assert.equal(danoSegun(15, 'fallo'), 15)
})
