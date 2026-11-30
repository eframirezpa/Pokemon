import test from 'node:test'
import assert from 'node:assert/strict'
import { repartirColumnas, repartirParty } from '../src/lib/columnasDm.js'

const n = (k) => Array(k).fill(90)
test('una columna mientras quepan', () => {
  assert.deepEqual(repartirColumnas(n(5), 500, 10), { corte: 5, scroll: false })
})
test('la segunda columna sale antes que el scroll y la primera se llena primero', () => {
  assert.deepEqual(repartirColumnas(n(7), 500, 10), { corte: 5, scroll: false })
  assert.deepEqual(repartirColumnas(n(10), 500, 10), { corte: 5, scroll: false })
})
test('con las dos llenas hay scroll y van parejas', () => {
  assert.deepEqual(repartirColumnas(n(14), 500, 10), { corte: 7, scroll: true })
})
test('sin permiso para dos columnas, scroll directo', () => {
  assert.deepEqual(repartirColumnas(n(7), 500, 10, false), { corte: 7, scroll: true })
})
test('party: se llena la fila y, sin sitio, encoge', () => {
  assert.deepEqual(repartirParty(5, 722, 455), { porFila: 3, escala: 1 })
  const t = repartirParty(5, 296, 430)
  assert.ok(t.escala < 1 && Math.ceil(5 / t.porFila) * 166 * t.escala <= 430)
})
