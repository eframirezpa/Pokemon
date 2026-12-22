import test from 'node:test'
import assert from 'node:assert/strict'
import { rondasDeZona, claveZona, leerZona, zonasDeEfectos, casillasDeZona, pisaZona } from '../src/lib/zonasMapa.js'

test('zonas que duran: qué movimientos la dejan', () => {
  assert.equal(rondasDeZona({ move_name: 'Hail', move_duration: '5 rounds, concentration', move_description: 'When a non ice-type creature enters the area for the first time on a turn or starts its turn there' }), 5)
  assert.equal(rondasDeZona({ move_name: 'Smog', move_duration: '1 minute, concentration', move_description: 'Any creature that starts their turn in this area must' }), 10)
  assert.equal(rondasDeZona({ move_name: 'Electric Terrain', move_duration: '3 rounds', move_description: 'no grounded creatures\ninside the area can be asleep' }), 3)
  assert.equal(rondasDeZona({ move_name: 'Magic Room', move_duration: '5 rounds', move_description: 'suppress the effect of all held items' }), 5)
  // sin duración, efecto sobre las criaturas (no sobre el lugar) y los que se cargan un turno: no
  assert.equal(rondasDeZona({ move_name: 'Blizzard', move_duration: 'Instantaneous', move_description: 'creatures in the area' }), null)
  assert.equal(rondasDeZona({ move_name: 'Screech', move_duration: '1 minute', move_description: 'centered on you. The creatures must make a WIS save' }), null)
  assert.equal(rondasDeZona({ move_name: 'Razor Wind', move_duration: '1 round, concentration', move_description: 'On your next turn, each creature in the area' }), null)
})

test('zonas que duran: la clave guarda el área y se vuelve a leer igual', () => {
  const punto = { forma: 'punto', casillas: 6, origen: { col: 16, fila: 44, lado: 1 }, dir: { col: 20, fila: 40 }, cuadro: false }
  const clave = claveZona(12, punto, 'Ice')
  assert.equal(clave, 'zona:12:p:6:16,44,1:20,40:0:Ice')
  assert.ok(clave.length <= 60)
  assert.deepEqual(leerZona(clave), { mapa: '12', tipo: 'Ice', datos: { dc: null, mod: null, nivel: null, stab: null, bando: null }, area: punto })
  const cono = { forma: 'cono', casillas: 3, origen: { col: 5, fila: 5, lado: 2 }, dir: { dx: -1, dy: 1 }, cuadro: false }
  assert.deepEqual(leerZona(claveZona(3, cono, null)).area, cono)
  const radio = { forma: 'radio', casillas: 4, origen: { col: 9, fila: 9, lado: 1 }, dir: null, cuadro: false }
  assert.deepEqual(leerZona(claveZona(3, radio, 'Fairy')).area, radio)
  assert.equal(leerZona('campo-36'), null)
  assert.equal(claveZona(null, radio), null)
  // de la lista de efectos, solo las de ese mapa
  const efectos = [{ id_efecto: 1, efecto_nombre: 'Hail', objetivo_clave: clave }, { id_efecto: 2, efecto_nombre: 'Growl', objetivo_clave: 'pj-1' }, { id_efecto: 3, efecto_nombre: 'Smog', objetivo_clave: claveZona(99, radio) }]
  assert.deepEqual(zonasDeEfectos(efectos, 12).map(z => [z.id, z.nombre, z.tipo]), [[1, 'Hail', 'Ice']])
  // quién la pisa
  const cs = casillasDeZona(zonasDeEfectos(efectos, 12)[0], 60, 60)
  assert.equal(pisaZona(cs, { col: 20, fila: 40 }), true)
  assert.equal(pisaZona(cs, { col: 26, fila: 40 }), true)
  assert.equal(pisaZona(cs, { col: 27, fila: 40 }), false)
  assert.equal(pisaZona(cs, { col: 26, fila: 39 }, 2), true, 'una ficha grande que la toca con una esquina')
})

// ── Qué hace cada zona mientras dura ──
import { reglaDeZona, loteDeZona, zonaAfecta } from '../src/lib/zonasMapa.js'

const mv = (o) => ({ move_has_damage: 0, move_save_attribute: null, move_damage_level_1: null, move_damage_modifier: null, move_damage_type: null, ...o })

test('reglaDeZona: las tormentas piden la salvación al entrar y al TERMINAR el turno, solo a enemigos', () => {
  const r = reglaDeZona(mv({ move_name: 'Springtide Storm', move_save_attribute: 'CHA', move_has_damage: 1, move_damage_level_1: '4d4', move_damage_modifier: 'MOVE',
    move_description: 'Each enemy creature in the area makes a CHA saving throw. On a failed save, it takes 4d4 + MOVE fairy damage and has disadvantage until the end of its next turn. On a successful save, it takes half the damage.\nA creature also makes that save if it enters the area or ends it turn there.' }))
  assert.deepEqual(r.cuando, { entra: true, inicio: false, fin: true })
  assert.equal(r.quienes, 'enemigos')
  assert.deepEqual(r.resolver, { salvacion: true, dano: true })
})

test('reglaDeZona: Magma Storm y Smog, al empezar el turno', () => {
  const magma = reglaDeZona(mv({ move_name: 'Magma Storm', move_save_attribute: 'CON', move_has_damage: 1, move_damage_level_1: '3d8', move_description: 'Any creature that enters this area for the first time on their turn, or is in that area at the beginning of their turn must make a CON save' }))
  assert.deepEqual(magma.cuando, { entra: true, inicio: true, fin: false })
  assert.equal(magma.quienes, 'todos')
  const smog = reglaDeZona(mv({ move_name: 'Smog', move_save_attribute: 'CON', move_has_damage: 1, move_damage_level_1: '1d6', move_description: 'Any creature that starts their turn in this area must succeed on a CON save' }))
  assert.deepEqual(smog.cuando, { entra: false, inicio: true, fin: false })
})

test('reglaDeZona: Hail hace la mitad del nivel sin salvación y no toca a los de hielo', () => {
  const m = mv({ move_name: 'Hail', move_description: 'When a non ice-type creature enters the area for the first time on their turn, or begins their turn inside the area, they take an amount of ice damage equal to half your level, rounded up.' })
  const r = reglaDeZona(m)
  assert.deepEqual(r.salvo, ['Ice'])
  assert.deepEqual(r.resolver, { salvacion: false, dano: true, mitadNivel: true })
  assert.deepEqual(loteDeZona(m, r, 9), { dano: true, dados: { tipo: 'fijo', valor: 5 } })
  assert.equal(zonaAfecta(r, 'd', 'j', ['Ice', 'Water']), false)
  assert.equal(zonaAfecta(r, 'd', 'j', ['Fire']), true)
  const arena = reglaDeZona(mv({ move_name: 'Sandstorm', move_description: 'When a non rock-, steel-, or ground-type creature enters the area' }))
  assert.deepEqual(arena.salvo.sort(), ['Ground', 'Rock', 'Steel'])
})

test('reglaDeZona: un terreno sin disparador solo se pinta; los que curan se resuelven como curación', () => {
  const r = reglaDeZona(mv({ move_name: 'Psychic Terrain', move_description: 'Begininng at the end of your turn, for three rounds, all grounded creatures in the affected area are unable to use bonus actions.' }))
  assert.deepEqual(r.cuando, { entra: false, inicio: false, fin: false })
  assert.equal(r.resolver, null)
  const g = reglaDeZona(mv({ move_name: 'Grassy Terrain', move_description: 'grounded creatures in the affected area heal for an amount of hit points equal to their proficiency bonus at the end of their turn.' }))
  assert.equal(g.cuando.fin, true)
  assert.deepEqual(g.resolver, { cura: true, prof: true })
  const luna = reglaDeZona(mv({ move_name: 'Lunar Blessing', move_has_damage: 1, move_damage_level_1: '2d4', move_damage_type: 'Healing', move_description: 'when an allied creature (including yourself) starts its turn within 100 feet of you, they regain 2d4 + MOVE hit points' }))
  assert.equal(luna.quienes, 'aliados')
  assert.deepEqual(luna.resolver, { cura: true, quitaEstados: false })
})

test('reglaDeZona: Syrup Bomb después solo derriba; Poison Gas hace daño sin salvación', () => {
  assert.deepEqual(reglaDeZona(mv({ move_name: 'Syrup Bomb', move_save_attribute: 'DEX', move_has_damage: 1, move_damage_level_1: '1d10', move_description: 'A creature that enters the area or ends its turn there must make a DEX save, falling Prone on failure.' })).resolver, { salvacion: true, dano: false, estado: { estado: 'derribado', auto: true } })
  assert.deepEqual(reglaDeZona(mv({ move_name: 'Poison Gas', move_save_attribute: 'CON', move_has_damage: 1, move_damage_level_1: '1d4', move_description: 'Creatures that begin their turn in the area take 1d4 + MOVE poison damage and must succeed on a CON save against your Move DC or become poisoned.' })).resolver, { salvacion: true, dano: true, danoSiempre: true, estado: { estado: 'envenenado', auto: true } })
})

test('zonaAfecta: enemigos y aliados según el bando de quien la lanzó', () => {
  const enemigos = { quienes: 'enemigos', salvo: [] }, aliados = { quienes: 'aliados', salvo: [] }
  assert.equal(zonaAfecta(enemigos, 'd', 'd'), false)
  assert.equal(zonaAfecta(enemigos, 'd', 'j'), true)
  assert.equal(zonaAfecta(aliados, 'j', 'j'), true)
  assert.equal(zonaAfecta(aliados, 'j', 'd'), false)
  assert.equal(zonaAfecta(enemigos, null, 'd'), true)   // zona vieja, sin bando: se avisa
})

test('claveZona guarda con qué se resuelve y leerZona lo devuelve', () => {
  const area = { forma: 'punto', casillas: 4, origen: { col: 12, fila: 40, lado: 1 }, dir: { col: 20, fila: 44 }, cuadro: true }
  const clave = claveZona(2, area, 'Fairy', { dc: 15, mod: 4, nivel: 10, stab: 2, bando: 'd' })
  assert.ok(clave.length <= 60)
  assert.deepEqual(leerZona(clave).datos, { dc: 15, mod: 4, nivel: 10, stab: 2, bando: 'd' })
  assert.deepEqual(leerZona(claveZona(2, area, 'Fairy')).datos, { dc: null, mod: null, nivel: null, stab: null, bando: null })
  assert.deepEqual(leerZona(claveZona(2, area, 'Fairy', { dc: 13, bando: 'j' })).datos, { dc: 13, mod: null, nivel: null, stab: null, bando: 'j' })
})

import { desventajaPorLluvia } from '../src/lib/zonasMapa.js'

test('reglaDeZona: el estado al fallar, el margen de 5 y la desventaja de Springtide', () => {
  const tormenta = (nombre, cola) => reglaDeZona(mv({ move_name: nombre, move_save_attribute: 'DEX', move_has_damage: 1, move_damage_level_1: '4d4',
    move_description: `Each enemy creature in the area makes a saving throw. ${cola} A creature also makes that save if it enters the area or ends it turn there.` })).resolver
  assert.deepEqual(tormenta('Wildbolt Storm', 'On a failed save, it takes 4d4 + MOVE electric damage and becomes Paralyzed.').estado, { estado: 'paralizado', auto: true })
  assert.deepEqual(tormenta('Sandsear Storm', 'On a failed save, it takes 4d4 + MOVE ground damage and becomes Burned.').estado, { estado: 'quemado', auto: true })
  const prima = tormenta('Springtide Storm', 'On a failed save, it takes 4d4 + MOVE fairy damage and has disadvantage on all attack rolls it makes until the end of its next turn.')
  assert.equal(prima.efecto, 'desventajaAtaques')
  assert.equal(prima.estado, undefined)
  const smog = reglaDeZona(mv({ move_name: 'Smog', move_save_attribute: 'CON', move_has_damage: 1, move_damage_level_1: '1d6',
    move_description: 'Any creature that starts their turn in this area must succeed on a CON save, taking 1d6 + MOVE poison damage on a failure, or half as much on a success. Creatures that fail this save by 5 or more become poisoned.' })).resolver
  assert.deepEqual(smog.estado, { estado: 'envenenado', auto: true, margen: 5 })
})

test('desventajaPorLluvia: solo si el movimiento lo dice y llueve', () => {
  const m = { move_description: 'When used during the rain, creatures have\ndisadvantage on the save.' }
  assert.equal(desventajaPorLluvia(m, 'lluvia'), 'Lluvia')
  assert.equal(desventajaPorLluvia(m, 'sol'), null)
  assert.equal(desventajaPorLluvia({ move_description: 'nada' }, 'lluvia'), null)
})
