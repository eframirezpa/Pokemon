import test from 'node:test'
import assert from 'node:assert/strict'
import { fichasDelMapa } from '../src/lib/mapaFichas.js'

const party = [
  { id_personaje: 1, user_id: 10, nombre_personaje: 'Azul', pokemons: [
    { id_personaje_pokemon: 100, pokemon_apodo: 'Bulbi', pokemon_media_sprite: 'b.png' },
    { id_personaje_pokemon: 101, pokemon_apodo: 'Otro', pokemon_media_sprite: 'o.png' }] },
  { id_personaje: 2, user_id: 20, nombre_personaje: 'Hoja', pokemons: [] },
  { id_personaje: 3, user_id: 10, nombre_personaje: 'Viejo de Azul', pokemons: [] },
]
const presentes = [
  { role: 'master', user_id: 99 },
  { role: 'trainer', user_id: 10, personaje_id: 1, avatar_face_url: '/avatars/a.png', pokemon_invocado: 100 },
  { role: 'trainer', user_id: 20, personaje_id: 2 },
]
const campo = {
  activePokemons: [
    { uid: '50', name: 'Arbok', sprite: 'arbok.png', hidden: false, hp_current: 30, hp_max: 45 },
    { uid: '51', name: 'Gastly', sprite: 'gastly.png', hidden: true, hp_current: 16, hp_max: 16 },
    { uid: '52', name: 'En su bola', sprite: 'x.png', inBall: true }],
  activeNpcs: [{ uid: '60', name: 'Bandido', avatar: 'bandido.png', hidden: true }],
}
const claves = (fs) => fs.map(f => f.clave).sort()

test('el jugador ve su entrenador, su invocado, a los demás y el campo del DM', () => {
  const fs = fichasDelMapa({ party, presentes, ...campo, userId: 10, personajeId: 1, pokemonInvocado: 100 })
  assert.deepEqual(claves(fs), ['campo:50', 'campo:51', 'campo:60', 'personaje:1', 'personaje:2', 'pokemon:100'])
  assert.deepEqual(fs.filter(f => f.mia).map(f => f.clave).sort(), ['personaje:1', 'pokemon:100'])
})

test('lo oculto del DM sale como silueta sin nombre para el jugador, y tal cual para el DM', () => {
  const j = fichasDelMapa({ party, presentes, ...campo, userId: 10, personajeId: 1 })
  const g = j.find(f => f.clave === 'campo:51')
  assert.equal(g.nombre, '???'); assert.equal(g.forma, 'silueta'); assert.ok(!g.imagen.includes('gastly'))
  assert.equal(j.find(f => f.clave === 'campo:60').nombre, '???')
  assert.equal(j.find(f => f.clave === 'campo:50').nombre, 'Arbok')
  const dm = fichasDelMapa({ party, presentes, ...campo, isMaster: true, userId: 99 })
  const gd = dm.find(f => f.clave === 'campo:51')
  assert.equal(gd.nombre, 'Gastly'); assert.equal(gd.imagen, 'gastly.png'); assert.ok(gd.oculta)
  assert.ok(dm.every(f => f.mia))
})

test('lo que está en la pokébola no tiene token', () => {
  assert.ok(!claves(fichasDelMapa({ party, presentes, ...campo, isMaster: true })).includes('campo:52'))
})

test('el invocado propio manda sobre lo que diga la presencia', () => {
  const fs = fichasDelMapa({ party, presentes, userId: 10, personajeId: 1, pokemonInvocado: 101 })
  assert.ok(claves(fs).includes('pokemon:101') && !claves(fs).includes('pokemon:100'))
  const sin = fichasDelMapa({ party, presentes, userId: 10, personajeId: 1, pokemonInvocado: null })
  assert.ok(!sin.some(f => f.tipo === 'pokemon'))
})

test('el invocado de otro sale del aviso más reciente, no de su presencia vieja', () => {
  const fs = fichasDelMapa({ party, presentes, invocados: { 1: null }, userId: 20, personajeId: 2 })
  assert.ok(!fs.some(f => f.tipo === 'pokemon'))
})

test('quien se desconecta conserva su token; sin token y sin estar, no sale', () => {
  const solos = [presentes[0]]
  assert.deepEqual(claves(fichasDelMapa({ party, presentes: solos, isMaster: true })), [])
  const fs = fichasDelMapa({ party, presentes: solos, isMaster: true, tokens: [{ tipo: 'personaje', ref: 2, col: 4, fila: 5 }] })
  assert.deepEqual(claves(fs), ['personaje:2'])
  assert.deepEqual(fs[0].token, { col: 4, fila: 5 })
})

test('otro personaje del mismo usuario no es "mío" si no es con el que juego', () => {
  const fs = fichasDelMapa({ party, presentes, userId: 10, personajeId: 1, tokens: [{ tipo: 'personaje', ref: 3, col: 0, fila: 0 }] })
  assert.equal(fs.find(f => f.clave === 'personaje:3').mia, false)
  assert.equal(fs.find(f => f.clave === 'personaje:1').mia, true)
})

test('sin colocar, token es null', () => {
  const fs = fichasDelMapa({ party, presentes, userId: 10, personajeId: 1 })
  assert.ok(fs.every(f => f.token === null))
})

test('sin conexión con la mesa, el jugador sigue viendo lo suyo', () => {
  const fs = fichasDelMapa({ party, presentes: [], userId: 10, personajeId: 1, pokemonInvocado: 100, avatarPropio: '/avatars/yo.png' })
  assert.deepEqual(claves(fs), ['personaje:1', 'pokemon:100'])
  assert.equal(fs[0].imagen, '/avatars/yo.png')
  assert.ok(fs.every(f => f.mia))
})

test('la vida de lo oculto no se le dice al jugador', () => {
  const j = fichasDelMapa({ party, presentes, ...campo, userId: 10, personajeId: 1 })
  assert.deepEqual(j.find(f => f.clave === 'campo:50').vida, { hp: 30, max: 45 })
  assert.equal(j.find(f => f.clave === 'campo:51').vida, null)
  const dm = fichasDelMapa({ party, presentes, ...campo, isMaster: true })
  assert.deepEqual(dm.find(f => f.clave === 'campo:51').vida, { hp: 16, max: 16 })
})

test('vida de la party: la actual sobre la máxima, sin pasarse ni bajar de cero', () => {
  const p2 = [{ id_personaje: 1, user_id: 10, nombre_personaje: 'Azul', personaje_hp: 20, personaje_current_hp: 27, pokemons: [
    { id_personaje_pokemon: 100, pokemon_apodo: 'Bulbi', pokemon_hp: 16, pokemon_current_hp: -3 }] }]
  const fs = fichasDelMapa({ party: p2, presentes, userId: 10, personajeId: 1, pokemonInvocado: 100 })
  assert.deepEqual(fs.find(f => f.tipo === 'personaje').vida, { hp: 20, max: 20 })
  assert.deepEqual(fs.find(f => f.tipo === 'pokemon').vida, { hp: 0, max: 16 })
  assert.equal(fs.find(f => f.tipo === 'pokemon').especie, 'pokemon')
})

// ── Etapa 2: tamaño, estados y turno ──
test('el lado sale de la talla, y puesto en el mapa manda el que guardó el servidor', () => {
  const grande = { ...campo, activePokemons: [{ uid: '50', name: 'Onix', talla: 'Huge', hp_current: 5, hp_max: 10 }] }
  assert.equal(fichasDelMapa({ party, presentes, ...grande, isMaster: true }).find(f => f.clave === 'campo:50').lado, 3)
  const f = fichasDelMapa({ party, presentes, ...grande, isMaster: true, tokens: [{ tipo: 'campo', ref: 50, col: 1, fila: 2, lado: 2 }] }).find(x => x.clave === 'campo:50')
  assert.equal(f.lado, 2)
  assert.deepEqual(f.token, { col: 1, fila: 2 })
})

test('los estados salen como claves; de lo oculto del DM el jugador no ve ninguno', () => {
  const c = { activePokemons: [
    { uid: '50', name: 'Arbok', estados: 'quemado,confuso', hp_current: 1, hp_max: 2 },
    { uid: '51', name: 'Gastly', hidden: true, estados: 'dormido', hp_current: 1, hp_max: 2 }], activeNpcs: [] }
  const j = fichasDelMapa({ party, presentes, ...c, userId: 10, personajeId: 1 })
  assert.deepEqual(j.find(f => f.clave === 'campo:50').estados, ['quemado', 'confuso'])
  assert.deepEqual(j.find(f => f.clave === 'campo:51').estados, [])
  const dm = fichasDelMapa({ party, presentes, ...c, isMaster: true })
  assert.deepEqual(dm.find(f => f.clave === 'campo:51').estados, ['dormido'])
})

test('en su turno se marcan el entrenador y su Pokémon; en el del DM, todo lo suyo', () => {
  const de = (turno) => fichasDelMapa({ party, presentes, ...campo, userId: 20, personajeId: 2, turno }).filter(f => f.enTurno).map(f => f.clave).sort()
  assert.deepEqual(de({ user_id: 10 }), ['personaje:1', 'pokemon:100'])
  assert.deepEqual(de({ es_master: true, user_id: 99 }), ['campo:50', 'campo:51', 'campo:60'])
  assert.deepEqual(de(null), [])
  // party tiene dos personajes del usuario 10: con el personaje en la iniciativa, solo ese
  const con3 = fichasDelMapa({ party, presentes, isMaster: true, tokens: [{ tipo: 'personaje', ref: 3, col: 0, fila: 0 }], turno: { user_id: 10, personaje_id: 1 } })
  assert.deepEqual(con3.filter(f => f.enTurno).map(f => f.clave).sort(), ['personaje:1', 'pokemon:100'])
})

// ── Etapa 3: la niebla esconde lo del DM, no a la party ──
import { sinLoTapado } from '../src/lib/mapaFichas.js'
import { pintarCapa } from '../src/lib/mapa.js'

test('bajo la niebla el jugador no ve lo del DM; a los suyos sí', () => {
  const tokens = [
    { tipo: 'campo', ref: 50, col: 0, fila: 0, lado: 1 }, { tipo: 'campo', ref: 51, col: 5, fila: 5, lado: 2 },
    { tipo: 'personaje', ref: 2, col: 9, fila: 9, lado: 1 }]
  const fs = fichasDelMapa({ party, presentes, ...campo, userId: 10, personajeId: 1, tokens })
  const ver = (bits) => claves(sinLoTapado(fs, bits, 10)).filter(c => c.startsWith('campo') && fs.find(f => f.clave === c).token)
  assert.deepEqual(ver(null), [])
  assert.deepEqual(ver(pintarCapa(null, 10, 10, { col: 0, fila: 0, ancho: 1, alto: 1 }, true)), ['campo:50'])
  // Basta una casilla revelada de las cuatro que ocupa
  assert.deepEqual(ver(pintarCapa(null, 10, 10, { col: 6, fila: 6, ancho: 1, alto: 1 }, true)), ['campo:51'])
  assert.ok(claves(sinLoTapado(fs, null, 10)).includes('personaje:2'))
})
