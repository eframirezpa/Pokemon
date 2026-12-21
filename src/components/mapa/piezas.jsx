// Piezas que comparten la vista del mapa y el editor de cuadrícula.
import { useId } from 'react'
import { dimensiones } from '../../lib/mapa'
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
