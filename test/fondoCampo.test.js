import test from 'node:test'
import assert from 'node:assert/strict'
import { escenaDeCampo, terrenoDeEscena } from '../src/lib/fondoCampo.js'
import { TERRENOS } from '../src/lib/masterPokemonFeats.js'
import { CLIMAS } from '../src/lib/clima.js'

test('sin terreno, el fondo de siempre', () => {
  assert.equal(escenaDeCampo(), null)
  assert.equal(escenaDeCampo({ terreno: 'Inventado' }), null)
  assert.equal(escenaDeCampo({ clima: 'lluvia' }), null)
})

test('todos los terrenos y climas tienen escena', () => {
  for (const terreno of TERRENOS) assert.ok(escenaDeCampo({ terreno })?.forma, terreno)
  for (const { clave } of CLIMAS) assert.ok(escenaDeCampo({ terreno: 'Forest', clima: clave }).velo, clave)
})

const party = [
  { id_personaje: 1, personaje_terreno: 'Forest', pokemons: [{ id_personaje_pokemon: 9, personaje_pokemon_terreno: 'Desert' }] },
  { id_personaje: 2, personaje_terreno: 'Arctic', pokemons: [] },
  { id_personaje: 3, personaje_terreno: 'Arctic', pokemons: [] },
  { id_personaje: 4, personaje_terreno: null },
]
test('el jugador ve el terreno de su Pokémon, o el suyo', () => {
  assert.equal(terrenoDeEscena({ party, personajeId: 1, pokemonInvocado: 9 }), 'Desert')
  assert.equal(terrenoDeEscena({ party, personajeId: '1' }), 'Forest')
  assert.equal(terrenoDeEscena({ party, personajeId: 4 }), null)
})
test('el espectador, el que más se repite', () => {
  assert.equal(terrenoDeEscena({ party }), 'Arctic')
  assert.equal(terrenoDeEscena({}), null)
})
