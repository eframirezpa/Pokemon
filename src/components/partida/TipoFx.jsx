// La animación propia de un ataque según su tipo (el fuego tiene la suya: FuegoFx.jsx):
//   Water    chorro de agua con gotas, salpicón y ondas
//   Ice      esquirlas de hielo, estallido de cristales y escarcha
//   Electric chispas alrededor de quien lo lanza, y luego el rayo hasta el objetivo
//   Grass    remolino de hojas que estalla y cae
//   Poison   bola tóxica con burbujas y vaho morado
//   Ground   polvareda que corre por el suelo y revienta en tierra
//   Rock     roca que vuela girando y se parte en cascotes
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
  Rock:     { luz: false, nucleo: [[0, 'rgba(210,200,190,.9)'], [0.45, 'rgba(150,140,130,.7)'], [1, 'rgba(100,90,80,0)']], cuerpo: [[0, 'rgba(160,150,140,.6)'], [0.55, 'rgba(110,100,92,.35)'], [1, 'rgba(80,72,66,0)']], vaho: [[0, 'rgba(190,180,170,.4)'], [1, 'rgba(150,140,130,0)']], piezas: ['#B4A99D', '#8A7F74', '#5F564E'] },
}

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
    const rasante = tipo === 'Ground'   // corre por el suelo, sin arco
    const cabeza = (u) => {
      const s = u * u * (3 - 2 * u), alto = rasante ? 0 : Math.sin(Math.PI * u) * Math.min((tipo === 'Rock' ? 130 : 70) * e, largo * 0.18)
      return [ax + fx.dx * s, ay + fx.dy * s - alto]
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
          else if (p.forma === 'hoja') { ctx.moveTo(-p.g * 1.4, 0); ctx.quadraticCurveTo(0, -p.g * 0.95, p.g * 1.4, 0); ctx.quadraticCurveTo(0, p.g * 0.95, -p.g * 1.4, 0) }
          else { ctx.moveTo(-p.g, p.g * 0.3); ctx.lineTo(-p.g * 0.4, -p.g * 0.9); ctx.lineTo(p.g * 0.7, -p.g * 0.7); ctx.lineTo(p.g, p.g * 0.2); ctx.lineTo(p.g * 0.2, p.g * 0.9) }
          ctx.closePath(); ctx.fill()
          if (p.forma !== 'hoja') { ctx.globalAlpha = alfa * 0.6; ctx.strokeStyle = p.forma === 'cristal' ? '#FFFFFF' : 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke() }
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
