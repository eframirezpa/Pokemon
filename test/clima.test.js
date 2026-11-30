import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modoDanoPorClima, ajusteDanoClima, bonoAcPorClima, danoClimaFinTurno, climaConCausante } from '../src/lib/clima.js'

test('sol y lluvia: ventaja y desventaja en el daño de Fuego y Agua', () => {
  assert.equal(modoDanoPorClima('sol', 'Fire'), 'ventaja')
  assert.equal(modoDanoPorClima('sol', 'Water'), 'desventaja')
  assert.equal(modoDanoPorClima('lluvia', 'Water'), 'ventaja')
  assert.equal(modoDanoPorClima('lluvia', 'Fire'), 'desventaja')
  assert.equal(modoDanoPorClima('sol', 'Grass'), null)
  assert.equal(modoDanoPorClima('arena', 'Fire'), null)
  assert.equal(modoDanoPorClima(null, 'Fire'), null)
})

test('la ventaja del clima y la desventaja de Quemado se anulan', () => {
  const v = ajusteDanoClima({ clima: 'sol', tipoMove: 'Fire' })
  assert.ok(v.mayorDeDos); assert.equal(v.menorDeDos, null)
  const anulado = ajusteDanoClima({ clima: 'sol', tipoMove: 'Fire', quemado: 'Quemado' })
  assert.equal(anulado.mayorDeDos, null); assert.equal(anulado.menorDeDos, null); assert.ok(anulado.nota)
  // Desventaja del clima + Quemado: sigue siendo la menor de dos
  const doble = ajusteDanoClima({ clima: 'sol', tipoMove: 'Water', quemado: 'Quemado' })
  assert.ok(doble.menorDeDos); assert.equal(doble.mayorDeDos, null)
  // Sin clima que afecte, Quemado se queda como estaba
  assert.equal(ajusteDanoClima({ clima: 'niebla', tipoMove: 'Fire', quemado: 'Quemado' }).menorDeDos, 'Quemado')
  // Una curación no lleva nada de esto
  assert.deepEqual(ajusteDanoClima({ clima: 'sol', tipoMove: 'Fire', quemado: 'Quemado', curacion: true }), { menorDeDos: null, mayorDeDos: null, nota: null })
})

test('+1 AC: Roca en la arena, Hielo en la nieve', () => {
  assert.equal(bonoAcPorClima('arena', ['Rock', 'Ground']).bono, 1)
  assert.equal(bonoAcPorClima('nieve', ['Water', 'Ice']).bono, 1)
  assert.equal(bonoAcPorClima('arena', ['Ice']).bono, 0)
  assert.equal(bonoAcPorClima('granizo', ['Ice']).bono, 0)
  assert.equal(bonoAcPorClima(null, ['Rock']).bono, 0)
})

test('arena y granizo hacen daño solo si los provocó un Pokémon, y no a los de su tipo', () => {
  const meta = { causante: { nombre: 'Tyranitar', nivel: 9, tipos: ['Rock', 'Dark'] } }
  assert.equal(danoClimaFinTurno('arena', null, ['Fire']), null)                 // nadie lo provocó
  assert.equal(danoClimaFinTurno('arena', meta, ['Fire']).dano, 4)               // mitad del nivel, hacia abajo
  assert.equal(danoClimaFinTurno('arena', meta, ['Fire']).tipo, 'Roca')
  assert.equal(danoClimaFinTurno('arena', meta, ['Water', 'Dark']), null)        // comparte tipo con el causante
  assert.equal(danoClimaFinTurno('granizo', meta, ['Fire']).tipo, 'Hielo')
  assert.equal(danoClimaFinTurno('sol', meta, ['Fire']), null)                   // ese clima no hace daño
  assert.equal(danoClimaFinTurno('arena', { causante: { nivel: 1, tipos: [] } }, ['Fire']).dano, 1)  // mínimo 1
  assert.equal(climaConCausante('arena'), true); assert.equal(climaConCausante('lluvia'), false)
})
