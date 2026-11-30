/**
 * Cómo repartir tarjetas en columnas: una si caben; si no, dos (llenando la
 * primera antes que la segunda); y si tampoco caben, dos parejas y con scroll.
 * Devuelve { corte, scroll }: las tarjetas 0..corte-1 van en la primera.
 */
export function repartirColumnas(altos, disponible, hueco = 8, permiteDos = true) {
  const suma = (l) => l.reduce((t, a) => t + a, 0) + Math.max(0, l.length - 1) * hueco
  const n = altos.length
  if (suma(altos) <= disponible) return { corte: n, scroll: false }
  if (!permiteDos || n < 2) return { corte: n, scroll: true }
  let corte = 1
  while (corte < n && suma(altos.slice(0, corte + 1)) <= disponible) corte++
  if (suma(altos.slice(corte)) <= disponible && suma(altos.slice(0, corte)) <= disponible) return { corte, scroll: false }
  // Parejas: el corte que deja la columna más alta lo más baja posible
  let mejor = 1, menor = Infinity
  for (let c = 1; c < n; c++) {
    const m = Math.max(suma(altos.slice(0, c)), suma(altos.slice(c)))
    if (m < menor) { menor = m; mejor = c }
  }
  return { corte: mejor, scroll: true }
}

/**
 * Cuántos compañeros por fila caben a la izquierda del propio y a qué escala,
 * para que la pila no pase de `altoMax`. Cada uno ocupa ~200 x 166 px.
 */
export function repartirParty(total, ancho, altoMax) {
  let r = { porFila: 1, escala: 1 }
  for (const escala of [1, 0.9, 0.8, 0.7, 0.6]) {
    const porFila = Math.max(1, Math.floor((ancho + 24 * escala) / (200 * escala)))
    r = { porFila, escala }
    const cabe = (ancho + 24 * escala) >= 200 * escala
    if (cabe && Math.ceil(total / porFila) * 166 * escala <= altoMax) break
  }
  return r
}
