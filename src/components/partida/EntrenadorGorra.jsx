import { useId } from 'react'

const mezcla = (c, con, k) => `color-mix(in srgb, ${c}, ${con} ${k}%)`
const BORDE = '#140e1a'
const PIEL = '#f0c39c', PIEL_S = '#d39c74'
const JEAN = '#4a74b8', JEAN_S = '#30508a', JEAN_L = '#6d95d4'
const linea = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const trazo = { stroke: BORDE, strokeWidth: 1.1, strokeLinejoin: 'round', strokeLinecap: 'round' }

/**
 * Entrenador genérico, dibujo propio, con contorno y sombreado como los
 * Pokémon: zancada hacia el campo del DM, un brazo señalando y la otra mano en
 * la visera, que le tapa los ojos. Chaqueta abierta (violeta los jugadores,
 * negra el DM) y, en el pecho, el icono de quien juega (o "?").
 */
export default function EntrenadorGorra({ color, avatar, inicial, incognito, className = '', style }) {
  const id = useId().replace(/:/g, '')
  const s = mezcla(color, '#000', 34), l = mezcla(color, '#fff', 26)
  // Halo claro: de negro (el DM) el contorno no se vería contra el fondo
  const halo = { filter: 'drop-shadow(0 0 1.6px rgba(255,255,255,.55))' }
  return (
    <svg viewBox="0 0 150 184" className={className} style={{ overflow: 'visible', ...style }} aria-hidden>
      <ellipse cx="68" cy="178" rx="56" ry="6" fill="#0009" />
      <g style={halo}>
        {/* Pierna de atrás, estirada */}
        <path d="M55 105l20 7-36 57-20-5z" fill={JEAN_S} {...trazo} />
        <path d="M22 160l19 6" stroke={BORDE} strokeWidth=".9" {...linea} opacity=".6" />
        <path d="M9 167q5-7 15-6l17 6q5 5 3 11H9z" fill="#f4eef6" {...trazo} />
        <path d="M9 174h35" stroke={color} strokeWidth="3" /><path d="M20 164l6 3M26 163l5 4" stroke={BORDE} strokeWidth=".9" {...linea} />
        {/* Pierna de delante, flexionada */}
        <path d="M65 110l24-5 21 30 6 33-18 3-5-27z" fill={JEAN} {...trazo} />
        <path d="M67 110l8-2 22 34 4 28-3 1-5-27z" fill={JEAN_S} opacity=".75" />
        <path d="M92 110l14 24" stroke={JEAN_L} strokeWidth="3" {...linea} opacity=".8" />
        <path d="M96 142q8-1 13-6" stroke={BORDE} strokeWidth=".9" {...linea} opacity=".6" />
        <path d="M99 162l16-2" stroke={BORDE} strokeWidth=".9" {...linea} opacity=".6" />
        <path d="M96 166h19q14 3 17 12H96z" fill="#f4eef6" {...trazo} />
        <path d="M96 174h35" stroke={color} strokeWidth="3" /><path d="M106 168l5 4M112 168l5 4" stroke={BORDE} strokeWidth=".9" {...linea} />
        {/* Camiseta y chaqueta abierta */}
        <path d="M60 64l22-3 5 46q-14 5-28 2z" fill="#2a2333" {...trazo} />
        <path d="M49 69q6-6 14-6l1 47q-7 0-12-2z" fill={color} {...trazo} />
        <path d="M79 60q8 0 13 5l2 40q-5 3-10 4z" fill={s} {...trazo} />
        <path d="M52 72l1 34" stroke={l} strokeWidth="2.4" {...linea} opacity=".75" />
        <path d="M52 100l11 1M84 99l10-2" stroke={BORDE} strokeWidth=".9" {...linea} opacity=".7" />
        <path d="M54 82h6v8h-6z" fill={s} stroke={BORDE} strokeWidth=".9" />
        <path d="M63 63l-9 5 9 13zM80 60l10 5-9 13z" fill="#f4eef6" {...trazo} />
        <path d="M55 104l33-4 1 7-33 4z" fill="#1a1520" {...trazo} /><circle cx="72" cy="105.5" r="3.4" fill="#f6d04a" stroke={BORDE} strokeWidth=".9" />
      </g>
      <circle cx="71" cy="87" r="13.5" fill="#f4eef6" stroke={BORDE} strokeWidth="1.1" /><circle cx="71" cy="87" r="11.5" fill="#17131c" />
      {!incognito && avatar ? (
        <>
          <clipPath id={`p${id}`}><circle cx="71" cy="87" r="11.5" /></clipPath>
          <image href={avatar} x="59.5" y="75.5" width="23" height="23" preserveAspectRatio="xMidYMid slice" clipPath={`url(#p${id})`} />
        </>
      ) : (
        <text x="71" y="93.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#FFD60A">
          {incognito ? '?' : String(inicial || '?').slice(0, 1).toUpperCase()}
        </text>
      )}
      {/* Cabeza agachada: la visera tapa los ojos */}
      <g transform="rotate(9 72 44)" style={halo}>
        <path d="M66 54h12v11q-6 4-12 0z" fill={PIEL_S} {...trazo} />
        <path d="M56 40l-10 3 7 4-7 7 10-1-2 8 9-6zM88 40l10 3-7 4 7 7-10-1 2 8-9-6z" fill="#3a2418" {...trazo} />
        <path d="M58 34q-2 24 14 26 15-2 14-26z" fill={PIEL} {...trazo} />
        <path d="M79 36q1 17-7 23 14-3 13-23z" fill={PIEL_S} opacity=".8" />
        <path d="M59 40h26v5q-13 4-26 0z" fill="#0d0a10" opacity=".7" />
        <path d="M67 53q5 2 9-1" stroke={BORDE} strokeWidth="1" {...linea} />
        <path d="M55 37q-1-27 18-27 18 0 17 27-18-6-35 0z" fill={color} {...trazo} />
        <path d="M76 11q15 3 14 26l-9-2q1-16-5-24z" fill={s} />
        <path d="M61 34q2-17 12-17 9 0 11 17-12-3-23 0z" fill="#f4eef6" {...trazo} />
        <path d="M72 21l4 5-4 5-4-5z" fill={color} stroke={BORDE} strokeWidth=".9" />
        <path d="M59 22q4-8 11-9" stroke={l} strokeWidth="2.4" {...linea} opacity=".8" />
        <path d="M52 37q20-6 40-1 9 3 13 8-15-2-31-2-14 0-22-2z" fill={color} {...trazo} />
        <path d="M53 40q9 2 21 2 16 0 30 2" stroke={s} strokeWidth="1.6" {...linea} />
      </g>
      {/* Mano en la visera: antebrazo, manga hasta el codo y puño cerrado */}
      <g style={halo}>
        <path d="M30.1 54.2L48.5 35.7l5 4.6L35.9 59.8z" fill={PIEL} {...trazo} />
        <path d="M56.7 65.7L37 53q-7 0-8.5 4.5-1 4 2.500 5.500L49.3 76.300z" fill={s} {...trazo} />
        <path d="M37.500 53.500l-5.500 9" stroke={BORDE} strokeWidth=".9" {...linea} opacity=".7" />
        <path d="M46.500 37.500l2.500-5 6-1 3.500 3-1 5.500-5 2.500z" fill={PIEL} {...trazo} />
        <path d="M50 33.500l1.500 4M53 32.800l1.300 4" stroke={BORDE} strokeWidth=".8" {...linea} />
      </g>
      {/* Brazo que señala (y lanza): manga corta, antebrazo y el índice extendido */}
      <g data-e="brazo" style={{ transformBox: 'view-box', transformOrigin: '87px 66px', ...halo }}>
        <path d="M103.7 49.3L121 37.800l4 5.600L108.3 55.900z" fill={PIEL} {...trazo} />
        <path d="M83.300 60.700L100.800 49.500l6.400 9L90.700 71.300q-6-1-7.400-10.600z" fill={color} {...trazo} />
        <path d="M100.800 49.500l2.200-1.500 6.400 9-2.200 1.500z" fill="#f4eef6" {...trazo} />
        <path d="M119.300 38.900l1.900-1.300 4 5.600-1.900 1.300z" fill="#1a1520" {...trazo} />
        <path d="M128.300 32.600l8.600-6.200q2.200-.5 2.600 1.300.2 1.300-.8 2l-8.600 6.200z" fill={PIEL} {...trazo} />
        <path d="M122.300 37.200l4-3.600 4.200-.4 2.600 3.300-.6 4.300-3.800 3.200-4.200-.6z" fill={PIEL} {...trazo} />
        <path d="M126.500 41.800l4.800-3.900M128.800 43l3.500-2.800" stroke={BORDE} strokeWidth=".8" {...linea} />
      </g>
    </svg>
  )
}
