import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { actorDeTurno, alAzarEstable, colorJugador, lugarEntrada, COLOR_NPC } from '../src/lib/actorTurno.js'
import { siluetaDe, TOTAL_SILUETAS } from '../src/lib/siluetas.js'

const npcs = [{ uid: '1', name: 'A', avatar: 'a.png', hp_current: 5 }, { uid: '2', name: 'B', avatar: 'b.png', hp_current: 5 }, { uid: '3', name: 'C', avatar: 'c.png', hp_current: 0 }]
const dm = { turno: { clave: 'u9', es_master: true }, ronda: 2, puesto: 1 }

test('el NPC del DM es el mismo en toda la mesa y va de negro', () => {
  const a = actorDeTurno({ ...dm, npcs }), b = actorDeTurno({ ...dm, npcs: [...npcs].reverse() })
  assert.deepEqual(a, b)
  assert.equal(a.color, COLOR_NPC)
  assert.notEqual(a.avatar, '/avatars/c.png')
})
test('si otro sale del campo, el elegido no cambia', () => {
  const e = alAzarEstable(npcs, 'k')
  for (const n of npcs.filter(x => x !== e)) assert.equal(alAzarEstable(npcs.filter(x => x !== n), 'k'), e)
})
test('el azar reparte: en varias rondas salen NPC distintos', () => {
  const s = new Set(Array.from({ length: 30 }, (_, i) => actorDeTurno({ ...dm, ronda: i, npcs }).avatar))
  assert.equal(s.size, 2)
})
test('lo oculto no deja pasar ni avatar, ni sprite, ni talla', () => {
  const a = actorDeTurno({ ...dm, npcs: [{ ...npcs[0], hidden: true }], pokemons: [{ uid: '7', name: 'X', sprite: 'secreto.png', talla: 'Huge', hidden: true, hp_current: 4 }] })
  assert.equal(a.incognito, true)
  assert.ok(!/secreto|a\.png|Huge|"X"|"A"/.test(JSON.stringify(a)))
})
test('sin NPC en el campo sale el desconocido; sin turno, nadie', () => {
  assert.equal(actorDeTurno({ ...dm }).incognito, true)
  assert.equal(actorDeTurno({ turno: null }), null)
})
test('el jugador sale con su Pokémon, salvo si está debilitado', () => {
  const j = (hp) => actorDeTurno({ turno: { clave: 'u4', user_id: 4 }, ronda: 1, puesto: 0,
    jugadores: [{ id: 8, userId: 4, nombre: 'Azul', avatar: 'x.png', pokemon: { id: 3, sprite: 's.png', hp, hpMax: 9 } }] })
  assert.equal(j(5).pokemon.sprite, 's.png')
  assert.equal(j(0).pokemon, null)
})
test('cada jugador tiene su color, sin repetir hasta diez, y ninguno va de negro', () => {
  const ids = [133, 4, 88, 134, 135, 12, 9, 200, 1, 77]
  const colores = ids.map(i => colorJugador(i, ids))
  assert.equal(new Set(colores).size, 10)
  assert.ok(!colores.includes(COLOR_NPC))
  assert.equal(colorJugador(88, [...ids].reverse()), colorJugador(88, ids))
})
test('las siluetas existen y cada criatura conserva la suya', () => {
  for (let i = 1; i <= TOTAL_SILUETAS; i++) assert.ok(existsSync(new URL(`../public/siluetas/${i}.svg`, import.meta.url)))
  assert.equal(siluetaDe('campo'), siluetaDe('campo'))
  assert.equal(new Set(Array.from({ length: 60 }, (_, i) => siluetaDe(i))).size, TOTAL_SILUETAS)
})
test('el óvalo no pisa la party', () => {
  const pc = lugarEntrada({ w: 1920, h: 900, total: 7, porFila: 4, escala: 0.9 })
  assert.ok(pc.arriba + 210 * pc.escala <= 900 - 16 - 2 * 166 * 0.9)
  const tv = lugarEntrada({ w: 768, h: 760, total: 7, porFila: 1, escala: 0.6 })
  assert.ok(tv.izquierda >= 72 + 200 * 0.6)
  assert.equal(lugarEntrada({ w: 375, h: 600, esCelular: true, total: 7 }).izquierda, 148)
})
test('Rave Stark sale de nórdico y Snow con su nieve; los demás, no', () => {
  const de = (nombre, especial) => actorDeTurno({ turno: { clave: 'u4', user_id: 4 }, ronda: 1, puesto: 0,
    jugadores: [{ id: 8, userId: 4, nombre, pokemon: { id: 3, sprite: 's.png', hp: 5, hpMax: 9, especial } }] })
  assert.equal(de(' rave stark ', 'snow').estilo, 'nordico')
  assert.equal(de('Rave Stark', 'snow').pokemon.hielo, true)
  assert.equal(de('Rave Stark', null).pokemon.hielo, false)
  assert.equal(de('Rave Calvito', null).estilo, null)
})
