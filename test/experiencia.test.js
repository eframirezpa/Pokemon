import { test } from 'node:test'
import assert from 'node:assert/strict'
import { progresoXp } from '../src/lib/experiencia.js'

const U = new Map([[1, 0], [2, 200], [3, 800], [4, 2000]])

test('progreso dentro del nivel', () => {
  const p = progresoXp(500, 2, U)
  assert.equal(p.desde, 200); assert.equal(p.hasta, 800)
  assert.equal(p.pct, 50); assert.equal(p.falta, 300)
})
test('nivel máximo: barra llena y sin siguiente', () => {
  const p = progresoXp(5000, 4, U)
  assert.equal(p.pct, 100); assert.equal(p.hasta, null)
})
test('sin tabla no hay barra', () => {
  assert.equal(progresoXp(10, 1, null), null)
  assert.equal(progresoXp(10, 1, new Map()), null)
})
test('no se sale de 0..100', () => {
  assert.equal(progresoXp(0, 3, U).pct, 0)
  assert.equal(progresoXp(900, 2, U).pct, 100)
})
