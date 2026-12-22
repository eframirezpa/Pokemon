// La revelación del mapa: la primera vez que se muestra, la pantalla se queda a
// oscuras, la luz se junta en una pokébola que tiembla, estalla, y la oscuridad
// se rasga desde el centro dejando ver el mapa, con su nombre en grande.
// Va encima de VistaMapa (como hijo suyo) y se dibuja en un <canvas>; el sonido
// es de revelacionSonido.js. Con «menos animaciones» queda en un fundido corto.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sinMovimiento } from '../../lib/preferencias'
import { sonarRevelacion } from './revelacionSonido'
import { tm } from './textos'

const CARGA = 1.7    // s de tensión antes del estallido
const ABRE = 1.9     // s que tarda en rasgarse la oscuridad
const TOTAL = 5.7
const SUAVE = 2.8
const TAU = Math.PI * 2
const FONDO = '#050208'
const ORO = '255,214,10', LILA = '199,125,255'

const entre = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const azar = (a, b) => a + Math.random() * (b - a)

/** Todo lo que se ve, en el instante `t` (s). `p` son las partículas ya sorteadas. */
function pintar(ctx, { W, H, dpr }, t, p) {
  const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, s = entre(Math.min(W, H) / 600, 0.6, 1.8)
  const u = entre(t / CARGA), d = t - CARGA
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)
  // Tiembla cada vez más; con el estallido, la sacudida grande
  const fuerza = d < 0 ? 3.5 * s * u ** 3 : 18 * s * Math.max(0, 1 - d / 0.55) ** 2
  ctx.save()
  ctx.translate((Math.random() - 0.5) * 2 * fuerza, (Math.random() - 0.5) * 2 * fuerza)
  ctx.lineCap = 'round'

  const borde = (r0, amp) => {
    ctx.beginPath()
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU
      const r = r0 * (1 + amp * (0.5 * Math.sin(5 * a + t * 2.1) + 0.3 * Math.sin(9 * a - t * 3.3) + 0.2 * Math.sin(14 * a + t * 5)))
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    ctx.closePath()
  }
  const destello = (alto, alfa) => {
    const g = ctx.createLinearGradient(0, 0, W, 0)
    g.addColorStop(0, `rgba(${LILA},0)`); g.addColorStop(0.35, `rgba(${LILA},${0.7 * alfa})`); g.addColorStop(0.5, `rgba(255,255,255,${alfa})`)
    g.addColorStop(0.65, `rgba(${LILA},${0.7 * alfa})`); g.addColorStop(1, `rgba(${LILA},0)`)
    ctx.fillStyle = g
    ctx.fillRect(-40, cy - alto / 2, W + 80, alto)
  }

  // ── La oscuridad, y el rasgón que la abre ──
  if (d < ABRE) { ctx.fillStyle = FONDO; ctx.fillRect(-60, -60, W + 120, H + 120) }
  let abre = 0, r0 = 0
  if (d >= 0 && d < ABRE) {
    abre = d / ABRE
    r0 = R * 1.3 * (1 - (1 - abre) ** 3) + 6 * s
    ctx.globalCompositeOperation = 'destination-out'
    const g = ctx.createRadialGradient(cx, cy, r0 * 0.7, cx, cy, r0 * 1.1)
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    borde(r0 * 1.1, 0.07)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'lighter'

  if (d < 0) {
    // ── La carga: la luz llega de todas partes y dibuja la pokébola ──
    for (const q of p.entran) {
      const l = (u - q.t) / (1 - q.t)
      if (l <= 0 || l >= 1) continue
      const e = l * l, e0 = Math.max(0, l - 0.07) ** 2
      const pos = (k) => { const r = q.r * R * (1 - k), a = q.ang + q.giro * k; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] }
      const [x1, y1] = pos(e), [x0, y0] = pos(e0)
      ctx.strokeStyle = `rgba(${q.oro ? ORO : LILA},${Math.min(1, l * 3)})`
      ctx.lineWidth = q.g * s
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
    }
    destello((1.5 + 5 * u) * s, 0.15 + 0.85 * u)

    const rb = 88 * s * (1 + 0.03 * Math.sin(t * (6 + 16 * u)))
    ctx.save()
    ctx.translate(cx, cy)
    // Al final se sacude como una pokébola a punto de abrirse
    ctx.rotate(Math.sin(t * 42) * 0.1 * entre((u - 0.8) / 0.2))
    ctx.shadowColor = `rgb(${LILA})`; ctx.shadowBlur = 26 * s
    ctx.strokeStyle = `rgba(255,245,255,${0.55 + 0.45 * u})`
    ctx.lineWidth = 3.2 * s
    const aro = entre(u / 0.55), cinto = entre((u - 0.3) / 0.3), boton = entre((u - 0.5) / 0.25)
    ctx.beginPath(); ctx.arc(0, 0, rb, -Math.PI / 2, -Math.PI / 2 + TAU * aro); ctx.stroke()
    if (cinto > 0) {
      const largo = rb * 0.68 * cinto
      ctx.beginPath(); ctx.moveTo(-rb, 0); ctx.lineTo(-rb + largo, 0); ctx.moveTo(rb, 0); ctx.lineTo(rb - largo, 0); ctx.stroke()
    }
    if (boton > 0) { ctx.beginPath(); ctx.arc(0, 0, rb * 0.32, Math.PI, Math.PI + TAU * boton); ctx.stroke() }
    ctx.restore()

    const orbe = (10 + 62 * u * u) * s * (1 + 0.14 * Math.sin(t * (8 + 22 * u)))
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, orbe)
    g.addColorStop(0, `rgba(255,255,255,${0.5 + 0.5 * u})`); g.addColorStop(0.35, `rgba(${LILA},${0.75 * u})`); g.addColorStop(1, `rgba(${LILA},0)`)
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(cx, cy, orbe, 0, TAU); ctx.fill()
  } else {
    // ── El estallido ──
    if (d < 1.7) {
      const alfa = (1 - d / 1.7) ** 2 * 0.55
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.2)
      g.addColorStop(0, `rgba(255,244,214,${alfa})`); g.addColorStop(1, `rgba(${LILA},0)`)
      ctx.fillStyle = g
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU + d * 0.22, ancho = k % 2 ? 0.035 : 0.075
        ctx.beginPath(); ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(a - ancho) * R * 1.3, cy + Math.sin(a - ancho) * R * 1.3)
        ctx.lineTo(cx + Math.cos(a + ancho) * R * 1.3, cy + Math.sin(a + ancho) * R * 1.3)
        ctx.closePath(); ctx.fill()
      }
    }
    // El filo encendido del rasgón
    if (d < ABRE) {
      const alfa = 1 - abre ** 2
      ctx.save()
      ctx.shadowColor = `rgb(${LILA})`; ctx.shadowBlur = 30 * s
      borde(r0 * 0.92, 0.07)
      ctx.strokeStyle = `rgba(${LILA},${0.4 * alfa})`; ctx.lineWidth = 16 * s; ctx.stroke()
      ctx.strokeStyle = `rgba(${ORO},${alfa})`; ctx.lineWidth = 5 * s; ctx.stroke()
      ctx.strokeStyle = `rgba(255,255,255,${alfa})`; ctx.lineWidth = 1.6 * s; ctx.stroke()
      ctx.restore()
    }
    // Tres ondas que se adelantan al rasgón
    ;['255,255,255', ORO, LILA].forEach((color, k) => {
      const q = (d - k * 0.13) / (1 + 0.3 * k)
      if (q <= 0 || q >= 1) return
      ctx.strokeStyle = `rgba(${color},${1 - q})`
      ctx.lineWidth = (11 - 3 * k) * s * (1 - q) + 1
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.3 * (1 - (1 - q) ** 3), 0, TAU); ctx.stroke()
    })
    // Chispas que salen despedidas
    for (const q of p.salen) {
      if (d >= q.vida) continue
      const lejos = (k) => q.v * R * (1 - Math.exp(-2.4 * k)) / 1.5
      const r1 = lejos(d), r2 = lejos(Math.max(0, d - 0.05)), cos = Math.cos(q.ang), sen = Math.sin(q.ang)
      ctx.strokeStyle = `rgba(${q.oro ? ORO : q.blanca ? '255,255,255' : LILA},${(1 - d / q.vida) * (0.6 + 0.4 * Math.sin(d * 30 + q.ang * 9))})`
      ctx.lineWidth = q.g * s
      ctx.beginPath(); ctx.moveTo(cx + cos * r2, cy + sen * r2); ctx.lineTo(cx + cos * r1, cy + sen * r1 + 0.01); ctx.stroke()
    }
    if (d < 0.9) destello((5 + 70 * Math.max(0, 1 - d / 0.3)) * s, 1 - d / 0.9)
    // Motas de luz que se quedan flotando mientras se lee el nombre
    const resto = TOTAL - CARGA
    for (const q of p.motas) {
      const alfa = Math.sin(Math.PI * entre((d - 0.3) / (resto - 0.5))) * (0.45 + 0.4 * Math.sin(d * q.pulso + q.fase))
      if (alfa <= 0) continue
      ctx.fillStyle = `rgba(${q.oro ? ORO : LILA},${alfa})`
      ctx.beginPath(); ctx.arc(q.x * W + Math.sin(d * 0.8 + q.fase) * 14 * s, ((q.y - d * q.v) % 1 + 1) % 1 * H, q.g * s, 0, TAU); ctx.fill()
    }
    // El fogonazo, por encima de todo
    if (d < 0.5) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = `rgba(255,250,255,${(1 - d / 0.5) ** 2})`
      ctx.fillRect(-60, -60, W + 120, H + 120)
    }
  }
  ctx.restore()
}

const sortear = () => ({
  entran: Array.from({ length: 120 }, () => ({ ang: azar(0, TAU), r: azar(0.5, 1.15), t: azar(0, 0.6), giro: azar(0.5, 1.9), g: azar(1, 2.6), oro: Math.random() < 0.4 })),
  salen: Array.from({ length: 180 }, () => ({ ang: azar(0, TAU), v: azar(0.3, 1.5), vida: azar(0.7, 2.3), g: azar(1, 3.2), oro: Math.random() < 0.45, blanca: Math.random() < 0.3 })),
  motas: Array.from({ length: 48 }, () => ({ x: azar(0, 1), y: azar(0, 1), v: azar(0.01, 0.05), g: azar(1, 2.6), fase: azar(0, TAU), pulso: azar(2, 6), oro: Math.random() < 0.6 })),
})

/**
 * `imagen` → la del mapa (se espera a tenerla); `onEstallido` → ya se ve el mapa; `onFin` → se quita.
 * `pantalla` → tapa la pantalla entera, por encima de todo (el jugador, cuyo mapa ya la ocupa); sin él, solo el mapa.
 */
export default function Revelacion({ imagen, nombre, onEstallido, onFin, pantalla = false }) {
  const lienzo = useRef(null)
  const [fase, setFase] = useState('espera')   // espera → carga → abierto, o suave
  const avisos = useRef({ onEstallido, onFin })
  useEffect(() => { avisos.current = { onEstallido, onFin } })
  const desde = useRef(0)

  useEffect(() => {
    const suave = sinMovimiento() || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let vivo = true, arrancado = false, raf = 0, reloj = 0, quitarMedida = null
    const arrancar = () => {
      if (!vivo || arrancado) return
      arrancado = true
      desde.current = performance.now()
      if (suave) {
        setFase('suave')
        sonarRevelacion(0, true)
        avisos.current.onEstallido?.()
        reloj = setTimeout(() => avisos.current.onFin?.(), SUAVE * 1000)
        return
      }
      const cv = lienzo.current, ctx = cv?.getContext('2d')
      if (!ctx) { avisos.current.onEstallido?.(); avisos.current.onFin?.(); return }
      const lado = { W: 0, H: 0, dpr: 1 }
      const medir = () => {
        const r = cv.parentElement.getBoundingClientRect()
        lado.W = r.width; lado.H = r.height
        // En pantallas grandes, a un píxel por píxel: es luz difusa y así va fluido
        lado.dpr = r.width * r.height > 1.1e6 ? 1 : Math.min(window.devicePixelRatio || 1, 2)
        cv.width = Math.max(1, Math.round(r.width * lado.dpr)); cv.height = Math.max(1, Math.round(r.height * lado.dpr))
      }
      medir()
      window.addEventListener('resize', medir)
      quitarMedida = () => window.removeEventListener('resize', medir)
      const particulas = sortear()
      let estallo = false
      const cuadro = () => {
        if (!vivo) return
        const t = (performance.now() - desde.current) / 1000
        if (t >= TOTAL) { avisos.current.onFin?.(); return }
        pintar(ctx, lado, t, particulas)
        if (!estallo && t >= CARGA) { estallo = true; setFase('abierto'); avisos.current.onEstallido?.() }
        raf = requestAnimationFrame(cuadro)
      }
      pintar(ctx, lado, 0, particulas)
      setFase('carga')
      sonarRevelacion(CARGA)
      raf = requestAnimationFrame(cuadro)
    }
    // Sin la imagen no hay nada que revelar: se espera a tenerla (pero no para siempre)
    const img = new Image()
    img.onload = img.onerror = arrancar
    img.src = imagen
    const tope = setTimeout(arrancar, 5000)
    return () => { vivo = false; cancelAnimationFrame(raf); clearTimeout(reloj); clearTimeout(tope); quitarMedida?.(); img.onload = img.onerror = null }
  }, [imagen])

  // Un toque la salta, pero solo cuando ya se vio lo gordo (que nadie se la pierda sin querer)
  const saltar = () => { if (fase === 'suave' || (fase === 'abierto' && performance.now() - desde.current > (CARGA + 1.4) * 1000)) onFin?.() }

  const capa = (
    <div className={`mapa-rev ${pantalla ? 'mapa-rev-pantalla' : ''} ${fase === 'suave' ? 'mapa-rev-suave' : ''}`} style={fase === 'espera' ? { background: FONDO } : undefined}
      onPointerDown={(e) => { e.stopPropagation(); saltar() }} role="presentation">
      <canvas ref={lienzo} className="absolute inset-0 w-full h-full" />
      {(fase === 'abierto' || fase === 'suave') && (
        <div className="mapa-rev-rotulo">
          <span className="mapa-rev-sobre">{tm('revelacion.sobre')}</span>
          <span className="mapa-rev-nombre">{nombre}</span>
          <span className="mapa-rev-linea" />
        </div>
      )}
    </div>
  )
  return pantalla ? createPortal(capa, document.body) : capa
}
