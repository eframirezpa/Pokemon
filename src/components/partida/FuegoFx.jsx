// Un ataque de tipo Fuego: la bola de fuego vuela del atacante al objetivo
// dejando una estela de llamas, estalla al llegar y arde un momento, con
// brasas que suben y humo. Todo dibujado en un <canvas> a pantalla completa
// (no captura clics). La marca quemada sobre el terreno la pinta el mapa
// (lib/marcasMapa.js).
import { useEffect, useRef } from 'react'

const VUELO = 0.46, ARDE = 1.0, TOTAL = 2.5
const TAU = Math.PI * 2
const azar = (a, b) => a + Math.random() * (b - a)

// Una mancha difusa de cada color, dibujada una vez: pintar cada partícula es copiarla
const mancha = (stops) => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  stops.forEach(([p, color]) => g.addColorStop(p, color))
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return c
}

/** `fuego`: { x, y, dx, dy } en píxeles de pantalla (de dónde sale y cuánto recorre). `onFin` al apagarse. */
export default function FuegoFx({ fuego, onFin }) {
  const lienzo = useRef(null)
  const alFin = useRef(onFin)
  useEffect(() => { alFin.current = onFin })

  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d')
    if (!ctx) { alFin.current?.(); return }
    const W = window.innerWidth, H = window.innerHeight
    // (en ráfaga van varios lienzos a la vez: `ligero` los deja a resolución 1)
    const dpr = fuego.ligero || W * H > 1.1e6 ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    const MANCHAS = [
      mancha([[0, 'rgba(255,255,235,1)'], [0.35, 'rgba(255,226,120,.85)'], [1, 'rgba(255,170,40,0)']]),
      mancha([[0, 'rgba(255,200,80,.95)'], [0.45, 'rgba(255,120,20,.7)'], [1, 'rgba(230,60,0,0)']]),
      mancha([[0, 'rgba(240,80,20,.8)'], [0.5, 'rgba(170,30,0,.45)'], [1, 'rgba(90,10,0,0)']]),
      mancha([[0, 'rgba(40,36,34,.5)'], [0.6, 'rgba(30,28,26,.25)'], [1, 'rgba(20,20,20,0)']]),
    ]
    const ax = fuego.x, ay = fuego.y, bx = fuego.x + fuego.dx, by = fuego.y + fuego.dy
    const largo = Math.hypot(fuego.dx, fuego.dy) || 1
    // Todo a la medida de la pantalla y del tiro: en un celular el fuego no puede tapar el mapa
    const e = Math.max(0.34, Math.min(1, Math.min(W, H) / 1000, 0.3 + largo / 520))
    // La bola hace un arco suave hacia arriba
    const cabeza = (u) => {
      const e = u * u * (3 - 2 * u), alto = Math.sin(Math.PI * u) * Math.min(90 * e, largo * 0.16)
      return [ax + fuego.dx * e, ay + fuego.dy * e - alto]
    }
    const ps = []   // { x, y, vx, vy, t, vida, g, tipo: 'llama' | 'brasa' | 'humo' }
    const echar = (x, y, vx, vy, vida, g, tipo = 'llama') => { if (ps.length < 900) ps.push({ x, y, vx: vx * e, vy: vy * e, t: 0, vida, g: tipo === 'brasa' ? g * Math.max(e, 0.6) : g * e, tipo }) }
    let antes = performance.now(), t = 0, estallo = false, raf = 0, vivo = true

    const cuadro = (ahora) => {
      if (!vivo) return
      const dt = Math.min(0.05, (ahora - antes) / 1000)
      antes = ahora; t += dt
      if (t >= TOTAL) { alFin.current?.(); return }

      if (t < VUELO) {
        const [hx, hy] = cabeza(t / VUELO), [px, py] = cabeza(Math.max(0, t / VUELO - 0.04))
        const vx = (hx - px) / 0.02, vy = (hy - py) / 0.02
        for (let i = 0; i < 9; i++) echar(hx + azar(-6, 6) * e, hy + azar(-6, 6) * e, -vx / e * azar(0.05, 0.25) + azar(-50, 50), -vy / e * azar(0.05, 0.25) + azar(-70, 30), azar(0.25, 0.6), azar(14, 30))
        if (Math.random() < 0.6) echar(hx, hy, azar(-90, 90), azar(-120, 40), azar(0.6, 1.1), azar(2, 4), 'brasa')
      } else {
        if (!estallo) {
          estallo = true
          for (let i = 0; i < 80; i++) { const a = azar(0, TAU), v = azar(60, 460); echar(bx, by, Math.cos(a) * v, Math.sin(a) * v - 60, azar(0.3, 0.8), azar(16, 40)) }
          for (let i = 0; i < 50; i++) { const a = azar(0, TAU), v = azar(80, 380); echar(bx, by, Math.cos(a) * v, Math.sin(a) * v - 140, azar(0.8, 1.7), azar(2, 4.5), 'brasa') }
        }
        const d = t - VUELO
        if (d < ARDE) {
          // Arde donde cayó: llamas que suben, cada vez menos
          const n = Math.round(9 * (1 - d / ARDE)) + 1
          for (let i = 0; i < n; i++) echar(bx + azar(-34, 34) * e, by + azar(-6, 16) * e, azar(-30, 30), azar(-260, -90), azar(0.35, 0.8), azar(18, 38))
          if (Math.random() < 0.5) echar(bx + azar(-28, 28) * e, by - 20 * e, azar(-25, 25), azar(-90, -40), azar(1, 1.6), azar(30, 54), 'humo')
          if (Math.random() < 0.35) echar(bx + azar(-30, 30) * e, by, azar(-60, 60), azar(-240, -100), azar(0.8, 1.5), azar(2, 4), 'brasa')
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      // El humo, por debajo
      ctx.globalCompositeOperation = 'source-over'
      for (const p of ps) {
        if (p.tipo !== 'humo') continue
        const u = p.t / p.vida, g = p.g * (1 + u * 1.4)
        ctx.globalAlpha = Math.sin(Math.PI * u) * 0.9
        ctx.drawImage(MANCHAS[3], p.x - g, p.y - g, g * 2, g * 2)
      }
      ctx.globalCompositeOperation = 'lighter'
      for (const p of ps) {
        if (p.tipo === 'humo') continue
        const u = p.t / p.vida
        if (p.tipo === 'brasa') {
          ctx.globalAlpha = (1 - u) * (0.6 + 0.4 * Math.sin(p.t * 40 + p.g * 9))
          ctx.drawImage(MANCHAS[u < 0.5 ? 0 : 1], p.x - p.g, p.y - p.g, p.g * 2, p.g * 2)
          continue
        }
        // La llama nace blanca y pequeña, se abre naranja y muere roja
        const g = p.g * (0.55 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)))
        ctx.globalAlpha = Math.min(1, (1 - u) * 1.6) * 0.8
        ctx.drawImage(MANCHAS[u < 0.22 ? 0 : u < 0.6 ? 1 : 2], p.x - g, p.y - g, g * 2, g * 2)
      }
      ctx.globalAlpha = 1
      if (t < VUELO) {
        // El núcleo de la bola
        const [hx, hy] = cabeza(t / VUELO)
        ctx.drawImage(MANCHAS[1], hx - 46 * e, hy - 46 * e, 92 * e, 92 * e)
        ctx.drawImage(MANCHAS[0], hx - 22 * e, hy - 22 * e, 44 * e, 44 * e)
      } else {
        const d = t - VUELO
        if (d < 0.3) {
          // El fogonazo y la onda del estallido
          const k = 1 - d / 0.3, r = (50 + 110 * (1 - k)) * e
          ctx.globalAlpha = k * 0.7
          ctx.drawImage(MANCHAS[0], bx - r, by - r, r * 2, r * 2)
          ctx.globalAlpha = k * 0.9
          ctx.strokeStyle = 'rgb(255,170,60)'; ctx.lineWidth = (6 * k + 1) * Math.max(e, 0.5)
          ctx.beginPath(); ctx.arc(bx, by, (30 + 170 * (1 - k * k)) * e, 0, TAU); ctx.stroke()
          ctx.globalAlpha = 1
        }
      }

      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.t += dt
        if (p.t >= p.vida) { ps[i] = ps[ps.length - 1]; ps.pop(); continue }
        const roce = p.tipo === 'brasa' ? 1.2 : 2.6
        p.vx *= 1 - roce * dt; p.vy = p.vy * (1 - roce * dt) - (p.tipo === 'humo' ? 20 : p.tipo === 'brasa' ? 60 : 180) * e * dt
        p.x += p.vx * dt; p.y += p.vy * dt
      }
      raf = requestAnimationFrame(cuadro)
    }
    raf = requestAnimationFrame(cuadro)
    return () => { vivo = false; cancelAnimationFrame(raf) }
  }, [fuego])

  return <canvas ref={lienzo} aria-hidden className="pointer-events-none fixed inset-0 z-[58] w-full h-full" />
}
