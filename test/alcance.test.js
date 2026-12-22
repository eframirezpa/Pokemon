import test from 'node:test'
import assert from 'node:assert/strict'
import { leerAlcance, alcanceDeArma, tieneTope, vetoDeAlcance, apuntarArea, ponerTablero, quitarTablero } from '../src/lib/alcance.js'
import { casillasEntre, direccionHacia, casillasDeArea } from '../src/lib/mapa.js'

// Todos los valores de move_range que hay en la base
const VALORES = {
  'Melee': { tipo: 'melee', ft: 5 }, '30ft': { tipo: 'distancia', ft: 30 }, 'Self': { tipo: 'propio' },
  '40ft': { tipo: 'distancia', ft: 40 }, '60ft': { tipo: 'distancia', ft: 60 }, '50ft': { tipo: 'distancia', ft: 50 },
  '80ft': { tipo: 'distancia', ft: 80 }, '100ft': { tipo: 'distancia', ft: 100 }, '20ft': { tipo: 'distancia', ft: 20 },
  '15ft': { tipo: 'distancia', ft: 15 }, '120ft': { tipo: 'distancia', ft: 120 }, '10ft': { tipo: 'distancia', ft: 10 },
  '150ft': { tipo: 'distancia', ft: 150 }, '5ft': { tipo: 'distancia', ft: 5 }, '45ft': { tipo: 'distancia', ft: 45 },
  '240ft': { tipo: 'distancia', ft: 240 }, '25ft': { tipo: 'distancia', ft: 25 }, '35ft': { tipo: 'distancia', ft: 35 },
  'Self (20ft radius)': { tipo: 'area', forma: 'radio', ft: 20 }, 'Self (30ft radius)': { tipo: 'area', forma: 'radio', ft: 30 },
  'Self (15ft radius)': { tipo: 'area', forma: 'radio', ft: 15 }, 'Self (5ft radius)': { tipo: 'area', forma: 'radio', ft: 5 },
  'Self (60ft radius)': { tipo: 'area', forma: 'radio', ft: 60 }, 'Self (50ft radius)': { tipo: 'area', forma: 'radio', ft: 50 },
  'Self (40ft radius)': { tipo: 'area', forma: 'radio', ft: 40 }, 'Self (10ft radius)': { tipo: 'area', forma: 'radio', ft: 10 },
  'Self (15 ft radius)': { tipo: 'area', forma: 'radio', ft: 15 }, 'Self (20 ft radius)': { tipo: 'area', forma: 'radio', ft: 20 },
  'Self (100f radius)': { tipo: 'area', forma: 'radio', ft: 100 },
  'Self (80ft line)': { tipo: 'area', forma: 'linea', ft: 80 }, 'Self (100ft line)': { tipo: 'area', forma: 'linea', ft: 100 },
  'Self (50ft line)': { tipo: 'area', forma: 'linea', ft: 50 }, 'Self (60ft line)': { tipo: 'area', forma: 'linea', ft: 60 },
  'Self (25ft line)': { tipo: 'area', forma: 'linea', ft: 25 }, 'Self (40ft line)': { tipo: 'area', forma: 'linea', ft: 40 },
  'Self (30ft cone)': { tipo: 'area', forma: 'cono', ft: 30 }, 'Self (15ft cone)': { tipo: 'area', forma: 'cono', ft: 15 },
  'Self (20ft cone)': { tipo: 'area', forma: 'cono', ft: 20 }, 'Self (60ft cone)': { tipo: 'area', forma: 'cono', ft: 60 },
  'Self (40ft cone)': { tipo: 'area', forma: 'cono', ft: 40 },
  'Melee (15ft reach)': { tipo: 'melee', ft: 15 }, 'Melee/20ft': { tipo: 'distancia', ft: 20 }, 'Melee/60ft': { tipo: 'distancia', ft: 60 },
  '30ft, self': { tipo: 'distancia', ft: 30 }, 'Varies': { tipo: 'libre' },
}

test('leerAlcance entiende todos los move_range de la base', () => {
  for (const [texto, esperado] of Object.entries(VALORES)) assert.deepEqual(leerAlcance(texto), esperado, texto)
  assert.deepEqual(leerAlcance(null), { tipo: 'libre' })
  assert.deepEqual(leerAlcance('algo raro'), { tipo: 'libre' })
})

test('alcanceDeArma: puño, cuerpo a cuerpo, arrojadiza, con alcance y a distancia', () => {
  assert.deepEqual(alcanceDeArma(null), { tipo: 'melee', ft: 5 })
  assert.deepEqual(alcanceDeArma({ weapon_type_is_melee: 1, weapon_type_range: null }), { tipo: 'melee', ft: 5 })
  assert.deepEqual(alcanceDeArma({ weapon_type_is_melee: 1, weapon_type_range: '20/60' }), { tipo: 'distancia', ft: 60, normal: 20 })
  assert.deepEqual(alcanceDeArma({ weapon_type_is_melee: 1, weapon_type_property_2: 'Reach' }), { tipo: 'melee', ft: 10 })
  assert.deepEqual(alcanceDeArma({ weapon_type_is_ranged: 1, weapon_type_range: '80/320' }), { tipo: 'distancia', ft: 320, normal: 80 })
  assert.deepEqual(alcanceDeArma({ weapon_type_is_ranged: 1, weapon_type_range: null }), { tipo: 'libre' })
  assert.equal(tieneTope({ tipo: 'melee', ft: 5 }), true)
  assert.equal(tieneTope({ tipo: 'area', forma: 'radio', ft: 20 }), false)
  assert.equal(tieneTope({ tipo: 'libre' }), false)
})

test('sin tablero no se frena nada; con él responde el tablero', () => {
  const o = { uid: 1 }
  assert.equal(vetoDeAlcance('pokemon', o, { tipo: 'melee', ft: 5 }), null)
  assert.equal(apuntarArea('pokemon', { tipo: 'area', forma: 'radio', ft: 20 }, 'x'), undefined)
  const t = { veto: () => 'lejos', apuntar: () => 'promesa' }
  ponerTablero(t)
  assert.equal(vetoDeAlcance('pokemon', o, { tipo: 'melee', ft: 5 }), 'lejos')
  // Sin tope de alcance también se pregunta (un muro en medio no deja), pero sin alcance que medir
  assert.equal(vetoDeAlcance('pokemon', o, { tipo: 'libre' }), 'lejos')
  assert.equal(vetoDeAlcance('pokemon', null, { tipo: 'melee', ft: 5 }), null)
  assert.equal(apuntarArea('pokemon', { tipo: 'area', forma: 'radio', ft: 20 }, 'x'), 'promesa')
  assert.equal(apuntarArea('pokemon', { tipo: 'melee', ft: 5 }, 'x'), undefined)
  quitarTablero({})   // otro tablero no lo quita
  assert.equal(vetoDeAlcance('pokemon', o, { tipo: 'melee', ft: 5 }), 'lejos')
  quitarTablero(t)
  assert.equal(vetoDeAlcance('pokemon', o, { tipo: 'melee', ft: 5 }), null)
})

test('casillasEntre: pegados 1 (diagonal también), con huellas grandes desde el borde', () => {
  assert.equal(casillasEntre({ col: 2, fila: 2 }, { col: 2, fila: 2 }), 0)
  assert.equal(casillasEntre({ col: 2, fila: 2 }, { col: 3, fila: 3 }), 1)
  assert.equal(casillasEntre({ col: 2, fila: 2 }, { col: 6, fila: 3 }), 4)
  assert.equal(casillasEntre({ col: 2, fila: 2, lado: 2 }, { col: 4, fila: 3 }), 1)
  assert.equal(casillasEntre({ col: 0, fila: 0, lado: 3 }, { col: 5, fila: 5, lado: 2 }), 4)   // tres en diagonal: 1 + 2 + 1 (5-10-5)
  assert.equal(casillasEntre({ col: 0, fila: 0, lado: 3 }, { col: 1, fila: 1 }), 0)
})

test('direccionHacia: las 8 direcciones', () => {
  const o = { col: 5, fila: 5 }
  assert.deepEqual(direccionHacia(o, { col: 9, fila: 5 }), { dx: 1, dy: 0 })
  assert.deepEqual(direccionHacia(o, { col: 9, fila: 6 }), { dx: 1, dy: 0 })
  assert.deepEqual(direccionHacia(o, { col: 8, fila: 8 }), { dx: 1, dy: 1 })
  assert.deepEqual(direccionHacia(o, { col: 5, fila: 1 }), { dx: 0, dy: -1 })
  assert.deepEqual(direccionHacia(o, { col: 2, fila: 2 }), { dx: -1, dy: -1 })
  assert.equal(direccionHacia(o, { col: 5, fila: 5 }), null)
})

test('casillasDeArea: radio, línea y cono', () => {
  const base = { cols: 20, filas: 20 }
  const o = { col: 10, fila: 10, lado: 1 }
  const clave = l => l.map(c => `${c.col},${c.fila}`).sort()
  // Radio de 1 casilla: las 8 de alrededor; de 2, 20 (las cuatro esquinas quedan a 3: diagonales 5-10-5)
  assert.equal(casillasDeArea({ ...base, forma: 'radio', casillas: 1, origen: o }).length, 8)
  assert.equal(casillasDeArea({ ...base, forma: 'radio', casillas: 2, origen: o }).length, 20)
  // En el borde se recorta al tablero
  assert.equal(casillasDeArea({ ...base, forma: 'radio', casillas: 1, origen: { col: 0, fila: 0, lado: 1 } }).length, 3)
  // Con huella 2×2: el anillo de alrededor
  assert.equal(casillasDeArea({ ...base, forma: 'radio', casillas: 1, origen: { col: 10, fila: 10, lado: 2 } }).length, 12)
  // Línea recta: tantas casillas como mide; en diagonal, lo que den las diagonales 5-10-5
  assert.deepEqual(clave(casillasDeArea({ ...base, forma: 'linea', casillas: 3, origen: o, dir: { dx: 1, dy: 0 } })), ['11,10', '12,10', '13,10'])
  assert.deepEqual(clave(casillasDeArea({ ...base, forma: 'linea', casillas: 3, origen: o, dir: { dx: -1, dy: -1 } })), ['8,8', '9,9'])   // en diagonal 15 ft son dos casillas (5 + 10)
  // De una huella 2×2 sale de dos casillas de ancho
  assert.equal(casillasDeArea({ ...base, forma: 'linea', casillas: 3, origen: { col: 10, fila: 10, lado: 2 }, dir: { dx: 0, dy: 1 } }).length, 6)
  // Cono de 3: 1 + 3 + 3
  assert.deepEqual(clave(casillasDeArea({ ...base, forma: 'cono', casillas: 3, origen: o, dir: { dx: 1, dy: 0 } })),
    ['11,10', '12,10', '12,11', '12,9', '13,10', '13,11', '13,9'])
  // Sin dirección, la línea y el cono no cubren nada
  assert.equal(casillasDeArea({ ...base, forma: 'cono', casillas: 3, origen: o }).length, 0)
  // El cono en diagonal no pisa lo que queda detrás
  const diag = casillasDeArea({ ...base, forma: 'cono', casillas: 3, origen: o, dir: { dx: 1, dy: 1 } })
  assert.ok(diag.length >= 5 && diag.every(c => c.col >= 10 && c.fila >= 10 && (c.col > 10 || c.fila > 10)))
})

test('etapa 8: línea de visión, larga distancia y el veto sin tope', async () => {
  const { lineaLibre, capaDeCasillas } = await import('../src/lib/mapa.js')
  const { desventajaDeAlcance, ponerTablero, quitarTablero } = await import('../src/lib/alcance.js')
  // Un muro en la columna 3, filas 0 a 2, de un tablero 8 × 5
  const muro = capaDeCasillas([{ col: 3, fila: 0 }, { col: 3, fila: 1 }, { col: 3, fila: 2 }], 8, 5)
  assert.equal(lineaLibre(null, 8, { col: 0, fila: 1 }, { col: 6, fila: 1 }), true)
  assert.equal(lineaLibre(muro, 8, { col: 0, fila: 1 }, { col: 6, fila: 1 }), false)   // lo cruza
  assert.equal(lineaLibre(muro, 8, { col: 0, fila: 4 }, { col: 6, fila: 4 }), true)    // pasa por debajo
  assert.equal(lineaLibre(muro, 8, { col: 0, fila: 0 }, { col: 2, fila: 2 }), true)    // del mismo lado
  assert.equal(lineaLibre(muro, 8, { col: 1, fila: 0, lado: 2 }, { col: 4, fila: 0 }), false)   // desde una huella 2×2
  // Larga distancia: solo si el arma tiene alcance normal y largo, y hay tablero que mida
  const arma = { tipo: 'distancia', ft: 320, normal: 80 }
  assert.equal(desventajaDeAlcance('trainer', { uid: 1 }, arma), null)
  const t = { veto: () => null, apuntar: () => undefined, lejos: (con, o, al) => `lejos de ${al.normal}` }
  ponerTablero(t)
  assert.equal(desventajaDeAlcance('trainer', { uid: 1 }, arma), 'lejos de 80')
  assert.equal(desventajaDeAlcance('trainer', { uid: 1 }, { tipo: 'melee', ft: 5 }), null)
  assert.equal(desventajaDeAlcance('trainer', null, arma), null)
  quitarTablero(t)
})

test('Struggle cuenta como cuerpo a cuerpo aunque la tabla no le ponga alcance', async () => {
  const { esMelee, rangoDe } = await import('../src/lib/alcance.js')
  assert.equal(esMelee({ move_name: 'Struggle', move_range: null }), true)
  assert.equal(esMelee({ move_id: 705, move_range: '' }), true)
  assert.equal(rangoDe({ move_name: 'Struggle' }), 'Melee')
  assert.equal(esMelee({ move_name: 'Tackle', move_range: 'Melee' }), true)
  assert.equal(esMelee({ move_name: 'Ember', move_range: '60ft' }), false)
})

test('a cuántos alcanza un movimiento: áreas que salen de uno, que caen en un punto y «hasta dos criaturas»', async () => {
  const { objetivosDeMovimiento: f } = await import('../src/lib/alcance.js')
  const de = (move_range, move_description) => f({ move_range, move_description })
  assert.deepEqual(de('Self (20ft radius)', ''), { tipo: 'area', forma: 'radio', ft: 20 })
  assert.deepEqual(de('40ft line', 'Each creature in the line'), { tipo: 'area', forma: 'linea', ft: 40 })
  // Flame Burst, Draco Meteor: el radio tal cual
  assert.deepEqual(de('40ft', 'Choose a point in range. Any creature within 5 feet of that point must make a DEX save'), { tipo: 'area', forma: 'punto', ft: 5, alcance: 40 })
  assert.deepEqual(de('80ft', 'All creatures in a 10-foot-radius circle, centered on a point within range'), { tipo: 'area', forma: 'punto', ft: 10, alcance: 80 })
  // «circle» es el diámetro; «cube», un cuadrado de ese lado
  assert.deepEqual(de('100ft', 'strikes down in a 60 foot circle, centered on a point within range'), { tipo: 'area', forma: 'punto', ft: 30, alcance: 100 })
  assert.deepEqual(de('100ft', 'the size of a 40-foot-cube centered on a point in range'), { tipo: 'area', forma: 'punto', ft: 20, alcance: 100, cuadro: true })
  assert.deepEqual(de('60ft', 'Make two ranged attacks against up to two creatures in range'), { tipo: 'varios', max: 2 })
  assert.deepEqual(de('Melee', 'All creatures\nwithin melee range must make a DEX save'), { tipo: 'area', forma: 'radio', ft: 5 })
  assert.deepEqual(de('50ft', 'damages all creatures within range for 1d8'), { tipo: 'area', forma: 'radio', ft: 50 })
  // Dragon Ascent, Glacial Lance, Sing y Terrain Pulse: el área está escrita de otra forma
  assert.deepEqual(de('100ft', 'Any creature within 10 feet of the target must make\na DEX save'), { tipo: 'area', forma: 'punto', ft: 10, alcance: 100 })
  assert.deepEqual(de('80ft', 'All other creatures within\n5ft of the straight-line path between you and the target must make a DEX save'), { tipo: 'area', forma: 'linea', ft: 80 })
  assert.deepEqual(de('30ft', 'creatures within 30 feet of you are affected in ascending order'), { tipo: 'area', forma: 'radio', ft: 30 })
  assert.deepEqual(de('Varies', 'then the range of this move is Self\n(30ft radius).'), { tipo: 'area', forma: 'radio', ft: 30 })
  // Swift, Origin Pulse, Precipice Blades: varios tiros sin decir «up to»
  assert.deepEqual(de('60ft', 'You fire two projectiles at any creature you choose in range'), { tipo: 'varios', max: 2 })
  assert.deepEqual(de('100ft', 'sending three beams of\nfocused light at any creature(s) in range'), { tipo: 'varios', max: 3 })
  assert.deepEqual(de('100ft', 'Make three ranged\nattack rolls against any creature(s) in range'), { tipo: 'varios', max: 3 })
  // Un punto sin área (Phantom Force) y un ataque normal: un solo objetivo
  assert.equal(de('80ft', 'reappear at a point in range and make a melee attack'), null)
  assert.equal(de('60ft', 'Make a ranged attack, doing 2d6'), null)
  assert.equal(de('Melee', 'Make a melee attack'), null)
})

test('el área que cae en un punto: la casilla elegida y lo que queda a esa distancia', async () => {
  const { casillasDeArea } = await import('../src/lib/mapa.js')
  const base = { forma: 'punto', origen: { col: 0, fila: 0, lado: 1 }, cols: 20, filas: 20 }
  assert.equal(casillasDeArea({ ...base, casillas: 1, dir: null }).length, 0)
  assert.equal(casillasDeArea({ ...base, casillas: 1, dir: { col: 10, fila: 10 } }).length, 9)        // 5 ft: 3 × 3
  assert.equal(casillasDeArea({ ...base, casillas: 1, dir: { col: 0, fila: 0 } }).length, 4)          // en la esquina del mapa
  assert.equal(casillasDeArea({ ...base, casillas: 2, dir: { col: 10, fila: 10 }, cuadro: true }).length, 25)
  assert.ok(casillasDeArea({ ...base, casillas: 2, dir: { col: 10, fila: 10 } }).length < 25)         // el círculo recorta las esquinas
})
