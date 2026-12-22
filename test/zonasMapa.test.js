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
  assert.deepEqual(leerZona(clave), { mapa: '12', tipo: 'Ice', area: punto })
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
