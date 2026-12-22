// Piezas que comparten la vista del mapa y el editor de cuadrícula.
import { colorTerreno } from '../../lib/terrenoColor'
import { useEffect, useId, useRef } from 'react'
import { dimensiones, distanciaFt, enCapa, esquinaDeCelda } from '../../lib/mapa'
import { hpColor } from '../../lib/partidaShared'
import { ESTADOS } from '../../lib/estados'
import './mapa.css'

const PORCLAVE = new Map(ESTADOS.map(e => [e.clave, e]))

/**
 * La cuadrícula, en píxeles de la imagen. `k` es la escala a la que se está
 * viendo: las líneas se adelgazan al acercar para medir siempre ~1 px de pantalla.
 * Dos trazos (oscuro debajo, claro encima) para que se lea sobre cualquier mapa.
 */
export function Cuadricula({ cal, k = 1, fuerte = false }) {
  const id = useId()
  const { cols, filas } = dimensiones(cal)
  if (!cols || !filas) return null
  const c = cal.celda, ox = cal.offsetX || 0, oy = cal.offsetY || 0
  const px = 1 / (k || 1)
  const trazo = `M ${c} 0 L 0 0 0 ${c}`
  return (
    <svg width={cal.ancho} height={cal.alto} className="absolute left-0 top-0 pointer-events-none" aria-hidden>
      <defs>
        <pattern id={id} x={ox} y={oy} width={c} height={c} patternUnits="userSpaceOnUse">
          <path d={trazo} fill="none" stroke="#000" strokeOpacity={fuerte ? 0.7 : 0.35} strokeWidth={px * 3} />
          <path d={trazo} fill="none" stroke={fuerte ? '#C77DFF' : '#fff'} strokeOpacity={fuerte ? 1 : 0.5} strokeWidth={px} />
        </pattern>
      </defs>
      <rect x={ox} y={oy} width={cols * c} height={filas * c} fill={`url(#${id})`} />
      <rect x={ox} y={oy} width={cols * c} height={filas * c} fill="none"
        stroke={fuerte ? '#C77DFF' : '#fff'} strokeOpacity={fuerte ? 1 : 0.5} strokeWidth={px} />
    </svg>
  )
}

/** Botón cuadrado de las barras que flotan sobre el mapa */
export function BotonMapa({ activo = false, title, className = '', children, ...props }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={props['aria-pressed'] ?? undefined} {...props}
      className={`h-9 min-w-9 px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors
                  disabled:opacity-40 ${activo ? 'bg-acento text-white' : 'text-texto hover:bg-relleno-2'} ${className}`}>
      {children}
    </button>
  )
}

/**
 * El retrato redondo de una ficha con sus aros. Llena a su contenedor (que
 * debe ser cuadrado y `relative`): lo usan el token del mapa y la vista
 * ampliada, así que no lleva ninguna medida en píxeles propia.
 *
 * De fuera adentro: el aro de estados alterados (partido en un tramo por
 * estado, cada uno de su color; sin estados no se dibuja), el aro de vida y el
 * retrato, con el color de quién es (el de cada jugador, o claro para lo del
 * DM) como borde fino. Sin vida conocida —lo oculto del DM— no hay aro de vida.
 * Si es su turno late un aro dorado; con poca vida late el retrato.
 */
export function RetratoFicha({ ficha, resaltado = false, golpeado = false }) {
  const v = ficha.vida
  const pct = v ? Math.round((v.hp / v.max) * 100) : null
  const caido = v && v.hp <= 0
  const estados = caido ? [] : (ficha.estados || []).map(c => PORCLAVE.get(c)).filter(Boolean)
  const n = estados.length
  const hueco = n > 1 ? 3 : 0
  const late = v && !caido ? (pct <= 20 ? 'mapa-vida-baja' : pct <= 50 ? 'mapa-vida-media' : '') : ''
  return (
    <span className={`absolute inset-0 ${golpeado ? 'mapa-golpe' : ''}`}>
      {/* El terreno en el que está: su «piso», como bajo los iconos de la mesa */}
      {ficha.terreno && (
        <span aria-hidden className="absolute left-[2%] right-[2%] bottom-[-7%] h-[34%] rounded-[50%] pointer-events-none"
          style={{ background: `radial-gradient(ellipse at center, ${colorTerreno(ficha.terreno)} 0%, ${colorTerreno(ficha.terreno)}CC 60%, ${colorTerreno(ficha.terreno)}33 100%)`, boxShadow: `0 0 0 1.5cqw rgba(0,0,0,.55), 0 0 8cqw ${colorTerreno(ficha.terreno)}` }} />
      )}
      {ficha.enTurno && !caido && <span className="mapa-turno absolute inset-[1%] rounded-full pointer-events-none" />}
      {resaltado && <span className="absolute inset-[-8%] rounded-full pointer-events-none" style={{ boxShadow: '0 0 0 3cqw #fff, 0 0 18cqw 8cqw #7F00B2' }} />}
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
        {n > 0 && <circle cx="50" cy="50" r="47" fill="none" strokeWidth="6" stroke="#000" strokeOpacity="0.7" />}
        {estados.map((e, i) => (
          <circle key={e.clave} cx="50" cy="50" r="47" fill="none" strokeWidth="5" pathLength="100" stroke={e.color}
            strokeDasharray={`${100 / n - hueco} ${100}`} strokeDashoffset={-(i * 100) / n - hueco / 2} />
        ))}
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="8" stroke="#000" strokeOpacity="0.55" />
        {v && <circle cx="50" cy="50" r="40" fill="none" strokeWidth="6" strokeLinecap="round" pathLength="100"
          strokeDasharray={`${pct} 100`} style={{ stroke: hpColor(pct), transition: 'stroke-dasharray .3s' }} />}
      </svg>
      <span className={`absolute inset-[14.5%] rounded-full overflow-hidden grid place-items-center ${ficha.forma === 'retrato' ? 'bg-[#1B1B22]' : 'bg-[#DCDCE6]'}`}
        style={{ outline: `3cqw ${ficha.oculta ? 'dashed' : 'solid'} ${ficha.color}`, outlineOffset: '-3cqw', opacity: ficha.oculta ? 0.8 : 1, filter: caido ? 'grayscale(1) brightness(.6)' : undefined }}>
        {ficha.imagen
          ? <img src={ficha.imagen} alt="" draggable={false}
              className={`w-full h-full pointer-events-none ${ficha.forma === 'retrato' ? 'object-cover' : 'object-contain'} ${ficha.forma === 'sprite' ? 'scale-[1.35]' : ''} ${ficha.forma === 'silueta' ? 'p-[10%]' : ''}`} />
          : <span className="font-black text-white" style={{ fontSize: '42cqw' }}>{(ficha.nombre || '?').trim().charAt(0).toUpperCase()}</span>}
        {late && <span className={`${late} absolute inset-0 rounded-full pointer-events-none`} />}
      </span>
      {/* Cada estado, con su icono sobre el aro (además de su tramo de color): se reparten por la derecha (arriba va el pin; abajo, el nombre) */}
      {estados.map((e, i) => {
        const ang = (-20 + (i - (n - 1) / 2) * 40) * (Math.PI / 180)
        return (
          <span key={e.clave} aria-hidden title={e.label} className="absolute grid place-items-center rounded-full pointer-events-none leading-none"
            style={{ left: `${50 + 47 * Math.cos(ang)}%`, top: `${50 + 47 * Math.sin(ang)}%`, width: '34cqw', height: '34cqw', transform: 'translate(-50%, -50%)',
              fontSize: '21cqw', background: 'rgba(12,12,16,.88)', boxShadow: `0 0 0 2.5cqw ${e.color}` }}>
            {e.icono}
          </span>
        )
      })}
    </span>
  )
}

/** Los estados alterados de una ficha con icono y nombre (vista ampliada) */
export function EstadosFicha({ ficha, className = '' }) {
  const estados = (ficha.estados || []).map(c => PORCLAVE.get(c)).filter(Boolean)
  if (!estados.length) return null
  return (
    <ul className={`flex flex-wrap justify-center gap-1.5 ${className}`}>
      {estados.map(e => (
        <li key={e.clave} className="h-7 pl-1.5 pr-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 text-[13px] font-bold text-white"
          style={{ boxShadow: `inset 0 0 0 2px ${e.color}` }}>
          <span aria-hidden>{e.icono}</span> {e.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Una capa por casilla pintada sobre el mapa: la niebla (se pintan las casillas
 * SIN bit: lo no revelado) o las zonas prohibidas (las que lo tienen).
 * Es un canvas de un píxel por casilla estirado sobre la cuadrícula: da igual
 * que el mapa tenga 600 casillas o 160 000.
 *
 * `borde` añade un anillo de una casilla alrededor que copia a su vecina: tapa
 * también las casillas cortadas del borde de la imagen, que no son del tablero.
 *
 * `suave` difumina los bordes para que no se distingan las casillas (jugadores
 * y espectador: no deben poder contar distancias sobre el mapa).
 */
export function CapaCasillas({ cal, bits, vacias = false, rgba, borde = false, suave = false }) {
  const ref = useRef(null)
  const { cols, filas } = dimensiones(cal)
  const m = borde ? 1 : 0
  const [r, g, b, a] = rgba
  useEffect(() => {
    const cv = ref.current
    if (!cv || !cols || !filas) return
    const w = cols + 2 * m, h = filas + 2 * m
    cv.width = w; cv.height = h
    const ctx = cv.getContext('2d')
    const img = ctx.createImageData(w, h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = Math.min(cols - 1, Math.max(0, x - m)), f = Math.min(filas - 1, Math.max(0, y - m))
      if (enCapa(bits, cols, c, f) === vacias) continue
      const i = (y * w + x) * 4
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a
    }
    ctx.putImageData(img, 0, 0)
  }, [bits, cols, filas, m, vacias, r, g, b, a])
  const c = cal.celda
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      <canvas ref={ref} className="absolute max-w-none"
        style={{ left: (cal.offsetX || 0) - m * c, top: (cal.offsetY || 0) - m * c, width: (cols + 2 * m) * c, height: (filas + 2 * m) * c, ...(suave ? { filter: `blur(${c * 0.42}px)` } : { imageRendering: 'pixelated' }) }} />
    </div>
  )
}

// Dibujos por casilla, en una caja de 24 × 24: rocas (terreno difícil) y ladrillos (muro)
const DIBUJOS = {
  rocas: (ctx) => {
    ctx.fillStyle = 'rgba(58, 38, 14, .9)'; ctx.strokeStyle = 'rgba(255, 236, 200, .85)'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'
    for (const d of ['M3 19.5 5.5 13l4.5-2.5 3.5 4 1 5Z', 'M13.5 19.5l1.5-6 4-1.5 2.5 3.5v4Z', 'M8.5 8.5l2-3 3 .5 1 2.5-2.5 1.5Z']) {
      const p = new Path2D(d); ctx.fill(p); ctx.stroke(p)
    }
  },
  // Un peñasco: el muro para quien no ve casillas (los ladrillos las delatarían)
  penasco: (ctx) => {
    ctx.fillStyle = 'rgba(38, 38, 46, .95)'; ctx.strokeStyle = 'rgba(225, 225, 240, .7)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'
    const p = new Path2D('M2 18 4 9l6-6 8 1 4 7-1 8-7 3-8-1Z'); ctx.fill(p); ctx.stroke(p)
    ctx.stroke(new Path2D('M10 3l1 7 7 3M11 10l-5 4'))
  },
  // Agua: dos olas
  agua: (ctx) => {
    ctx.strokeStyle = 'rgba(225, 242, 255, .9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
    ctx.stroke(new Path2D('M3 9c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0M3 16c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0'))
  },
  // Terreno peligroso: una llama
  peligro: (ctx) => {
    ctx.fillStyle = 'rgba(255, 196, 60, .95)'; ctx.strokeStyle = 'rgba(120, 20, 0, .9)'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'
    const p = new Path2D('M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1-2.5-.5-5 1-9Z'); ctx.fill(p); ctx.stroke(p)
  },
  // Cobertura: matas de hierba alta
  cobertura: (ctx) => {
    ctx.strokeStyle = 'rgba(214, 255, 190, .9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
    ctx.stroke(new Path2D('M5 20c0-5-1-8-3-10M6 20c0-6 1-10 3-13M7 20c1-4 3-6 5-7M14 20c0-5-1-8-3-10M15 20c0-6 1-10 3-13M16 20c1-4 3-6 5-7'))
  },
  // Abismo: una grieta
  abismo: (ctx) => {
    ctx.strokeStyle = 'rgba(190, 190, 215, .75)'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.stroke(new Path2D('M4 4l5 5-3 4 6 3-2 5M15 3l-2 5 5 3-3 4 4 5'))
  },
  muro: (ctx) => {
    ctx.strokeStyle = 'rgba(235, 235, 245, .8)'; ctx.lineWidth = 1.3
    ctx.stroke(new Path2D('M0 8H24M0 16H24M8 0V8M20 0V8M2 8V16M14 8V16M8 16V24M20 16V24'))
  },
}

/**
 * Un dibujo en cada casilla con bit (rocas en el terreno difícil, ladrillos en
 * los muros), para que se distingan sin depender del color. Un solo canvas: en
 * mapas enormes el dibujo baja de resolución en vez de crecer el lienzo.
 * `suelto` los desordena para que no dejen ver la cuadrícula.
 */
export function CapaIconos({ cal, bits, dibujo, suelto = false }) {
  const ref = useRef(null)
  const { cols, filas } = dimensiones(cal)
  useEffect(() => {
    const cv = ref.current
    if (!cv || !cols || !filas) return
    const r = Math.max(6, Math.min(32, Math.floor(4096 / Math.max(cols, filas))))
    cv.width = cols * r; cv.height = filas * r
    const ctx = cv.getContext('2d')
    ctx.clearRect(0, 0, cv.width, cv.height)
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      if (!enCapa(bits, cols, c, f)) continue
      ctx.save(); ctx.translate(c * r, f * r); ctx.scale(r / 24, r / 24)
      if (suelto) {
        // Cada dibujo se corre, gira y cambia de tamaño a su aire (siempre igual para la misma casilla): no forman filas
        let h = (Math.imul(c + 1, 73856093) ^ Math.imul(f + 1, 19349663)) >>> 0
        const azar = () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return h / 4294967296 }
        ctx.translate(12 + (azar() - 0.5) * 16, 12 + (azar() - 0.5) * 16)
        ctx.rotate((azar() - 0.5) * 1.4)
        const e = 0.85 + azar() * 0.6
        ctx.scale(azar() < 0.5 ? -e : e, e)
        ctx.translate(-12, -12)
      }
      DIBUJOS[dibujo]?.(ctx)
      ctx.restore()
    }
  }, [bits, cols, filas, dibujo, suelto])
  return (
    <canvas ref={ref} aria-hidden className="absolute max-w-none pointer-events-none"
      style={{ left: cal.offsetX || 0, top: cal.offsetY || 0, width: cols * cal.celda, height: filas * cal.celda }} />
  )
}

// Figuras que el DM pinta sobre el mapa: cada una llena su rectángulo de casillas
const PUNTOS = {
  triangulo: [[50, 4], [96, 96], [4, 96]],
  estrella: [[50, 3], [61, 37], [97, 37], [68, 59], [79, 95], [50, 73], [21, 95], [32, 59], [3, 37], [39, 37]],
}

/** `figuras`: [{ forma, col, fila, ancho, alto, color, relleno }]. `k`: la escala, para que el trazo mida lo mismo en pantalla */
export function Figuras({ cal, figuras, k = 1 }) {
  if (!figuras?.length) return null
  const c = cal.celda, ox = cal.offsetX || 0, oy = cal.offsetY || 0
  const trazo = Math.max(3 / (k || 1), c * 0.07)
  return (
    <svg width={cal.ancho} height={cal.alto} className="absolute left-0 top-0 pointer-events-none" aria-hidden>
      {figuras.map((g, i) => {
        const m = trazo / 2 + c * 0.06
        const x = ox + g.col * c + m, y = oy + g.fila * c + m, w = g.ancho * c - 2 * m, h = g.alto * c - 2 * m
        const estilo = { fill: g.relleno ? g.color : 'none', fillOpacity: 0.4, stroke: g.color, strokeWidth: trazo, strokeLinejoin: 'round' }
        // Un borde oscuro por debajo para que se lea sobre cualquier mapa
        const sombra = { fill: 'none', stroke: '#000', strokeOpacity: 0.55, strokeWidth: trazo * 1.8, strokeLinejoin: 'round' }
        const dibujo = (p) => (g.forma === 'circulo' ? <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...p} />
          : g.forma === 'cuadrado' ? <rect x={x} y={y} width={w} height={h} rx={c * 0.08} {...p} />
          : <polygon points={(PUNTOS[g.forma] || PUNTOS.triangulo).map(([px, py]) => `${x + (px / 100) * w},${y + (py / 100) * h}`).join(' ')} {...p} />)
        return <g key={i}>{dibujo(sombra)}{dibujo(estilo)}</g>
      })}
    </svg>
  )
}

/** La regla de medir: una línea de centro a centro de casilla con los pies que hay (la diagonal cuenta como un paso) */
export function Regla({ cal, a, b, k = 1 }) {
  const centro = (p) => { const e = esquinaDeCelda(cal, p.col, p.fila); return { x: e.x + cal.celda / 2, y: e.y + cal.celda / 2 } }
  const p = centro(a), q = centro(b)
  const px = 1 / (k || 1)
  return (
    <>
      <svg width={cal.ancho} height={cal.alto} className="absolute left-0 top-0 pointer-events-none overflow-visible" aria-hidden>
        <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#000" strokeOpacity="0.7" strokeWidth={px * 7} strokeLinecap="round" />
        <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#FFD60A" strokeWidth={px * 3} strokeLinecap="round" strokeDasharray={`${px * 10} ${px * 7}`} />
        <circle cx={p.x} cy={p.y} r={px * 6} fill="#FFD60A" stroke="#000" strokeWidth={px * 2} />
        <circle cx={q.x} cy={q.y} r={px * 6} fill="#FFD60A" stroke="#000" strokeWidth={px * 2} />
      </svg>
      <span className="absolute pointer-events-none whitespace-nowrap rounded-lg bg-black/85 text-[#FFD60A] font-black tabular-nums"
        style={{ left: q.x, top: q.y, transform: `translate(${14 * px}px, ${-34 * px}px)`, fontSize: 18 * px, padding: `${2 * px}px ${8 * px}px`, zIndex: 40 }}>
        {distanciaFt(a, b, cal.ftCelda || 5)} ft
      </span>
    </>
  )
}
