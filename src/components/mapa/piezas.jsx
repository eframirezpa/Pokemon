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
 */
export function CapaCasillas({ cal, bits, vacias = false, rgba, borde = false }) {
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
        style={{ left: (cal.offsetX || 0) - m * c, top: (cal.offsetY || 0) - m * c, width: (cols + 2 * m) * c, height: (filas + 2 * m) * c, imageRendering: 'pixelated' }} />
    </div>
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
