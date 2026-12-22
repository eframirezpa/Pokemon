// La animación propia de un ataque según su tipo (el fuego tiene la suya: FuegoFx.jsx):
//   Water    chorro de agua con gotas, salpicón y ondas
//   Ice      esquirlas de hielo, estallido de cristales y escarcha
//   Electric chispas alrededor de quien lo lanza, y luego el rayo hasta el objetivo
//   Grass    remolino de hojas que estalla y cae
//   Poison   bola tóxica con burbujas y vaho morado
//   Ground   polvareda que corre por el suelo y revienta en tierra
//   Rock     roca que vuela girando y se parte en cascotes
// Los demás van «por receta» (RECETA): las mismas piezas, combinadas para cada uno:
//   Psychic  orbe rosa que deja anillos y estalla en ondas       Ghost    jirón oscuro que serpentea y sube como humo
//   Dragon   cometa añil con escamas y un estallido de centellas  Dark     sombra que revienta en tajos negros
//   Fairy    estela y lluvia de estrellas rosas                    Steel    esquirla plateada, chispas y metralla
//   Fighting golpe recto con destello e impacto doble              Flying   ráfaga de viento con plumas
//   Bug      enjambre que zumba y se dispersa                      Normal   golpe blanco con estrellas
// Todo dibujado en un <canvas> a pantalla completa (no captura clics). El impacto cae a los 0,46 s,
// igual que el resto de ataques; la marca en el terreno la pinta el mapa (lib/marcasMapa.js).
import { useEffect, useRef } from 'react'



const VUELO = 0.46, TOTAL = 2.3
const TAU = Math.PI * 2
const azar = (a, b) => a + Math.random() * (b - a)
const uno = (l) => l[Math.floor(Math.random() * l.length)]

// Una mancha difusa de un color, dibujada una vez: pintar cada partícula es copiarla
const mancha = (stops) => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  stops.forEach(([p, color]) => g.addColorStop(p, color))
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return c
}

// Cómo se ve cada tipo: sus manchas (núcleo, cuerpo, vaho) y los colores de sus piezas sueltas
const ESTILO = {
  Water:    { luz: false, nucleo: [[0, 'rgba(235,250,255,.95)'], [0.4, 'rgba(120,190,255,.8)'], [1, 'rgba(40,120,230,0)']], cuerpo: [[0, 'rgba(90,170,250,.85)'], [0.55, 'rgba(40,110,220,.55)'], [1, 'rgba(20,70,170,0)']], vaho: [[0, 'rgba(200,230,255,.4)'], [1, 'rgba(150,200,255,0)']], piezas: ['#DDF2FF', '#7CC1FF', '#3F8FE0'] },
  Ice:      { luz: true,  nucleo: [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(200,240,255,.8)'], [1, 'rgba(140,210,255,0)']], cuerpo: [[0, 'rgba(210,245,255,.8)'], [0.5, 'rgba(130,205,250,.45)'], [1, 'rgba(90,170,240,0)']], vaho: [[0, 'rgba(235,250,255,.45)'], [1, 'rgba(200,235,255,0)']], piezas: ['#FFFFFF', '#CDEFFF', '#8FD4FA'] },
  Electric: { luz: true,  nucleo: [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,245,150,.9)'], [1, 'rgba(255,220,40,0)']], cuerpo: [[0, 'rgba(255,240,120,.8)'], [0.5, 'rgba(255,200,30,.4)'], [1, 'rgba(255,170,0,0)']], vaho: [[0, 'rgba(255,250,200,.3)'], [1, 'rgba(255,240,150,0)']], piezas: ['#FFFFFF', '#FFF27A', '#FFD21F'] },
  Grass:    { luz: false, nucleo: [[0, 'rgba(220,255,190,.9)'], [0.4, 'rgba(130,220,90,.7)'], [1, 'rgba(60,160,50,0)']], cuerpo: [[0, 'rgba(120,210,90,.6)'], [0.55, 'rgba(50,150,50,.35)'], [1, 'rgba(30,100,40,0)']], vaho: [[0, 'rgba(170,230,140,.3)'], [1, 'rgba(120,200,110,0)']], piezas: ['#8BE05A', '#4FB83F', '#2E8B33', '#C6F27A'] },
  Poison:   { luz: false, nucleo: [[0, 'rgba(240,200,255,.95)'], [0.4, 'rgba(190,90,230,.8)'], [1, 'rgba(120,30,170,0)']], cuerpo: [[0, 'rgba(170,70,215,.8)'], [0.55, 'rgba(110,30,160,.5)'], [1, 'rgba(70,15,110,0)']], vaho: [[0, 'rgba(160,70,200,.4)'], [1, 'rgba(110,40,150,0)']], piezas: ['#E7B8FA', '#B455D6', '#7B1FA2'] },
  Ground:   { luz: false, nucleo: [[0, 'rgba(230,200,150,.9)'], [0.45, 'rgba(180,130,80,.7)'], [1, 'rgba(120,80,40,0)']], cuerpo: [[0, 'rgba(190,150,100,.7)'], [0.55, 'rgba(140,100,60,.4)'], [1, 'rgba(100,70,40,0)']], vaho: [[0, 'rgba(200,170,130,.45)'], [1, 'rgba(160,130,95,0)']], piezas: ['#C9A26B', '#8C6239', '#5E4024'] },
  Psychic:  { luz: true,  nucleo: [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,150,200,.85)'], [1, 'rgba(248,88,136,0)']], cuerpo: [[0, 'rgba(255,130,185,.8)'], [0.5, 'rgba(220,70,150,.45)'], [1, 'rgba(170,40,130,0)']], vaho: [[0, 'rgba(255,170,215,.35)'], [1, 'rgba(240,120,190,0)']], piezas: ['#FF9CC8', '#F85888', '#FFD6EA'] },
  Ghost:    { luz: false, nucleo: [[0, 'rgba(210,190,255,.9)'], [0.4, 'rgba(120,90,190,.75)'], [1, 'rgba(60,40,120,0)']], cuerpo: [[0, 'rgba(95,70,160,.85)'], [0.55, 'rgba(55,35,110,.55)'], [1, 'rgba(30,18,70,0)']], vaho: [[0, 'rgba(120,95,180,.45)'], [1, 'rgba(70,50,130,0)']], piezas: ['#B9A4F0', '#7058B8', '#3E2C78'] },
  Dragon:   { luz: true,  nucleo: [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(170,150,255,.9)'], [1, 'rgba(90,60,250,0)']], cuerpo: [[0, 'rgba(130,100,255,.8)'], [0.5, 'rgba(70,50,220,.45)'], [1, 'rgba(40,30,160,0)']], vaho: [[0, 'rgba(120,200,255,.35)'], [1, 'rgba(90,150,255,0)']], piezas: ['#B6A8FF', '#7038F8', '#5AD2FF'] },
  Dark:     { luz: false, nucleo: [[0, 'rgba(150,110,190,.9)'], [0.4, 'rgba(60,40,80,.85)'], [1, 'rgba(20,12,30,0)']], cuerpo: [[0, 'rgba(30,22,40,.92)'], [0.55, 'rgba(18,12,26,.6)'], [1, 'rgba(8,6,12,0)']], vaho: [[0, 'rgba(45,35,60,.55)'], [1, 'rgba(25,18,35,0)']], piezas: ['#1B1422', '#4A3760', '#8A62B8'] },
  Fairy:    { luz: true,  nucleo: [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,190,225,.85)'], [1, 'rgba(240,130,190,0)']], cuerpo: [[0, 'rgba(255,170,215,.75)'], [0.5, 'rgba(240,120,185,.4)'], [1, 'rgba(220,90,160,0)']], vaho: [[0, 'rgba(255,215,235,.35)'], [1, 'rgba(250,180,215,0)']], piezas: ['#FFFFFF', '#FFC4E1', '#F29AC4', '#FFF3B0'] },
  Steel:    { luz: false, nucleo: [[0, 'rgba(255,255,255,.95)'], [0.4, 'rgba(210,220,230,.8)'], [1, 'rgba(150,165,180,0)']], cuerpo: [[0, 'rgba(190,200,212,.8)'], [0.55, 'rgba(130,145,160,.45)'], [1, 'rgba(90,100,115,0)']], vaho: [[0, 'rgba(205,215,225,.4)'], [1, 'rgba(160,172,185,0)']], piezas: ['#F2F5F8', '#B8C2CC', '#7C8894'] },
  Fighting: { luz: false, nucleo: [[0, 'rgba(255,240,220,.95)'], [0.4, 'rgba(240,140,90,.8)'], [1, 'rgba(190,60,40,0)']], cuerpo: [[0, 'rgba(225,100,70,.8)'], [0.55, 'rgba(170,55,40,.5)'], [1, 'rgba(110,35,25,0)']], vaho: [[0, 'rgba(215,180,150,.45)'], [1, 'rgba(170,135,110,0)']], piezas: ['#FFD9B8', '#E0623E', '#A8321F'] },
  Flying:   { luz: false, nucleo: [[0, 'rgba(255,255,255,.95)'], [0.45, 'rgba(210,230,255,.7)'], [1, 'rgba(160,195,250,0)']], cuerpo: [[0, 'rgba(215,232,255,.6)'], [0.55, 'rgba(160,195,250,.35)'], [1, 'rgba(120,160,235,0)']], vaho: [[0, 'rgba(235,244,255,.45)'], [1, 'rgba(200,222,255,0)']], piezas: ['#FFFFFF', '#DCE9FF', '#A9C4F5'] },
  Bug:      { luz: false, nucleo: [[0, 'rgba(240,255,170,.9)'], [0.4, 'rgba(180,215,60,.75)'], [1, 'rgba(110,150,20,0)']], cuerpo: [[0, 'rgba(165,200,50,.65)'], [0.55, 'rgba(110,150,30,.4)'], [1, 'rgba(70,100,15,0)']], vaho: [[0, 'rgba(190,220,110,.35)'], [1, 'rgba(140,180,70,0)']], piezas: ['#D8F060', '#A8C020', '#5E7A12', '#2E3A08'] },
  Normal:   { luz: false, nucleo: [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(240,236,220,.8)'], [1, 'rgba(200,195,175,0)']], cuerpo: [[0, 'rgba(245,242,230,.75)'], [0.55, 'rgba(205,200,182,.4)'], [1, 'rgba(165,160,140,0)']], vaho: [[0, 'rgba(230,226,212,.4)'], [1, 'rgba(195,190,172,0)']], piezas: ['#FFFFFF', '#F1EDD8', '#C9C3A6'] },
  Rock:     { luz: false, nucleo: [[0, 'rgba(210,200,190,.9)'], [0.45, 'rgba(150,140,130,.7)'], [1, 'rgba(100,90,80,0)']], cuerpo: [[0, 'rgba(160,150,140,.6)'], [0.55, 'rgba(110,100,92,.35)'], [1, 'rgba(80,72,66,0)']], vaho: [[0, 'rgba(190,180,170,.4)'], [1, 'rgba(150,140,130,0)']], piezas: ['#B4A99D', '#8A7F74', '#5F564E'] },
}

// Tipos «por receta». Cada pieza: { n | p (probabilidad), forma, c, d (dispersión al salir), atras (cuánto se queda atrás),
// lat (velocidad suelta), v (velocidad radial del estallido), vy, vida, g (tamaño), grav, roce, vr (giro) }; [a, b] = al azar entre a y b.
// `recto`: vuela sin arco · `onda`: serpentea · `anillos`: ondas de más en el golpe · `resto`: lo que sigue saliendo donde cayó
const RECETA = {
  Psychic: { recto: true, anillos: 3,
    estela: [{ n: 4, forma: 'mancha', c: 'cuerpo', d: 6, atras: [0.05, 0.2], lat: 30, vida: [0.3, 0.55], g: [10, 20] }, { p: 0.5, forma: 'anillo', vida: [0.3, 0.45], g: [5, 9] }],
    golpe: [{ n: 26, v: [60, 320], forma: 'mancha', c: 'nucleo', vida: [0.4, 0.9], g: [8, 18], roce: 3 }, { n: 14, v: [120, 420], forma: 'estrella', vida: [0.5, 1], g: [4, 8], vr: 8, roce: 3 }],
    resto: { p: 0.7, d: 38, forma: 'estrella', lat: 30, vy: [-60, -10], vida: [0.4, 0.8], g: [3, 6], vr: 5 } },
  Ghost: { onda: true,
    estela: [{ n: 5, forma: 'mancha', c: 'cuerpo', d: 8, atras: [0.02, 0.15], lat: 35, vida: [0.4, 0.8], g: [14, 26] }, { p: 0.6, forma: 'mancha', c: 'vaho', d: 10, lat: 20, vy: [-90, -30], vida: [0.6, 1], g: [14, 24] }],
    golpe: [{ n: 30, v: [40, 260], forma: 'mancha', c: 'cuerpo', vida: [0.6, 1.2], g: [20, 38], roce: 2.4 }, { n: 16, v: [30, 160], vy: [-260, -80], forma: 'mancha', c: 'vaho', vida: [0.9, 1.6], g: [18, 34], roce: 1.6 }],
    resto: { p: 0.8, d: 34, forma: 'mancha', c: 'vaho', lat: 20, vy: [-120, -50], vida: [0.7, 1.2], g: [14, 26] } },
  Dragon: { anillos: 1,
    estela: [{ n: 6, forma: 'mancha', c: 'cuerpo', d: 7, atras: [0.05, 0.3], lat: 40, vida: [0.25, 0.5], g: [14, 26] }, { n: 2, forma: 'cristal', d: 8, atras: [0.2, 0.5], lat: 40, vida: [0.3, 0.6], g: [4, 7], vr: 9 }],
    golpe: [{ n: 36, v: [160, 600], forma: 'chispa', vida: [0.25, 0.6], g: [8, 16], roce: 3.2 }, { n: 22, v: [40, 260], forma: 'mancha', c: 'cuerpo', vida: [0.5, 1], g: [22, 40], roce: 2.4 }, { n: 14, v: [100, 380], forma: 'cristal', vida: [0.5, 1], g: [5, 10], vr: 12, roce: 3 }],
    resto: { p: 0.7, d: 34, forma: 'mancha', c: 'nucleo', lat: 30, vy: [-140, -50], vida: [0.3, 0.6], g: [8, 16] } },
  Dark: { recto: true,
    estela: [{ n: 5, forma: 'mancha', c: 'cuerpo', d: 6, atras: [0.05, 0.25], lat: 30, vida: [0.3, 0.6], g: [14, 24] }],
    golpe: [{ n: 18, v: [200, 700], forma: 'chispa', vida: [0.2, 0.45], g: [14, 26], roce: 4 }, { n: 26, v: [40, 240], forma: 'mancha', c: 'cuerpo', vida: [0.6, 1.1], g: [22, 42], roce: 2.4 }, { n: 10, v: [30, 140], forma: 'mancha', c: 'vaho', vida: [0.8, 1.4], g: [24, 40], roce: 2 }],
    resto: { p: 0.6, d: 32, forma: 'mancha', c: 'vaho', lat: 25, vy: [-70, -20], vida: [0.6, 1.1], g: [18, 30] } },
  Fairy: { anillos: 2,
    estela: [{ n: 2, forma: 'estrella', d: 10, atras: [0.1, 0.4], lat: 70, vida: [0.4, 0.8], g: [3, 7], vr: 8 }, { n: 3, forma: 'mancha', c: 'cuerpo', d: 6, atras: [0.05, 0.2], lat: 30, vida: [0.25, 0.5], g: [10, 18] }],
    golpe: [{ n: 40, v: [100, 480], forma: 'estrella', vida: [0.6, 1.3], g: [4, 10], vr: 10, grav: 160, roce: 2.8 }, { n: 16, v: [40, 220], forma: 'mancha', c: 'nucleo', vida: [0.4, 0.8], g: [14, 28] }],
    resto: { p: 0.8, d: 40, forma: 'estrella', lat: 30, vy: [-30, 50], vida: [0.5, 1], g: [3, 6], vr: 6, grav: 60 } },
  Steel: { recto: true, anillos: 1,
    estela: [{ n: 2, forma: 'cristal', d: 5, atras: [0.2, 0.5], lat: 30, vida: [0.2, 0.4], g: [3, 6], vr: 10 }, { n: 2, forma: 'mancha', c: 'vaho', d: 4, atras: [0.05, 0.15], lat: 20, vida: [0.2, 0.4], g: [8, 14] }],
    golpe: [{ n: 30, v: [200, 700], forma: 'chispa', c: '#FFE9A8', vida: [0.2, 0.5], g: [6, 12], grav: 500, roce: 2.5 }, { n: 22, v: [120, 460], vy: [-420, -60], forma: 'cristal', vida: [0.5, 1], g: [4, 9], vr: 14, grav: 1200, roce: 0.6 }, { n: 8, v: [30, 160], forma: 'mancha', c: 'nucleo', vida: [0.2, 0.4], g: [16, 30] }] },
  Fighting: { recto: true, anillos: 2,
    estela: [{ n: 4, forma: 'mancha', c: 'cuerpo', d: 5, atras: [0.1, 0.35], lat: 20, vida: [0.2, 0.4], g: [10, 18] }],
    golpe: [{ n: 22, v: [260, 760], forma: 'chispa', c: '#FFFFFF', vida: [0.18, 0.4], g: [12, 22], roce: 4.5 }, { n: 18, v: [40, 240], vy: [-160, 20], forma: 'mancha', c: 'vaho', vida: [0.5, 1], g: [20, 38], roce: 2.4 }, { n: 10, v: [60, 260], forma: 'mancha', c: 'nucleo', vida: [0.25, 0.5], g: [14, 26] }] },
  Flying: { anillos: 1,
    estela: [{ n: 3, forma: 'mancha', c: 'vaho', d: 10, atras: [0.1, 0.4], lat: 50, vida: [0.3, 0.6], g: [14, 26] }, { p: 0.7, forma: 'hoja', d: 10, atras: [0.05, 0.2], lat: 120, vida: [0.6, 1.1], g: [5, 8], vr: 8, grav: 60, roce: 2.4 }],
    golpe: [{ n: 26, v: [100, 420], forma: 'hoja', vida: [0.9, 1.7], g: [5, 9], vr: 10, grav: 120, roce: 2.6 }, { n: 24, v: [80, 360], forma: 'mancha', c: 'vaho', vida: [0.5, 1], g: [20, 40], roce: 2.6 }],
    resto: { p: 0.5, d: 40, forma: 'hoja', lat: 60, vy: [10, 60], vida: [0.7, 1.2], g: [4, 7], vr: 6, grav: 80 } },
  Bug: {
    estela: [{ n: 3, forma: 'gota', d: 14, atras: [-0.1, 0.3], lat: 220, vida: [0.2, 0.45], g: [2, 3.5], roce: 4 }, { p: 0.6, forma: 'mancha', c: 'cuerpo', d: 6, atras: [0.05, 0.15], lat: 30, vida: [0.25, 0.45], g: [8, 14] }],
    golpe: [{ n: 40, v: [80, 420], forma: 'gota', vida: [0.4, 0.9], g: [2, 4], roce: 3 }, { n: 16, v: [40, 220], forma: 'mancha', c: 'cuerpo', vida: [0.5, 0.9], g: [16, 30] }, { n: 10, v: [60, 260], vy: [-300, -60], forma: 'hoja', vida: [0.6, 1.1], g: [3, 6], vr: 12, grav: 500 }],
    resto: { p: 0.7, d: 36, forma: 'gota', lat: 160, vy: [-120, 120], vida: [0.2, 0.4], g: [2, 3.5], roce: 3 } },
  Normal: { anillos: 1,
    estela: [{ n: 3, forma: 'mancha', c: 'cuerpo', d: 5, atras: [0.05, 0.25], lat: 25, vida: [0.2, 0.45], g: [10, 18] }],
    golpe: [{ n: 18, v: [140, 480], forma: 'estrella', vida: [0.4, 0.8], g: [5, 10], vr: 10, roce: 3 }, { n: 14, v: [40, 220], forma: 'mancha', c: 'vaho', vida: [0.4, 0.8], g: [18, 32] }] },
}
const R = (r) => (Array.isArray(r) ? azar(r[0], r[1]) : r)
// Lo propio de la pieza (sin posición ni velocidad)
const pieza = (it) => ({ vida: R(it.vida), g: R(it.g), forma: it.forma, ...(it.c ? { c: it.c } : {}), ...(it.grav != null ? { grav: it.grav } : {}), ...(it.roce != null ? { roce: it.roce } : {}), ...(it.vr ? { vr: azar(-it.vr, it.vr) } : {}) })
const veces = (it) => (it.p != null ? (Math.random() < it.p ? 1 : 0) : it.n || 1)

/** `fx`: { tipo, x, y, dx, dy } en píxeles de pantalla (de dónde sale y cuánto recorre). `onFin` al terminar. */
export default function TipoFx({ fx, onFin }) {
  const lienzo = useRef(null)
  const alFin = useRef(onFin)
  useEffect(() => { alFin.current = onFin })

  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d'), est = ESTILO[fx.tipo]
    if (!ctx || !est) { alFin.current?.(); return }
    const W = window.innerWidth, H = window.innerHeight
    // (en ráfaga van varios lienzos a la vez: `ligero` los deja a resolución 1)
    const dpr = fx.ligero || W * H > 1.1e6 ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    const M = { nucleo: mancha(est.nucleo), cuerpo: mancha(est.cuerpo), vaho: mancha(est.vaho) }
    const tipo = fx.tipo
    const ax = fx.x, ay = fx.y, bx = fx.x + fx.dx, by = fx.y + fx.dy
    const largo = Math.hypot(fx.dx, fx.dy) || 1
    // A la medida de la pantalla y del tiro (como el fuego): en un celular no puede tapar el mapa
    const e = Math.max(0.34, Math.min(1, Math.min(W, H) / 1000, 0.3 + largo / 520))
    const receta = RECETA[tipo] || null
    const rasante = tipo === 'Ground' || !!receta?.recto   // corre por el suelo o va recto, sin arco
    const cabeza = (u) => {
      const s = u * u * (3 - 2 * u), alto = rasante ? 0 : Math.sin(Math.PI * u) * Math.min((tipo === 'Rock' ? 130 : 70) * e, largo * 0.18)
      // (el fantasma serpentea: se va a un lado y a otro del camino)
      const lado = receta?.onda ? Math.sin(u * TAU * 1.5) * Math.sin(Math.PI * u) * Math.min(26 * e, largo * 0.12) : 0
      return [ax + fx.dx * s - (fx.dy / largo) * lado, ay + fx.dy * s - alto + (fx.dx / largo) * lado]
    }
    // { x, y, vx, vy, t, vida, g, forma, c, rot, vr, grav, roce }
    //   forma: 'mancha' (c: nucleo | cuerpo | vaho) · 'gota' · 'cristal' · 'hoja' · 'roca' · 'burbuja' · 'anillo' · 'chispa'
    const ps = []
    const echar = (p) => {
      if (ps.length >= 700) return
      ps.push({ t: 0, rot: azar(0, TAU), vr: 0, grav: 0, roce: 2, c: uno(est.piezas), ...p, vx: (p.vx || 0) * e, vy: (p.vy || 0) * e, g: (p.g || 4) * (p.forma === 'mancha' || p.forma === 'anillo' ? e : Math.max(e, 0.6)) })
    }
    const alrededor = (cx, cy, r) => { const a = azar(0, TAU), d = azar(0, r) * e; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] }

    // ── Lo que suelta mientras vuela ──
    const estela = (hx, hy, vx, vy) => {
      const atras = (k) => ({ vx: -vx / e * k + azar(-40, 40), vy: -vy / e * k + azar(-40, 40) })
      if (tipo === 'Water') {
        for (let i = 0; i < 6; i++) echar({ x: hx + azar(-7, 7) * e, y: hy + azar(-7, 7) * e, ...atras(azar(0.05, 0.3)), vida: azar(0.25, 0.5), g: azar(12, 24), forma: 'mancha', c: 'cuerpo' })
        for (let i = 0; i < 2; i++) echar({ x: hx, y: hy, vx: azar(-120, 120), vy: azar(-160, 40), vida: azar(0.4, 0.8), g: azar(2.5, 4.5), forma: 'gota', grav: 620, roce: 0.6 })
      } else if (tipo === 'Ice') {
        for (let i = 0; i < 4; i++) echar({ x: hx + azar(-6, 6) * e, y: hy + azar(-6, 6) * e, ...atras(azar(0.05, 0.2)), vida: azar(0.3, 0.6), g: azar(10, 20), forma: 'mancha', c: 'cuerpo' })
        for (let i = 0; i < 2; i++) echar({ x: hx + azar(-8, 8) * e, y: hy + azar(-8, 8) * e, ...atras(azar(0.2, 0.5)), vida: azar(0.35, 0.7), g: azar(4, 8), forma: 'cristal', vr: azar(-9, 9) })
      } else if (tipo === 'Grass') {
        for (let i = 0; i < 3; i++) echar({ x: hx + azar(-12, 12) * e, y: hy + azar(-12, 12) * e, vx: -vx / e * 0.2 + azar(-150, 150), vy: -vy / e * 0.2 + azar(-150, 150), vida: azar(0.5, 1), g: azar(5, 9), forma: 'hoja', vr: azar(-10, 10), grav: 90, roce: 2.4 })
        echar({ x: hx, y: hy, ...atras(0.1), vida: azar(0.25, 0.45), g: azar(12, 20), forma: 'mancha', c: 'cuerpo' })
      } else if (tipo === 'Poison') {
        for (let i = 0; i < 5; i++) echar({ x: hx + azar(-6, 6) * e, y: hy + azar(-6, 6) * e, ...atras(azar(0.05, 0.25)), vida: azar(0.3, 0.6), g: azar(12, 22), forma: 'mancha', c: 'cuerpo' })
        if (Math.random() < 0.7) echar({ x: hx, y: hy, vx: azar(-60, 60), vy: azar(-90, -20), vida: azar(0.5, 0.9), g: azar(3, 6), forma: 'burbuja', roce: 1.5 })
      } else if (tipo === 'Ground') {
        for (let i = 0; i < 5; i++) echar({ x: hx + azar(-10, 10) * e, y: hy + azar(-4, 8) * e, vx: azar(-70, 70), vy: azar(-150, -30), vida: azar(0.4, 0.8), g: azar(14, 28), forma: 'mancha', c: 'vaho' })
        for (let i = 0; i < 2; i++) echar({ x: hx, y: hy, vx: azar(-140, 140), vy: azar(-260, -80), vida: azar(0.4, 0.7), g: azar(2.5, 5), forma: 'roca', grav: 800, roce: 0.5, vr: azar(-8, 8) })
      } else if (tipo === 'Rock') {
        if (Math.random() < 0.8) echar({ x: hx + azar(-8, 8) * e, y: hy + azar(-8, 8) * e, vx: azar(-60, 60), vy: azar(-20, 80), vida: azar(0.3, 0.6), g: azar(2, 4), forma: 'roca', grav: 600, roce: 0.5, vr: azar(-10, 10) })
        echar({ x: hx, y: hy, ...atras(0.08), vida: azar(0.25, 0.45), g: azar(10, 18), forma: 'mancha', c: 'vaho' })
      } else if (receta) {
        for (const it of receta.estela) for (let i = veces(it); i > 0; i--) {
          const k = R(it.atras || 0), lat = it.lat || 0, d = it.d || 0
          echar({ x: hx + azar(-d, d) * e, y: hy + azar(-d, d) * e, vx: -vx / e * k + azar(-lat, lat), vy: it.vy ? R(it.vy) : -vy / e * k + azar(-lat, lat), ...pieza(it) })
        }
      }
    }

    // ── El impacto ──
    const estallar = () => {
      const radial = (n, v0, v1, extra) => { for (let i = 0; i < n; i++) { const a = azar(0, TAU), v = azar(v0, v1); echar({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...extra() }) } }
      echar({ x: bx, y: by, vida: 0.5, g: 26, forma: 'anillo' })
      if (tipo === 'Water') {
        radial(46, 120, 520, () => ({ vy: azar(-560, -120), vida: azar(0.6, 1.1), g: azar(2.5, 5.5), forma: 'gota', grav: 1300, roce: 0.5 }))
        radial(26, 40, 240, () => ({ vida: azar(0.4, 0.8), g: azar(18, 36), forma: 'mancha', c: 'cuerpo' }))
        for (let i = 0; i < 3; i++) echar({ x: bx, y: by + 6 * e, vida: 0.7 + i * 0.25, g: 18 + i * 12, forma: 'anillo' })
      } else if (tipo === 'Ice') {
        radial(34, 120, 480, () => ({ vida: azar(0.5, 1.1), g: azar(5, 12), forma: 'cristal', vr: azar(-12, 12), roce: 3.2 }))
        radial(22, 30, 200, () => ({ vida: azar(0.7, 1.4), g: azar(22, 44), forma: 'mancha', c: 'vaho', roce: 2.4 }))
        radial(14, 60, 260, () => ({ vida: azar(0.3, 0.6), g: azar(14, 26), forma: 'mancha', c: 'nucleo' }))
      } else if (tipo === 'Electric') {
        radial(40, 160, 620, () => ({ vida: azar(0.2, 0.55), g: azar(6, 14), forma: 'chispa', roce: 3.5 }))
        radial(12, 40, 200, () => ({ vida: azar(0.25, 0.5), g: azar(18, 34), forma: 'mancha', c: 'nucleo' }))
      } else if (tipo === 'Grass') {
        radial(44, 100, 460, () => ({ vida: azar(0.9, 1.7), g: azar(5, 10), forma: 'hoja', vr: azar(-12, 12), grav: 240, roce: 2.6 }))
        radial(16, 30, 200, () => ({ vida: azar(0.4, 0.8), g: azar(18, 32), forma: 'mancha', c: 'cuerpo' }))
      } else if (tipo === 'Poison') {
        radial(26, 60, 300, () => ({ vida: azar(0.5, 1), g: azar(18, 34), forma: 'mancha', c: 'cuerpo' }))
        radial(20, 60, 300, () => ({ vy: azar(-260, -40), vida: azar(0.7, 1.4), g: azar(3, 8), forma: 'burbuja', roce: 2.2 }))
        radial(18, 60, 360, () => ({ vy: azar(-420, -100), vida: azar(0.5, 0.9), g: azar(2.5, 5), forma: 'gota', grav: 1100, roce: 0.6 }))
      } else if (tipo === 'Ground') {
        radial(30, 80, 380, () => ({ vy: azar(-560, -140), vida: azar(0.6, 1.1), g: azar(3, 8), forma: 'roca', grav: 1300, roce: 0.5, vr: azar(-10, 10) }))
        radial(26, 40, 260, () => ({ vy: azar(-200, 20), vida: azar(0.7, 1.4), g: azar(24, 46), forma: 'mancha', c: 'vaho', roce: 2.2 }))
      } else if (tipo === 'Rock') {
        radial(36, 120, 520, () => ({ vy: azar(-520, -60), vida: azar(0.6, 1.2), g: azar(4, 11), forma: 'roca', grav: 1400, roce: 0.5, vr: azar(-12, 12) }))
        radial(18, 40, 220, () => ({ vida: azar(0.6, 1.1), g: azar(22, 40), forma: 'mancha', c: 'vaho', roce: 2.2 }))
      } else if (receta) {
        for (const it of receta.golpe) radial(it.n, it.v[0], it.v[1], () => ({ ...(it.vy ? { vy: R(it.vy) } : {}), ...pieza(it) }))
        for (let i = 0; i < (receta.anillos || 0); i++) echar({ x: bx, y: by, vida: 0.6 + i * 0.22, g: 16 + i * 12, forma: 'anillo' })
      }
    }

    // ── Lo que queda un momento donde cayó ──
    const rescoldo = (d) => {
      if (d > 0.9) return
      const k = 1 - d / 0.9
      if (tipo === 'Water' && Math.random() < 0.5 * k) echar({ x: bx + azar(-26, 26) * e, y: by + azar(-6, 12) * e, vx: azar(-40, 40), vy: azar(-220, -80), vida: azar(0.4, 0.7), g: azar(2, 4), forma: 'gota', grav: 900, roce: 0.6 })
      if (tipo === 'Ice' && Math.random() < 0.7 * k) { const [x, y] = alrededor(bx, by, 40); echar({ x, y, vx: azar(-20, 20), vy: azar(-50, -10), vida: azar(0.5, 1), g: azar(3, 6), forma: 'cristal', vr: azar(-4, 4) }) }
      if (tipo === 'Electric' && Math.random() < 0.8 * k) { const [x, y] = alrededor(bx, by, 34); echar({ x, y, vx: azar(-200, 200), vy: azar(-200, 200), vida: azar(0.12, 0.3), g: azar(5, 11), forma: 'chispa' }) }
      if (tipo === 'Grass' && Math.random() < 0.5 * k) { const [x, y] = alrededor(bx, by - 20 * e, 40); echar({ x, y, vx: azar(-50, 50), vy: azar(10, 70), vida: azar(0.7, 1.2), g: azar(4, 8), forma: 'hoja', vr: azar(-6, 6), grav: 120 }) }
      if (tipo === 'Poison' && Math.random() < 0.8 * k) { const [x, y] = alrededor(bx, by, 30); echar({ x, y, vx: azar(-20, 20), vy: azar(-110, -40), vida: azar(0.6, 1.1), g: azar(3, 7), forma: 'burbuja', roce: 1.4 }) }
      if (receta?.resto && Math.random() < receta.resto.p * k) { const it = receta.resto, [x, y] = alrededor(bx, by, it.d); echar({ x, y, vx: azar(-it.lat, it.lat), vy: R(it.vy), ...pieza(it) }) }
      if ((tipo === 'Ground' || tipo === 'Rock') && Math.random() < 0.5 * k) { const [x, y] = alrededor(bx, by, 30); echar({ x, y, vx: azar(-30, 30), vy: azar(-70, -20), vida: azar(0.6, 1.1), g: azar(20, 38), forma: 'mancha', c: 'vaho' }) }
    }

    // ── El rayo: una línea quebrada de `a` a `b`, distinta cada vez ──
    const quebrada = (x0, y0, x1, y1, tramos, desvio) => {
      const pts = [[x0, y0]]
      const nx = -(y1 - y0), ny = x1 - x0, n = Math.hypot(nx, ny) || 1
      for (let i = 1; i < tramos; i++) { const u = i / tramos, d = azar(-desvio, desvio) * Math.sin(Math.PI * u); pts.push([x0 + (x1 - x0) * u + (nx / n) * d, y0 + (y1 - y0) * u + (ny / n) * d]) }
      pts.push([x1, y1])
      return pts
    }
    const trazar = (pts, ancho, color, alfa) => {
      ctx.globalAlpha = alfa; ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke()
    }
    const rayo = (x0, y0, x1, y1, fuerza, desvio) => {
      const pts = quebrada(x0, y0, x1, y1, Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / (26 * e))), desvio)
      trazar(pts, 9 * e * fuerza, '#FFD21F', 0.28)
      trazar(pts, 4.5 * e * fuerza, '#FFF27A', 0.75)
      trazar(pts, 1.8 * e * fuerza, '#FFFFFF', 1)
    }
    // Eléctrico: primero chispea quien lo lanza; el rayo sale al final de la carga y pega a los 0,46 s
    const CARGA = 0.36

    let antes = performance.now(), t = 0, estallo = false, raf = 0, vivo = true
    const cuadro = (ahora) => {
      if (!vivo) return
      const dt = Math.min(0.05, (ahora - antes) / 1000)
      antes = ahora; t += dt
      if (t >= TOTAL) { alFin.current?.(); return }

      if (t < VUELO) {
        if (tipo === 'Electric') {
          if (Math.random() < 0.9) { const [x, y] = alrededor(ax, ay, 34); echar({ x, y, vx: azar(-160, 160), vy: azar(-160, 160), vida: azar(0.1, 0.25), g: azar(5, 10), forma: 'chispa' }) }
        } else {
          const [hx, hy] = cabeza(t / VUELO), [px, py] = cabeza(Math.max(0, t / VUELO - 0.04))
          estela(hx, hy, (hx - px) / 0.02, (hy - py) / 0.02)
        }
      } else {
        if (!estallo) { estallo = true; estallar() }
        rescoldo(t - VUELO)
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      for (const p of ps) {
        const u = p.t / p.vida, alfa = Math.max(0, Math.min(1, (1 - u) * 1.5))
        if (p.forma === 'mancha') {
          const g = p.g * (0.6 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.1)))
          ctx.globalCompositeOperation = est.luz && p.c !== 'vaho' ? 'lighter' : 'source-over'
          ctx.globalAlpha = alfa * (p.c === 'vaho' ? 0.8 : 0.9)
          ctx.drawImage(M[p.c], p.x - g, p.y - g, g * 2, g * 2)
          continue
        }
        ctx.globalCompositeOperation = est.luz ? 'lighter' : 'source-over'
        ctx.globalAlpha = alfa
        if (p.forma === 'anillo') {
          const r = p.g * (1 + u * 4.5)
          ctx.globalAlpha = (1 - u) * 0.8
          ctx.strokeStyle = est.piezas[0]; ctx.lineWidth = Math.max(1, 4 * e * (1 - u))
          ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * (tipo === 'Water' ? 0.45 : 1), 0, 0, TAU); ctx.stroke()
        } else if (p.forma === 'gota') {
          const a = Math.atan2(p.vy, p.vx)
          ctx.fillStyle = p.c
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.g * 1.7, p.g * 0.8, a, 0, TAU); ctx.fill()
        } else if (p.forma === 'burbuja') {
          ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1, 1.4 * e)
          ctx.beginPath(); ctx.arc(p.x, p.y, p.g * (0.7 + u * 0.6), 0, TAU); ctx.stroke()
          ctx.globalAlpha = alfa * 0.25; ctx.fillStyle = p.c; ctx.fill()
        } else if (p.forma === 'chispa') {
          // Un trazo corto y quebrado, en la dirección en que salta
          const a = Math.atan2(p.vy, p.vx) + azar(-0.5, 0.5), l = p.g * 1.6
          const mx = p.x + Math.cos(a) * l * 0.5 + azar(-3, 3) * e, my = p.y + Math.sin(a) * l * 0.5 + azar(-3, 3) * e
          ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1, 1.8 * e); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.lineTo(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l); ctx.stroke()
        } else {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
          ctx.fillStyle = p.c
          ctx.beginPath()
          if (p.forma === 'cristal') { ctx.moveTo(0, -p.g * 1.5); ctx.lineTo(p.g * 0.55, 0); ctx.lineTo(0, p.g * 1.5); ctx.lineTo(-p.g * 0.55, 0) }
          else if (p.forma === 'estrella') { const a = p.g * 1.6, b = p.g * 0.36; ctx.moveTo(0, -a); ctx.lineTo(b, -b); ctx.lineTo(a, 0); ctx.lineTo(b, b); ctx.lineTo(0, a); ctx.lineTo(-b, b); ctx.lineTo(-a, 0); ctx.lineTo(-b, -b) }
          else if (p.forma === 'hoja') { ctx.moveTo(-p.g * 1.4, 0); ctx.quadraticCurveTo(0, -p.g * 0.95, p.g * 1.4, 0); ctx.quadraticCurveTo(0, p.g * 0.95, -p.g * 1.4, 0) }
          else { ctx.moveTo(-p.g, p.g * 0.3); ctx.lineTo(-p.g * 0.4, -p.g * 0.9); ctx.lineTo(p.g * 0.7, -p.g * 0.7); ctx.lineTo(p.g, p.g * 0.2); ctx.lineTo(p.g * 0.2, p.g * 0.9) }
          ctx.closePath(); ctx.fill()
          if (p.forma === 'cristal' || p.forma === 'roca') { ctx.globalAlpha = alfa * 0.6; ctx.strokeStyle = p.forma === 'cristal' ? '#FFFFFF' : 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke() }
          ctx.restore()
        }
      }

      // ── La cabeza del proyectil, o el rayo ──
      ctx.globalAlpha = 1
      if (tipo === 'Electric') {
        ctx.globalCompositeOperation = 'lighter'
        if (t < CARGA) {
          // Cargando: arcos cortos que saltan alrededor de quien lo lanza, cada vez más
          const k = t / CARGA, n = 2 + Math.round(k * 3)
          for (let i = 0; i < n; i++) {
            const a = azar(0, TAU), r0 = azar(8, 16) * e, r1 = azar(26, 44) * e * (0.7 + k * 0.5), giro = azar(-0.9, 0.9)
            rayo(ax + Math.cos(a) * r0, ay + Math.sin(a) * r0, ax + Math.cos(a + giro) * r1, ay + Math.sin(a + giro) * r1, 0.55, 7 * e)
          }
          const g = (16 + 22 * k) * e
          ctx.globalAlpha = 0.5 + 0.4 * k
          ctx.drawImage(M.nucleo, ax - g, ay - g, g * 2, g * 2)
        } else if (t < VUELO + 0.22) {
          // El rayo: se rehace en cada cuadro (tiembla) y se va apagando tras el golpe
          const k = t < VUELO ? 1 : 1 - (t - VUELO) / 0.22
          ctx.globalAlpha = 1
          rayo(ax, ay, bx, by, 0.6 + 0.6 * k, Math.min(46 * e, largo * 0.14))
          if (Math.random() < 0.6) rayo(ax, ay, bx, by, 0.35 * k + 0.2, Math.min(70 * e, largo * 0.2))
          const g = 34 * e * (0.6 + 0.4 * k)
          ctx.globalAlpha = k
          ctx.drawImage(M.nucleo, bx - g, by - g, g * 2, g * 2)
        }
      } else if (t < VUELO) {
        const [hx, hy] = cabeza(t / VUELO)
        if (tipo === 'Rock') {
          // La roca entera, girando
          const g = 22 * Math.max(e, 0.55), giro = t * 14
          ctx.globalCompositeOperation = 'source-over'
          ctx.save(); ctx.translate(hx, hy); ctx.rotate(giro)
          ctx.fillStyle = '#8A7F74'; ctx.strokeStyle = '#3A342F'; ctx.lineWidth = Math.max(1, 2 * e)
          ctx.beginPath(); ctx.moveTo(-g, g * 0.2); ctx.lineTo(-g * 0.5, -g * 0.9); ctx.lineTo(g * 0.6, -g * 0.8); ctx.lineTo(g, g * 0.1); ctx.lineTo(g * 0.4, g * 0.9); ctx.lineTo(-g * 0.6, g * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke()
          ctx.fillStyle = '#B4A99D'
          ctx.beginPath(); ctx.moveTo(-g * 0.5, -g * 0.9); ctx.lineTo(g * 0.6, -g * 0.8); ctx.lineTo(g * 0.1, -g * 0.2); ctx.closePath(); ctx.fill()
          ctx.restore()
        } else {
          ctx.globalCompositeOperation = est.luz ? 'lighter' : 'source-over'
          const g = (tipo === 'Ground' ? 30 : 38) * e
          ctx.drawImage(M.cuerpo, hx - g, hy - g, g * 2, g * 2)
          ctx.drawImage(M.nucleo, hx - g * 0.5, hy - g * 0.5, g, g)
        }
      } else if (t - VUELO < 0.25) {
        // El fogonazo del golpe
        const k = 1 - (t - VUELO) / 0.25, g = (34 + 60 * (1 - k)) * e
        ctx.globalCompositeOperation = est.luz ? 'lighter' : 'source-over'
        ctx.globalAlpha = k * 0.75
        ctx.drawImage(M.nucleo, bx - g, by - g, g * 2, g * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'

      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.t += dt
        if (p.t >= p.vida) { ps[i] = ps[ps.length - 1]; ps.pop(); continue }
        p.vx *= 1 - p.roce * dt; p.vy = p.vy * (1 - p.roce * dt) + p.grav * e * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt
      }
      raf = requestAnimationFrame(cuadro)
    }
    raf = requestAnimationFrame(cuadro)
    return () => { vivo = false; cancelAnimationFrame(raf) }
  }, [fx])

  return <canvas ref={lienzo} aria-hidden className="pointer-events-none fixed inset-0 z-[58] w-full h-full" />
}
