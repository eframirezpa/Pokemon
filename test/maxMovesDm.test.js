import test from 'node:test'
import assert from 'node:assert/strict'
import { maxMovesDe } from '../src/lib/masterPokemonWizard.js'

const extra = { bonos: [{ type: 'known_moves', llave: 'max_known_moves', value: '1' }] }
test('Pokémon del DM: 4 movimientos, uno más por Extra Move y 6 como mucho', () => {
  assert.equal(maxMovesDe([]), 4)
  assert.equal(maxMovesDe([{ bonos: [{ type: 'stat', llave: 'str', value: '1' }] }, extra]), 5)
  assert.equal(maxMovesDe([extra, extra]), 6)
  assert.equal(maxMovesDe([extra, extra, extra]), 6)
})
