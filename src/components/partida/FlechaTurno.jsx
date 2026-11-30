import { useId } from 'react'

/**
 * Flecha violeta en 3D (el mismo violeta del brillo del turno) que señala a quien tiene el turno. Late suave arriba y
 * abajo (o a los lados) para llamar la atención sin tapar nada.
 *
 *   hacia — 'abajo' (va encima de la figura) | 'izquierda' (va a su derecha)
 *   px    — alto de la flecha apuntando abajo
 */
export default function FlechaTurno({ hacia = 'abajo', px = 34, className = '' }) {
  const id = useId().replace(/:/g, '')
  const forma = 'M13 2 H27 V25 H37 L20 45 L3 25 H13 Z'
  return (
    <span aria-hidden className={`pointer-events-none block ${hacia === 'izquierda' ? 'flecha-turno-x' : 'flecha-turno-y'} ${className}`}>
      <svg viewBox="0 0 42 52" width={px * 0.84} height={px}
        style={{ transform: hacia === 'izquierda' ? 'rotate(90deg)' : undefined, overflow: 'visible', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.55))' }}>
        <defs>
          <linearGradient id={`cara-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#E6C2FF" />
            <stop offset=".45" stopColor="#B45CE6" />
            <stop offset="1" stopColor="#7F00B2" />
          </linearGradient>
          <linearGradient id={`brillo-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset=".6" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Canto: la misma forma corrida y más oscura da el volumen */}
        <path d={forma} transform="translate(3.5 3.5)" fill="#3D0057" />
        <path d={forma} transform="translate(1.75 1.75)" fill="#5A0082" />
        {/* Cara, con su brillo arriba y un filo claro */}
        <path d={forma} fill={`url(#cara-${id})`} stroke="#4B006B" strokeWidth="1" strokeLinejoin="round" />
        <path d={forma} fill={`url(#brillo-${id})`} />
        <path d="M14.5 4 V26" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  )
}
