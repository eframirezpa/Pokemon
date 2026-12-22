// Geometría del mapa de combate (plan-mapas-combate.md). Todo va por
// casillas: la imagen se calibra una vez y de ahí en adelante se habla de
// (columna, fila).
//
// La primera parte es la misma que back/src/lib/mapa.js: el cliente dibuja
// con estas reglas y el servidor valida con ellas. Si cambia una, cambia la
// otra. Sin nada del navegador: se prueba con node --test.

export const CELDA_MIN = 8
export const LADO_MAX = 400

/** Cuántas casillas ENTERAS caben. Las cortadas por el borde no cuentan. */
export const dimensiones = ({ ancho, alto, celda, offsetX = 0, offsetY = 0 }) => ({
  cols:  Math.max(0, Math.floor((ancho - offsetX) / celda + 1e-9)),
  filas: Math.max(0, Math.floor((alto - offsetY) / celda + 1e-9)),
})

/** ¿La casilla existe en este mapa? */
export const dentro = (cal, col, fila) => {
  const { cols, filas } = dimensiones(cal)
  return Number.isInteger(col) && Number.isInteger(fila) && col >= 0 && fila >= 0 && col < cols && fila < filas
}

/** ¿Vale esta calibración? (mismos límites que el servidor) */
export const calibracionValida = (cal) => {
  if (!(cal?.celda >= CELDA_MIN) || !(cal.ancho > 0) || !(cal.alto > 0)) return false
  const { cols, filas } = dimensiones(cal)
  return cols >= 1 && filas >= 1 && cols <= LADO_MAX && filas <= LADO_MAX
}

/**
 * Distancia en pies entre dos casillas con diagonales 5-10-5: la primera
 * diagonal cuesta un paso, la segunda dos, y así alternando.
 */
export const distanciaFt = (a, b, ftCelda = 5) => {
  const dc = Math.abs(a.col - b.col), df = Math.abs(a.fila - b.fila)
  return (Math.max(dc, df) + Math.floor(Math.min(dc, df) / 2)) * ftCelda
}

/**
 * Casillas entre dos huellas ({ col, fila, lado }), de borde a borde y con diagonales 5-10-5:
 * 0 si se pisan, 1 si están pegadas (diagonal incluida)
 */
export const casillasEntre = (a, b) => {
  const la = a.lado || 1, lb = b.lado || 1
  const hueco = (a0, an, b0, bn) => Math.max(0, b0 - (a0 + an - 1), a0 - (b0 + bn - 1))
  const dc = hueco(a.col, la, b.col, lb), df = hueco(a.fila, la, b.fila, lb)
  return Math.max(dc, df) + Math.floor(Math.min(dc, df) / 2)
}

/**
 * ¿Hay línea de visión entre dos huellas? De centro a centro, sin cruzar
 * ninguna casilla de `muro` (bits). Las casillas de las propias huellas no cuentan.
 */
export const lineaLibre = (muro, cols, a, b) => {
  if (!muro) return true
  const la = a.lado || 1, lb = b.lado || 1
  const ax = a.col + la / 2, ay = a.fila + la / 2, bx = b.col + lb / 2, by = b.fila + lb / 2
  const pasos = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4))
  const en = (h, l, c, f) => c >= h.col && c < h.col + l && f >= h.fila && f < h.fila + l
  for (let i = 1; i < pasos; i++) {
    const c = Math.floor(ax + ((bx - ax) * i) / pasos), f = Math.floor(ay + ((by - ay) * i) / pasos)
    if (en(a, la, c, f) || en(b, lb, c, f)) continue
    if (enCapa(muro, cols, c, f)) return false
  }
  return true
}

/** Una de las 8 direcciones { dx, dy } hacia donde queda `celda` vista desde el centro de la huella; null si está encima */
export const direccionHacia = (origen, celda) => {
  const c = (origen.lado || 1) / 2
  const vx = celda.col + 0.5 - (origen.col + c), vy = celda.fila + 0.5 - (origen.fila + c)
  if (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) return null
  const paso = Math.round(Math.atan2(vy, vx) / (Math.PI / 4))
  const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
  const [dx, dy] = DIR[((paso % 8) + 8) % 8]
  return { dx, dy }
}

/**
 * Las casillas que cubre un área que sale de `origen` ({ col, fila, lado }).
 * `casillas` = su tamaño en casillas. radio: todo lo que queda a esa distancia;
 * linea: del ancho de la huella, hacia `dir`; cono: se abre hacia `dir` (tan
 * ancho como lejos llega). La huella propia nunca cuenta.
 * punto: no sale del origen, cae en la casilla `dir` = { col, fila } (`cuadro`: un cuadrado en vez de un círculo).
 * @returns [{ col, fila }]
 */
export const casillasDeArea = ({ forma, casillas, origen, dir = null, cuadro = false, cols, filas }) => {
  const lado = origen.lado || 1, n = Math.max(0, Math.floor(casillas))
  const out = []
  // Cae en un punto (`dir` = { col, fila }, la casilla elegida): esa casilla y lo que queda a `n` de ella
  if (forma === 'punto') {
    if (!dir || dir.col == null) return out
    const p = { col: dir.col, fila: dir.fila, lado: 1 }
    for (let f = Math.max(0, p.fila - n); f <= Math.min(filas - 1, p.fila + n); f++) {
      for (let c = Math.max(0, p.col - n); c <= Math.min(cols - 1, p.col + n); c++) {
        if (cuadro || casillasEntre(p, { col: c, fila: f }) <= n) out.push({ col: c, fila: f })
      }
    }
    return out
  }
  if (!n || (forma !== 'radio' && !dir)) return out
  const cx = origen.col + lado / 2, cy = origen.fila + lado / 2
  const norma = dir ? Math.hypot(dir.dx, dir.dy) : 1
  for (let f = Math.max(0, origen.fila - n); f <= Math.min(filas - 1, origen.fila + lado - 1 + n); f++) {
    for (let c = Math.max(0, origen.col - n); c <= Math.min(cols - 1, origen.col + lado - 1 + n); c++) {
      const d = casillasEntre(origen, { col: c, fila: f })
      if (d < 1 || d > n) continue
      if (forma !== 'radio') {
        const vx = c + 0.5 - cx, vy = f + 0.5 - cy
        const a = (vx * dir.dx + vy * dir.dy) / norma            // a lo largo
        const p = Math.abs(vx * dir.dy - vy * dir.dx) / norma    // a lo ancho
        if (a <= 0) continue
        if (forma === 'linea' && p > lado / 2 - 0.01) continue
        if (forma === 'cono' && p > a / 2 + 0.01) continue
      }
      out.push({ col: c, fila: f })
    }
  }
  return out
}

/** Una capa de bits con esas casillas encendidas */
export const capaDeCasillas = (lista, cols, filas) => {
  const bits = new Uint8Array(bytesDeCapa(cols, filas))
  for (const { col, fila } of lista) { const j = fila * cols + col; bits[j >> 3] |= 1 << (j & 7) }
  return bits
}

// ── Solo del cliente: de píxeles de la imagen a casillas y vuelta ──

/** La casilla que contiene un punto de la imagen, o null si cae fuera del tablero */
export const celdaDePunto = (cal, x, y) => {
  const col = Math.floor((x - (cal.offsetX || 0)) / cal.celda)
  const fila = Math.floor((y - (cal.offsetY || 0)) / cal.celda)
  return dentro(cal, col, fila) ? { col, fila } : null
}

/** Esquina superior izquierda de una casilla, en píxeles de la imagen */
export const esquinaDeCelda = (cal, col, fila) => ({
  x: (cal.offsetX || 0) + col * cal.celda,
  y: (cal.offsetY || 0) + fila * cal.celda,
})

/** El desplazamiento siempre menor que una casilla: una casilla entera es la misma cuadrícula */
export const normalizarOffset = (v, celda) => (celda > 0 ? ((v % celda) + celda) % celda : 0)

/**
 * Tamaño de casilla a partir de una medida sobre el mapa: "entre estos dos
 * puntos hay tantos pies". Para mapas que no traen cuadrícula dibujada.
 */
export const celdaPorMedida = (a, b, pies, ftCelda = 5) => {
  const px = Math.hypot(b.x - a.x, b.y - a.y)
  const casillas = pies / ftCelda
  return casillas > 0 && px > 0 ? px / casillas : null
}

// ── Tokens ──

export const claveToken = (tipo, ref) => `${tipo}:${ref}`

/** La lista con ese token puesto o movido (cada criatura tiene uno solo) */
export const conToken = (tokens, token) => {
  const k = claveToken(token.tipo, token.ref)
  const resto = tokens.filter(t => claveToken(t.tipo, t.ref) !== k)
  return [...resto, token]
}

export const sinToken = (tokens, tipo, ref) => {
  const k = claveToken(tipo, ref)
  return tokens.filter(t => claveToken(t.tipo, t.ref) !== k)
}

/** Lado en casillas del token más grande */
export const LADO_TOKEN_MAX = 4

/**
 * Cuántas casillas de lado ocupa una criatura según su talla: Large 2×2,
 * Huge 3×3, Gargantuan 4×4 y el resto (también "Varies" y lo desconocido), una.
 * Igual que en el servidor, que es quien manda: lo guarda con el token.
 */
export const ladoDeTalla = (talla) =>
  ({ large: 2, huge: 3, gargantuan: 4 })[String(talla || '').trim().toLowerCase()] || 1

/** ¿Cabe entero en el mapa un token de `lado` casillas con su esquina en (col, fila)? */
export const cabe = (cal, col, fila, lado = 1) =>
  dentro(cal, col, fila) && dentro(cal, col + lado - 1, fila + lado - 1)

/** ¿Se pisan dos tokens? Cada uno es { col, fila, lado } */
export const seSolapan = (a, b) => {
  const la = a.lado || 1, lb = b.lado || 1
  return a.col < b.col + lb && b.col < a.col + la && a.fila < b.fila + lb && b.fila < a.fila + la
}

/**
 * Con quién chocaría un token de `lado` casillas puesto en (col, fila), o null.
 * `salvo` es la clave del que se está moviendo.
 */
export const ocupante = (tokens, col, fila, salvo = null, lado = 1) =>
  tokens.find(t => claveToken(t.tipo, t.ref) !== salvo && seSolapan({ col, fila, lado }, t)) || null

/**
 * La esquina que le toca a un token de `lado` casillas para quedar centrado en
 * un punto de la imagen, sin salirse del tablero. null si el punto cae fuera
 * o el token no cabe en este mapa.
 */
export const anclaDePunto = (cal, x, y, lado = 1) => {
  if (!celdaDePunto(cal, x, y)) return null
  const { cols, filas } = dimensiones(cal)
  if (lado > cols || lado > filas) return null
  const eje = (v, off, max) => Math.min(max - lado, Math.max(0, Math.floor((v - off) / cal.celda - (lado - 1) / 2)))
  return { col: eje(x, cal.offsetX || 0, cols), fila: eje(y, cal.offsetY || 0, filas) }
}

/** El sitio libre más cercano a una casilla para un token de `lado`, buscando en anillos; null si no hay */
export const casillaLibreCerca = (cal, tokens, col, fila, lado = 1) => {
  const { cols, filas } = dimensiones(cal)
  for (let r = 0; r <= Math.max(cols, filas); r++) {
    for (let df = -r; df <= r; df++) for (let dc = -r; dc <= r; dc++) {
      if (Math.max(Math.abs(dc), Math.abs(df)) !== r) continue
      const c = col + dc, f = fila + df
      if (cabe(cal, c, f, lado) && !ocupante(tokens, c, f, null, lado)) return { col: c, fila: f }
    }
  }
  return null
}

// ── Capas por casilla (niebla, zonas prohibidas) ──
// Un bit por casilla, fila a fila, en base64: igual que back/src/lib/mapa.js.
// `bits` es un Uint8Array o null (capa vacía: ningún bit puesto).

const bytesDeCapa = (cols, filas) => Math.ceil((cols * filas) / 8)

/** De base64 a bits; null si no hay nada o no es de este tamaño de tablero */
export const leerCapa = (b64, cols, filas) => {
  if (typeof b64 !== 'string' || !b64) return null
  let s
  try { s = atob(b64) } catch { return null }
  if (s.length !== bytesDeCapa(cols, filas)) return null
  const bits = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) bits[i] = s.charCodeAt(i)
  return bits
}

export const escribirCapa = (bits) => {
  if (!bits || !bits.some(b => b !== 0)) return null
  let s = ''
  for (let i = 0; i < bits.length; i++) s += String.fromCharCode(bits[i])
  return btoa(s)
}

export const enCapa = (bits, cols, col, fila) => {
  if (!bits) return false
  const i = fila * cols + col
  return ((bits[i >> 3] >> (i & 7)) & 1) === 1
}

export const capaEntera = (cols, filas, valor) => {
  const bits = new Uint8Array(bytesDeCapa(cols, filas))
  if (valor) for (let i = 0; i < cols * filas; i++) bits[i >> 3] |= 1 << (i & 7)
  return bits
}

/** Copia de la capa con un rectángulo { col, fila, ancho, alto } puesto a `valor` */
export const pintarCapa = (bits, cols, filas, rect, valor) => {
  const out = bits ? Uint8Array.from(bits) : new Uint8Array(bytesDeCapa(cols, filas))
  const c0 = Math.max(0, rect.col), f0 = Math.max(0, rect.fila)
  const c1 = Math.min(cols, rect.col + rect.ancho), f1 = Math.min(filas, rect.fila + rect.alto)
  for (let f = f0; f < f1; f++) for (let c = c0; c < c1; c++) {
    const i = f * cols + c
    if (valor) out[i >> 3] |= 1 << (i & 7)
    else out[i >> 3] &= ~(1 << (i & 7))
  }
  return out
}

/** De las casillas que ocupa un token: ¿tienen todas el bit puesto? (`todas`) ¿o alguna? */
export const huellaEnCapa = (bits, cols, col, fila, lado, todas) => {
  let alguna = false, toda = true
  for (let f = fila; f < fila + lado; f++) for (let c = col; c < col + lado; c++) {
    if (enCapa(bits, cols, c, f)) alguna = true
    else toda = false
  }
  return todas ? toda : alguna
}

/** El rectángulo de casillas entre dos esquinas cualesquiera */
export const rectDeCeldas = (a, b) => ({
  col: Math.min(a.col, b.col), fila: Math.min(a.fila, b.fila),
  ancho: Math.abs(a.col - b.col) + 1, alto: Math.abs(a.fila - b.fila) + 1,
})

// ── Movimiento por turno (etapa 4). Lo mismo que valida el servidor ──

/** El turno de la iniciativa como clave: el gasto de movimiento de un token vale solo para ese */
export const claveTurno = (ini) => `${Number(ini?.ronda) || 1}.${Number(ini?.turno) || 0}`

/**
 * A cuántos pasos queda cada casilla desde `desde`, moviéndose en las ocho
 * direcciones sin pisar donde `paso(col, fila)` diga que no. Para un token
 * grande, (col, fila) es su esquina.
 * Diagonales 5-10-5: la primera cuesta un paso, la segunda dos, y así
 * alternando. `diag` = 1 si la próxima ya cuesta dos (lo que arrastra del
 * turno); en `par` (Uint8Array de cols × filas, opcional) queda cómo llega a
 * cada casilla por su camino más corto.
 * `costo(col, fila)` → por cuánto se multiplica entrar ahí (2 en terreno difícil).
 * @returns Int16Array de cols × filas: pasos, o -1 si no se llega en `max`
 */
export const alcance = ({ cols, filas, desde, max, paso, costo = null, diag = 0, par = null }) => {
  const n = cols * filas
  const dist = new Int16Array(Math.max(0, n)).fill(-1)
  if (!(cols > 0) || !(filas > 0)) return dist
  // Estado = casilla × 2 + paridad de diagonales. Un cubo por distancia.
  const d2 = new Int16Array(n * 2).fill(-1)
  const ini = (desde.fila * cols + desde.col) * 2 + (diag ? 1 : 0)
  d2[ini] = 0
  const cubos = [[ini]]
  for (let d = 0; d <= max; d++) {
    for (const s of cubos[d] || []) {
      if (d2[s] !== d) continue   // ya se llegó por un camino más corto
      const i = s >> 1, p = s & 1
      if (dist[i] === -1) { dist[i] = d; if (par) par[i] = p }
      if (d === max) continue
      const c0 = i % cols, f0 = (i - c0) / cols
      for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !df) continue
        const c = c0 + dc, f = f0 + df
        if (c < 0 || f < 0 || c >= cols || f >= filas) continue
        if (!paso(c, f)) continue
        const enDiagonal = dc !== 0 && df !== 0
        const nd = d + (enDiagonal && p ? 2 : 1) * (costo ? costo(c, f) : 1)
        if (nd > max) continue
        const t = (f * cols + c) * 2 + (enDiagonal ? 1 - p : p)
        if (d2[t] !== -1 && d2[t] <= nd) continue
        d2[t] = nd
        ;(cubos[nd] ||= []).push(t)
      }
    }
  }
  return dist
}

// Modos de moverse que no pisan el suelo: el terreno difícil no les cuesta
export const MODOS_AEREOS = ['flying', 'hover']
// …y los que cruzan el agua sin que les cueste (nadando, o por encima)
export const MODOS_AGUA = ['swimming', ...MODOS_AEREOS]
const pies = (v) => { const n = typeof v === 'number' ? v : parseInt(String(v ?? '').replace(/[^0-9]/g, ''), 10); return Number.isFinite(n) && n > 0 ? n : 0 }

/**
 * Las velocidades de una criatura, de pares [nombre, valor] (los Pokémon traen
 * hasta cuatro; entrenadores y NPC, solo caminar). La más alta de cada modo.
 * @returns [{ modo: 'walking' | 'flying' | …, ft }]
 */
export const velocidades = (pares) => {
  const out = []
  for (const [nombre, valor] of pares) {
    const ft = pies(valor)
    if (!ft) continue
    const modo = String(nombre || 'walking').trim().toLowerCase() || 'walking'
    const ya = out.find(v => v.modo === modo)
    if (ya) ya.ft = Math.max(ya.ft, ft); else out.push({ modo, ft })
  }
  return out
}

/**
 * Los pies que puede moverse en el turno con ese modo (sin él, el más rápido):
 * Paralizado va a la mitad, y si corrió, el doble.
 */
export const piesDeTurno = (vels, modo, { mitad = false, corrio = false } = {}) => {
  const v = (vels || []).find(x => x.modo === modo) || (vels || []).reduce((a, b) => (b.ft > (a?.ft ?? 0) ? b : a), null)
  const base = v ? (mitad ? Math.floor(v.ft / 2) : v.ft) : 0
  return corrio ? base * 2 : base
}

/** Las casillas que cubre un token de `lado` en cualquiera de las esquinas a las que llega, como capa de bits */
export const capaDeAlcance = (dist, cols, filas, lado = 1) => {
  const bits = new Uint8Array(bytesDeCapa(cols, filas))
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < 0) continue
    const c0 = i % cols, f0 = (i - c0) / cols
    for (let f = f0; f < Math.min(filas, f0 + lado); f++) for (let c = c0; c < Math.min(cols, c0 + lado); c++) {
      const j = f * cols + c
      bits[j >> 3] |= 1 << (j & 7)
    }
  }
  return bits
}

// ── Vista: zoom y arrastre. { x, y, k }: la imagen se dibuja en (x, y) a escala k ──

export const ZOOM_MAX = 4

/** Escala a la que el mapa entero cabe en la vista */
export const escalaDeEncaje = (vista, mapa) =>
  Math.min(vista.ancho / mapa.ancho, vista.alto / mapa.alto)

/** El mapa entero, centrado */
export const encajar = (vista, mapa) => {
  const k = escalaDeEncaje(vista, mapa)
  return { k, x: (vista.ancho - mapa.ancho * k) / 2, y: (vista.alto - mapa.alto * k) / 2 }
}

/**
 * Vista inicial. Normalmente el mapa entero; pero si así las casillas quedan
 * más chicas que `celdaMinPx` (un mapa grande en un celular), se acerca hasta
 * ese tamaño, centrado en `foco` (píxeles de la imagen) o en el centro.
 */
export const vistaInicial = (vista, mapa, { celdaMinPx = 0, foco = null } = {}) => {
  const todo = encajar(vista, mapa)
  const k = Math.min(ZOOM_MAX, celdaMinPx / (mapa.celda || 1))
  if (!(k > todo.k)) return todo
  const c = foco || { x: mapa.ancho / 2, y: mapa.alto / 2 }
  return acotar({ k, x: vista.ancho / 2 - c.x * k, y: vista.alto / 2 - c.y * k }, vista, mapa)
}

/**
 * Que el mapa no se pierda de vista: si es más chico que la vista queda
 * centrado; si es más grande, no deja hueco entre su borde y el de la vista.
 */
export const acotar = (v, vista, mapa) => {
  const eje = (pos, tamVista, tamMapa) => {
    const t = tamMapa * v.k
    return t <= tamVista ? (tamVista - t) / 2 : Math.min(0, Math.max(tamVista - t, pos))
  }
  return { k: v.k, x: eje(v.x, vista.ancho, mapa.ancho), y: eje(v.y, vista.alto, mapa.alto) }
}

/** Zoom manteniendo quieto el punto de la pantalla bajo el cursor o entre los dedos */
export const zoomEn = (v, punto, factor, vista, mapa) => {
  const min = Math.min(1, escalaDeEncaje(vista, mapa))
  const k = Math.min(ZOOM_MAX, Math.max(min, v.k * factor))
  const r = k / v.k
  return acotar({ k, x: punto.x - (punto.x - v.x) * r, y: punto.y - (punto.y - v.y) * r }, vista, mapa)
}

/** De un punto de la pantalla (relativo a la vista) a píxeles de la imagen */
export const aImagen = (v, punto) => ({ x: (punto.x - v.x) / v.k, y: (punto.y - v.y) / v.k })
