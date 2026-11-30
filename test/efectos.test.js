import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rondasDeDuracion, rondasRestantes, textoRestante, porObjetivo, casillaDeTiempo, casillasDe, claveCampo, clavePokemon, clavePersonaje } from '../src/lib/efectos.js'
import { terminoDe, tituloDe } from '../src/lib/glosario.js'

test('duración a rondas: igual que en el servidor', () => {
  assert.equal(rondasDeDuracion('1 minute'), 10)
  assert.equal(rondasDeDuracion('Concentration, up to 1 minute'), 10)
  assert.equal(rondasDeDuracion('2 rounds'), 2)
  assert.equal(rondasDeDuracion('Instantaneous'), null)
  assert.equal(rondasDeDuracion(undefined), null)
})

test('lo que le queda a un efecto', () => {
  const e = { rondas: 10, ronda_fin: 12 }
  assert.equal(rondasRestantes(e, 3), 9)
  assert.equal(textoRestante(e, 3), '9 rondas')
  assert.equal(textoRestante(e, 11), '1 ronda')
  assert.equal(textoRestante(e, 12), 'se acaba este turno')
  // Fuera de combate no hay cuenta atrás: se dice cuánto dura
  assert.equal(rondasRestantes({ rondas: 10, ronda_fin: null }, 3), null)
  assert.equal(textoRestante({ rondas: 10, ronda_fin: null }, null), '10 rondas')
})

test('los efectos se agrupan por objetivo', () => {
  const m = porObjetivo([{ id_efecto: 1, objetivo_clave: claveCampo(7) }, { id_efecto: 2, objetivo_clave: clavePokemon(3) }, { id_efecto: 3, objetivo_clave: claveCampo(7) }])
  assert.equal(m['campo-7'].length, 2)
  assert.equal(m['pp-3'].length, 1)
  assert.equal(clavePersonaje(9), 'pj-9')
})

test('qué casilla gasta cada tiempo de movimiento', () => {
  assert.equal(casillaDeTiempo('1 action'), 'accion')
  assert.equal(casillaDeTiempo('1 bonus action'), 'adicional')
  assert.equal(casillaDeTiempo('1 reaction, which you take when…'), 'reaccion')
  assert.equal(casillaDeTiempo('1 minute'), null)
  assert.equal(casillaDeTiempo(''), null)
  assert.deepEqual(casillasDe({ acciones: { u1: { accion: true } } }, 'u1'), { accion: true, adicional: false, reaccion: false, movimiento: false })
  assert.deepEqual(casillasDe(null, 'u1'), { accion: false, adicional: false, reaccion: false, movimiento: false })
})

test('el glosario explica las siglas de la sala', () => {
  for (const s of ['PROF', 'AC', 'SR', 'EXH', 'DSTS', 'DSTF', 'INIT', 'STAB', 'PP', 'Hit Dice', 'poke lvs']) assert.ok(terminoDe(s), s)
  assert.match(tituloDe('exh'), /^Agotamiento/)
  assert.equal(terminoDe('WALKING'), null)
})
