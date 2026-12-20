import test from 'node:test'
import assert from 'node:assert/strict'
import { desgloseAtaque, desgloseDano, detalleDm } from '../src/lib/desglose.js'
import { formatAttackText } from '../src/lib/textoAtaque.js'

const flame = { tiradas: [{ notacion: '2d8', valor: 11 }], stat: 'STR', mod: 3, stab: 2, ruta: 0, ventaja: 'Sol intenso: daño de Fuego con ventaja' }

test('desgloseAtaque: cada sumando con su nombre; los que valen 0 no salen', () => {
  assert.equal(desgloseAtaque({ d20: 14, stat: 'STR', mod: 3, prof: 2, bono: 0 }), ' (d20: 14 + 3 STR + 2 prof.)')
  assert.equal(desgloseAtaque({ d20: 8, stat: 'DEX', mod: -1, prof: 2, bono: 1, desventaja: 'Envenenado' }), ' (d20: 8 − 1 DEX + 2 prof. + 1 bono, desventaja por Envenenado)')
  assert.equal(desgloseAtaque({ d20: 8, stat: 'DEX', mod: 0, ventaja: true }), ' (d20: 8 + 0 DEX, ventaja)')
  assert.equal(desgloseAtaque(null), '')
})

test('desgloseDano: dados, modificador, STAB, ruta, nivel y daño fijo', () => {
  assert.equal(desgloseDano(flame), ' (2d8: 11 + 3 STR + 2 STAB, ventaja por Sol intenso)')
  assert.equal(desgloseDano({ tiradas: [{ notacion: '4d4', valor: '5' }, { notacion: '6d6', valor: '18' }], stat: 'DEX', mod: 3, adicional: 2 }), ' (4d4: 5 + 6d6: 18 + 3 DEX + 2 adicional)')
  assert.equal(desgloseDano({ tiradas: [{ notacion: null, valor: 2 }], stat: 'STR', mod: 1 }), ' (2 + 1 STR)')
  assert.equal(desgloseDano({ tiradas: [{ notacion: '1d6', valor: 4 }], nivel: 5 }), ' (1d6: 4 + 5 nivel)')
  assert.equal(desgloseDano(undefined), '')
})

test('el registro del jugador lleva los dos desgloses', () => {
  assert.equal(formatAttackText({ moveName: 'Flame Burst', objetivo: 'Geodude', dificultad: 14, dano: 16, stab: 2, danoDesglose: flame, pp: 1 }, 'Charmeleon'),
    'Charmeleon usó Flame Burst contra Geodude · Dificultad 14 · Daño 16 (2d8: 11 + 3 STR + 2 STAB, ventaja por Sol intenso) · 1 PP')
  // Sin desglose (una pantalla sin recargar) queda como antes
  assert.equal(formatAttackText({ moveName: 'X', dano: 5, stab: 2 }, 'A'), 'A usó X · Daño 5 (ya incluye STAB +2)')
})

test('detalleDm: solo lo que se tiró', () => {
  const ataque = { total: 19, desglose: { d20: 14, stat: 'STR', mod: 3, prof: 2 } }
  assert.equal(detalleDm({ ataque }), 'Ataque 19 (d20: 14 + 3 STR + 2 prof.)')
  assert.equal(detalleDm({ ataque: null, dano: { total: 16, desglose: flame } }), 'Tirada de daño 16 (2d8: 11 + 3 STR + 2 STAB, ventaja por Sol intenso)')
  assert.equal(detalleDm({}), '')
})
