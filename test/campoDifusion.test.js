import test from 'node:test'
import assert from 'node:assert/strict'
import { sinMoves, conMovesDe } from '../src/lib/campoDifusion.js'

test('el campo se difunde sin movimientos y quien ya los tenía los conserva', () => {
  const campo = [{ uid: '1', name: 'A', hp_current: 9, moves: [{ move_name: 'Tackle' }] }, { uid: '2', name: 'B', moves: [] }]
  const viaja = sinMoves(campo)
  assert.deepEqual(viaja, [{ uid: '1', name: 'A', hp_current: 9 }, { uid: '2', name: 'B' }])
  assert.equal(campo[0].moves.length, 1, 'no toca la lista del DM')
  // llega con la vida nueva: los movimientos siguen
  const llega = [{ uid: '1', name: 'A', hp_current: 3 }, { uid: '3', name: 'C' }]
  assert.deepEqual(conMovesDe(llega, campo), [{ uid: '1', name: 'A', hp_current: 3, moves: [{ move_name: 'Tackle' }] }, { uid: '3', name: 'C' }])
  assert.deepEqual(conMovesDe(null, campo), [])
})
