import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dimensiones, dentro, calibracionValida, distanciaFt, celdaDePunto, esquinaDeCelda, normalizarOffset,
  celdaPorMedida, conToken, sinToken, ocupante, casillaLibreCerca, encajar, acotar, zoomEn, aImagen, vistaInicial,
} from '../src/lib/mapa.js'

const cal = { ancho: 1000, alto: 500, celda: 50, offsetX: 30, offsetY: 10 }

test('solo cuentan las casillas enteras', () => {
  assert.deepEqual(dimensiones({ ancho: 1000, alto: 500, celda: 50 }), { cols: 20, filas: 10 })
  assert.deepEqual(dimensiones(cal), { cols: 19, filas: 9 })
  assert.equal(dimensiones({ ancho: 1024, alto: 1024, celda: 1024 / 30 }).cols, 30)
})

test('calibración: mismos límites que el servidor', () => {
  assert.ok(calibracionValida(cal))
  assert.ok(!calibracionValida({ ...cal, celda: 4 }))
  assert.ok(!calibracionValida({ ancho: 8000, alto: 8000, celda: 8 }))
  assert.ok(!calibracionValida({ ancho: 1000, alto: 40, celda: 50 }))
})

test('de un punto de la imagen a su casilla, y de vuelta', () => {
  assert.deepEqual(celdaDePunto(cal, 30, 10), { col: 0, fila: 0 })
  assert.deepEqual(celdaDePunto(cal, 79.9, 59.9), { col: 0, fila: 0 })
  assert.deepEqual(celdaDePunto(cal, 80, 60), { col: 1, fila: 1 })
  assert.equal(celdaDePunto(cal, 10, 100), null)      // el margen de la izquierda no es tablero
  assert.equal(celdaDePunto(cal, 990, 100), null)     // ni la casilla cortada de la derecha
  assert.deepEqual(esquinaDeCelda(cal, 2, 3), { x: 130, y: 160 })
  assert.ok(dentro(cal, 18, 8) && !dentro(cal, 19, 8))
})

test('el desplazamiento se queda dentro de una casilla', () => {
  assert.equal(normalizarOffset(130, 50), 30)
  assert.equal(normalizarOffset(-10, 50), 40)
  assert.equal(normalizarOffset(50, 50), 0)
})

test('diagonales 5-10-5: la segunda diagonal cuesta el doble', () => {
  assert.equal(distanciaFt({ col: 0, fila: 0 }, { col: 1, fila: 1 }), 5)
  assert.equal(distanciaFt({ col: 0, fila: 0 }, { col: 3, fila: 3 }), 20)
  assert.equal(distanciaFt({ col: 2, fila: 5 }, { col: 6, fila: 3 }), 25)
})

test('casilla a partir de una medida: 300 px son 30 ft → casillas de 50 px', () => {
  assert.equal(celdaPorMedida({ x: 0, y: 0 }, { x: 300, y: 0 }, 30), 50)
  assert.equal(celdaPorMedida({ x: 0, y: 0 }, { x: 0, y: 0 }, 30), null)
  assert.equal(celdaPorMedida({ x: 0, y: 0 }, { x: 300, y: 0 }, 0), null)
})

test('cada criatura tiene un solo token', () => {
  let t = conToken([], { tipo: 'personaje', ref: 1, col: 0, fila: 0 })
  t = conToken(t, { tipo: 'pokemon', ref: 1, col: 1, fila: 0 })     // mismo número, otra cosa
  t = conToken(t, { tipo: 'personaje', ref: 1, col: 5, fila: 5 })
  assert.equal(t.length, 2)
  assert.equal(t.find(x => x.tipo === 'personaje').col, 5)
  assert.deepEqual(sinToken(t, 'personaje', 1).map(x => x.tipo), ['pokemon'])
})

test('ocupante no cuenta al que se está moviendo', () => {
  const t = [{ tipo: 'personaje', ref: 1, col: 2, fila: 2 }]
  assert.ok(ocupante(t, 2, 2))
  assert.equal(ocupante(t, 2, 2, 'personaje:1'), null)
  assert.equal(ocupante(t, 3, 2), null)
})

test('casilla libre más cercana', () => {
  const t = [{ tipo: 'personaje', ref: 1, col: 0, fila: 0 }]
  assert.deepEqual(casillaLibreCerca(cal, [], 0, 0), { col: 0, fila: 0 })
  const c = casillaLibreCerca(cal, t, 0, 0)
  assert.ok(Math.max(c.col, c.fila) === 1)
  const chico = { ancho: 100, alto: 50, celda: 50 }
  const lleno = [{ tipo: 'campo', ref: 1, col: 0, fila: 0 }, { tipo: 'campo', ref: 2, col: 1, fila: 0 }]
  assert.equal(casillaLibreCerca(chico, lleno, 0, 0), null)
})

test('encajar deja el mapa entero y centrado', () => {
  const v = encajar({ ancho: 500, alto: 500 }, { ancho: 1000, alto: 500 })
  assert.deepEqual(v, { k: 0.5, x: 0, y: 125 })
})

test('acotar no deja que el mapa se pierda', () => {
  const vista = { ancho: 500, alto: 500 }, mapa = { ancho: 1000, alto: 500 }
  assert.deepEqual(acotar({ k: 1, x: 300, y: 0 }, vista, mapa), { k: 1, x: 0, y: 0 })
  assert.deepEqual(acotar({ k: 1, x: -900, y: 0 }, vista, mapa), { k: 1, x: -500, y: 0 })
  // Más chico que la vista: centrado, se arrastre a donde se arrastre
  assert.deepEqual(acotar({ k: 0.25, x: 999, y: 999 }, vista, mapa), { k: 0.25, x: 125, y: 187.5 })
})

test('el zoom deja quieto el punto bajo el cursor y respeta los topes', () => {
  const vista = { ancho: 500, alto: 500 }, mapa = { ancho: 2000, alto: 2000 }
  const v0 = { k: 1, x: -500, y: -500 }
  const p = { x: 250, y: 250 }
  const antes = aImagen(v0, p)
  const v1 = zoomEn(v0, p, 2, vista, mapa)
  assert.equal(v1.k, 2)
  assert.deepEqual(aImagen(v1, p), antes)
  assert.equal(zoomEn(v0, p, 100, vista, mapa).k, 4)
  assert.equal(zoomEn(v0, p, 0.001, vista, mapa).k, 0.25)   // nunca más lejos que el mapa entero
})

test('vista inicial: el mapa entero, salvo que las casillas queden diminutas', () => {
  const mapa = { ancho: 1500, alto: 1000, celda: 50 }
  // Portátil: entero
  assert.deepEqual(vistaInicial({ ancho: 900, alto: 700 }, mapa), encajar({ ancho: 900, alto: 700 }, mapa))
  // Celular: entero serían casillas de 10 px; se acerca a 26 px sobre lo propio
  const cel = { ancho: 320, alto: 400 }
  const v = vistaInicial(cel, mapa, { celdaMinPx: 26, foco: { x: 1125, y: 125 } })
  assert.equal(v.k, 26 / 50)
  assert.equal(aImagen(v, { x: 160, y: 200 }).x, 1125)
  // ...sin salirse del mapa: el foco está cerca del borde de arriba
  assert.equal(v.y, 0)
  // Sin foco, al centro
  const c = vistaInicial(cel, mapa, { celdaMinPx: 26 })
  assert.deepEqual(aImagen(c, { x: 160, y: 200 }), { x: 750, y: 500 })
})

// ── Etapa 2: las criaturas grandes ocupan de verdad sus casillas ──
import { ladoDeTalla, cabe, seSolapan, anclaDePunto } from '../src/lib/mapa.js'

test('el lado sale de la talla', () => {
  assert.equal(ladoDeTalla('Large'), 2)
  assert.equal(ladoDeTalla(' huge '), 3)
  assert.equal(ladoDeTalla('Gargantuan'), 4)
  for (const t of ['Tiny', 'Small', 'Medium', 'Varies', '', null, undefined]) assert.equal(ladoDeTalla(t), 1)
})

test('un token grande tiene que caber entero', () => {
  assert.ok(cabe(cal, 17, 7, 2))
  assert.ok(!cabe(cal, 18, 7, 2))
  assert.ok(!cabe(cal, 17, 8, 2))
  assert.ok(cabe(cal, 18, 8))
})

test('dos tokens se pisan si comparten alguna casilla', () => {
  assert.ok(seSolapan({ col: 2, fila: 2, lado: 2 }, { col: 3, fila: 3 }))
  assert.ok(!seSolapan({ col: 2, fila: 2, lado: 2 }, { col: 4, fila: 3 }))
  const ts = [{ tipo: 'campo', ref: 1, col: 2, fila: 2, lado: 3 }]
  assert.equal(ocupante(ts, 4, 4)?.ref, 1)
  assert.equal(ocupante(ts, 5, 4), null)
  assert.equal(ocupante(ts, 4, 0, null, 2), null)
  assert.equal(ocupante(ts, 4, 1, null, 2)?.ref, 1)
  assert.equal(ocupante(ts, 3, 3, 'campo:1', 3), null)
})

test('el token grande queda centrado en donde se suelta, sin salirse', () => {
  // casilla (4, 2) con el desplazamiento de la cuadrícula: x = 30 + 4·50, y = 10 + 2·50
  assert.deepEqual(anclaDePunto(cal, 255, 135, 1), { col: 4, fila: 2 })
  assert.deepEqual(anclaDePunto(cal, 230, 110, 2), { col: 3, fila: 1 })
  assert.deepEqual(anclaDePunto(cal, 255, 135, 3), { col: 3, fila: 1 })
  assert.deepEqual(anclaDePunto(cal, 35, 15, 3), { col: 0, fila: 0 })
  assert.deepEqual(anclaDePunto(cal, 970, 450, 2), { col: 17, fila: 7 })
  assert.equal(anclaDePunto(cal, 5, 5, 2), null)
  assert.equal(anclaDePunto({ ancho: 100, alto: 100, celda: 50 }, 10, 10, 3), null)
})

test('la casilla libre más cercana cuenta con el tamaño del que llega', () => {
  const ts = [{ tipo: 'campo', ref: 1, col: 5, fila: 5, lado: 1 }]
  assert.deepEqual(casillaLibreCerca(cal, ts, 5, 5, 1), { col: 4, fila: 4 })
  const libre = casillaLibreCerca(cal, ts, 5, 5, 2)
  assert.ok(libre && !ocupante(ts, libre.col, libre.fila, null, 2) && cabe(cal, libre.col, libre.fila, 2))
})

// ── Etapa 3: capas por casilla (niebla y zonas) ──
import { leerCapa, escribirCapa, enCapa, capaEntera, pintarCapa, huellaEnCapa, rectDeCeldas } from '../src/lib/mapa.js'

test('una capa se pinta por rectángulos y va y vuelve de base64', () => {
  const bits = pintarCapa(null, 5, 3, { col: 1, fila: 1, ancho: 2, alto: 5 }, true)
  assert.ok(enCapa(bits, 5, 1, 1) && enCapa(bits, 5, 2, 2) && !enCapa(bits, 5, 0, 1) && !enCapa(bits, 5, 3, 1))
  assert.deepEqual([...leerCapa(escribirCapa(bits), 5, 3)], [...bits])
  // El mismo formato que guarda el servidor (Buffer → base64)
  assert.equal(escribirCapa(bits), Buffer.from(bits).toString('base64'))
  assert.equal(escribirCapa(pintarCapa(bits, 5, 3, { col: 0, fila: 0, ancho: 5, alto: 3 }, false)), null)
  assert.equal(leerCapa(escribirCapa(capaEntera(5, 3, true)), 10, 10), null)
  assert.equal(leerCapa('%%%', 5, 3), null)
  assert.equal(enCapa(null, 5, 0, 0), false)
})

test('huella de un token en una capa y rectángulo entre dos casillas', () => {
  const bits = pintarCapa(null, 6, 6, { col: 0, fila: 0, ancho: 3, alto: 3 }, true)
  assert.ok(huellaEnCapa(bits, 6, 1, 1, 2, true) && !huellaEnCapa(bits, 6, 2, 2, 2, true))
  assert.ok(huellaEnCapa(bits, 6, 2, 2, 2, false) && !huellaEnCapa(bits, 6, 3, 3, 2, false))
  assert.deepEqual(rectDeCeldas({ col: 5, fila: 1 }, { col: 2, fila: 4 }), { col: 2, fila: 1, ancho: 4, alto: 4 })
})

// ── Etapa 4: movimiento por turno ──
import { alcance, capaDeAlcance, claveTurno } from '../src/lib/mapa.js'

test('el alcance cuenta pasos en ocho direcciones y rodea lo que no deja pasar', () => {
  const libre = alcance({ cols: 5, filas: 5, desde: { col: 0, fila: 0 }, max: 2, paso: () => true })
  assert.equal(libre[1 * 5 + 1], 1)
  assert.equal(libre[2 * 5 + 2], -1)   // dos diagonales son tres pasos (5-10-5)
  assert.equal(libre[0 * 5 + 3], -1)
  // Lo que arrastra del turno: la próxima diagonal ya cuesta dos
  const par = new Uint8Array(25)
  const sigue = alcance({ cols: 5, filas: 5, desde: { col: 0, fila: 0 }, max: 3, paso: () => true, diag: 1, par })
  assert.equal(sigue[1 * 5 + 1], 2); assert.equal(par[1 * 5 + 1], 0)
  assert.equal(sigue[2 * 5 + 2], 3); assert.equal(par[2 * 5 + 2], 1)
  const muro = alcance({ cols: 5, filas: 5, desde: { col: 0, fila: 0 }, max: 20, paso: (c, f) => c !== 1 || f === 4 })
  assert.equal(muro[0 * 5 + 1], -1)
  assert.equal(muro[0 * 5 + 2], 9)
  assert.equal(claveTurno({ ronda: 2, turno: 3 }), '2.3')
})

test('la capa de alcance cubre la huella del token en cada esquina a la que llega', () => {
  const dist = alcance({ cols: 4, filas: 4, desde: { col: 0, fila: 0 }, max: 1, paso: (c, f) => c <= 2 && f <= 2 })
  const una = capaDeAlcance(dist, 4, 4, 1), dos = capaDeAlcance(dist, 4, 4, 2)
  assert.ok(enCapa(una, 4, 1, 1) && !enCapa(una, 4, 2, 2))
  assert.ok(enCapa(dos, 4, 2, 2) && !enCapa(dos, 4, 3, 3))
})

test('etapa 6: terreno difícil, modos de moverse y correr', async () => {
  const { alcance, velocidades, piesDeTurno, MODOS_AEREOS } = await import('../src/lib/mapa.js')
  let d = alcance({ cols: 5, filas: 1, desde: { col: 0, fila: 0 }, max: 4, paso: () => true, costo: (c) => (c === 2 ? 2 : 1) })
  assert.deepEqual([...d], [0, 1, 3, 4, -1])
  // Rodear sale más barato que pisar lo difícil
  d = alcance({ cols: 3, filas: 2, desde: { col: 0, fila: 0 }, max: 5, paso: () => true, costo: (c, f) => (c === 1 && f === 0 ? 2 : 1) })
  assert.equal(d[2], 3); assert.equal(d[1], 2)
  // Sin costo es el de siempre
  d = alcance({ cols: 4, filas: 1, desde: { col: 0, fila: 0 }, max: 2, paso: () => true })
  assert.deepEqual([...d], [0, 1, 2, -1])
  assert.deepEqual(velocidades([['Walking', '30ft'], ['Flying', 40], [null, null]]), [{ modo: 'walking', ft: 30 }, { modo: 'flying', ft: 40 }])
  const v = [{ modo: 'walking', ft: 30 }, { modo: 'flying', ft: 45 }]
  assert.equal(piesDeTurno(v, 'walking'), 30)
  assert.equal(piesDeTurno(v, null), 45)
  assert.equal(piesDeTurno(v, 'flying', { mitad: true, corrio: true }), 44)
  assert.ok(MODOS_AEREOS.includes('hover'))
})
