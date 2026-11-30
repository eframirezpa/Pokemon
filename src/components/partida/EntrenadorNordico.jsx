const BORDE = '#140e1a'
const trazo = { stroke: BORDE, strokeWidth: 1.1, strokeLinejoin: 'round', strokeLinecap: 'round' }
const linea = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const PIEL = '#e6b592', PIEL_S = '#c48e6c'
const TELA = '#51686b', TELA_S = '#38494d', TELA_L = '#6b8689'
const CUERO = '#6a4a32', CUERO_S = '#4a3222'
const PELO = '#a9aeb4', PELO_S = '#7c8289', PELO_L = '#d6dade'
const ACERO = '#aab4bf', ACERO_S = '#73808d'

/* Ribete de piel: una banda con el borde en picos */
const Piel = ({ d }) => <path d={d} fill={PELO} {...trazo} />

/**
 * Entrenador nórdico, dibujo propio (el de Rave Stark): abrigo con cuello de
 * piel, correas de cuero, botas forradas y el hacha a la espalda. Camina hacia
 * el campo del DM; `brazo` es el que adelanta para llamar a su Pokémon.
 */
export default function EntrenadorNordico({ className = '', style }) {
  const halo = { filter: 'drop-shadow(0 0 1.4px rgba(255,255,255,.45))' }
  return (
    <svg viewBox="0 0 150 184" className={className} style={{ overflow: 'visible', ...style }} aria-hidden>
      <ellipse cx="72" cy="178" rx="52" ry="6" fill="#0009" />
      <g style={halo}>
        {/* Hacha y morral, a la espalda */}
        <path d="M49 74L37 12l5-1 13 62z" fill={CUERO} {...trazo} />
        <path d="M33 14q-14 2-17 16 10 2 18-2l5-4-2-10zM43 12l8-3 3 12-8 3z" fill={ACERO} {...trazo} />
        <path d="M18 28q8 1 15-2" stroke={ACERO_S} strokeWidth="1.6" {...linea} />
        <path d="M47 52q24-9 48 0v20H47z" fill="#6f6a48" {...trazo} /><path d="M47 60h48" stroke={BORDE} strokeWidth=".9" opacity=".6" />
        {/* Piernas en zancada y botas forradas */}
        <path d="M56 116l19 4-17 36-18-5z" fill={TELA_S} {...trazo} />
        <path d="M36 150l22 6-3 14-22 1q-3-12 3-21z" fill={CUERO_S} {...trazo} />
        <Piel d="M35 147l4 2 3-3 4 4 4-2 3 4 5-1-2 7-4-2-3 3-4-4-4 2-3-4-5 1z" />
        <path d="M26 170h30l2 8H22q0-5 4-8z" fill="#2a1e16" {...trazo} />
        <path d="M70 116l22-3 12 32-4 8-18 2z" fill={TELA} {...trazo} />
        <path d="M82 150l20-3 5 20-22 3z" fill={CUERO} {...trazo} />
        <Piel d="M80 146l5 2 3-4 4 4 4-3 3 4 5-2-1 8-4-2-3 4-4-4-4 3-4-4-4 2z" />
        <path d="M84 168h24q10 3 12 10H84z" fill="#2a1e16" {...trazo} />
        <path d="M88 156l14-2M89 162l14-2" stroke={BORDE} strokeWidth=".8" {...linea} opacity=".6" />
        {/* Abrigo largo, con faldón */}
        <path d="M49 70q22-9 44 0l7 52q-8 8-20 6l-7-14-7 15q-12 1-20-7z" fill={TELA} {...trazo} />
        <path d="M82 66q7 1 11 4l7 52q-6 6-14 6z" fill={TELA_S} opacity=".85" />
        <path d="M54 76l-3 44" stroke={TELA_L} strokeWidth="2.2" {...linea} opacity=".7" />
        <Piel d="M46 120l5 2 3-3 4 4 5-2 4 4 4-3-1 7-5-1-3 4-5-3-4 3-4-4-4 1z" />
        {/* Correas cruzadas, cinturón y bolsa */}
        <path d="M54 70l34 34-4 4-34-34zM88 70L58 104l-4-4 30-34z" fill={CUERO} {...trazo} />
        <path d="M48 102q23 6 48 0l1 9q-25 6-50 0z" fill={CUERO_S} {...trazo} />
        <circle cx="72" cy="109" r="4.6" fill="none" stroke={ACERO} strokeWidth="2.2" /><circle cx="72" cy="109" r="4.600" fill="none" stroke={BORDE} strokeWidth=".7" />
        <path d="M50 110h13l1 13q-7 3-14 0z" fill={CUERO} {...trazo} /><path d="M50 115h13" stroke={BORDE} strokeWidth=".8" opacity=".6" />
      </g>
      {/* Brazo de atrás */}
      <g style={halo}>
        <path d="M49 72q-9 4-11 14l-3 20 11 3 8-22z" fill={TELA_S} {...trazo} />
        <path d="M34 104l12 4-3 16-11-3z" fill={CUERO_S} {...trazo} />
        <Piel d="M33 101l4 2 3-2 3 3 4-1-1 6-4-1-3 2-3-3-4 1z" />
        <path d="M32 122l9 2 1 6-5 3-6-3z" fill={PIEL} {...trazo} />
      </g>
      {/* Cuello de piel, broches y collar */}
      <g style={halo}>
        <path d="M40 72l5-4-2-6 7-1 1-6 7 2 4-5 6 4 6-5 5 5 7-3 2 6 7 0-1 7 6 3-5 5 3 6-7 1-2 6-6-3-5 5-5-5-6 4-5-5-6 4-4-6-7 1 1-7-6-2z" fill={PELO} {...trazo} />
        <path d="M50 62l5 3M62 57l3 5M76 56l-2 5M88 60l-4 4M94 70l-6 2M46 72l6 1" stroke={PELO_L} strokeWidth="2" {...linea} />
        <path d="M52 80l4-3M66 84l2-4M80 83l-2-4M90 78l-4-2" stroke={PELO_S} strokeWidth="1.6" {...linea} />
        <circle cx="54" cy="78" r="5" fill={ACERO} {...trazo} /><circle cx="54" cy="78" r="2" fill={ACERO_S} />
        <circle cx="90" cy="76" r="5" fill={ACERO} {...trazo} /><circle cx="90" cy="76" r="2" fill={ACERO_S} />
        <path d="M62 78q10 9 20-1" stroke="#c9a23e" strokeWidth="1.2" {...linea} />
        <circle cx="66" cy="82" r="2" fill="#e2bd55" stroke={BORDE} strokeWidth=".7" /><circle cx="72" cy="84" r="2.400" fill="#e2bd55" stroke={BORDE} strokeWidth=".7" /><circle cx="78" cy="82" r="2" fill="#e2bd55" stroke={BORDE} strokeWidth=".7" />
      </g>
      {/* Cabeza: pelo corto y barba */}
      <g style={halo}>
        <path d="M65 52h13v10q-6 4-13 0z" fill={PIEL_S} {...trazo} />
        <path d="M58 30q-2 24 14 27 15-3 14-27z" fill={PIEL} {...trazo} />
        <path d="M79 32q1 17-7 24 14-4 13-24z" fill={PIEL_S} opacity=".7" />
        <path d="M58 40q0 16 14 18 14-2 14-18l-4 6q-10 4-20 0z" fill="#4a3628" {...trazo} />
        <path d="M67 47q5-2 10 0" stroke={PIEL_S} strokeWidth="1.6" {...linea} />
        <path d="M57 34q-3-18 15-19 17 0 15 19l-4-7q-11-5-22 0z" fill="#3a2a20" {...trazo} />
        <path d="M61 22q6-5 13-5" stroke="#6a5444" strokeWidth="1.6" {...linea} />
        <path d="M63 35l7 1M76 36l6-1" stroke={BORDE} strokeWidth="1.6" {...linea} />
        <circle cx="67" cy="38.500" r="1.300" fill={BORDE} /><circle cx="79" cy="38.500" r="1.300" fill={BORDE} />
        <path d="M73 38v5l2 1" stroke={PIEL_S} strokeWidth="1.1" {...linea} />
      </g>
      {/* Brazo que adelanta para llamar a su Pokémon */}
      <g data-e="brazo" style={{ transformBox: 'view-box', transformOrigin: '92px 74px', ...halo }}>
        <path d="M88 70q10 2 13 12l5 20-11 4-10-22z" fill={TELA} {...trazo} />
        <path d="M95 103l12-4 5 16-11 4z" fill={CUERO} {...trazo} />
        <Piel d="M93 101l4 1 3-3 3 3 4-2 1 6-4 0-3 3-3-3-4 2z" />
        <path d="M98 108l11-4M100 113l11-4" stroke={BORDE} strokeWidth=".8" {...linea} opacity=".6" />
        <path d="M102 118l10-3 3 6-4 5-7-1z" fill={PIEL} {...trazo} />
        <path d="M106 121l6-2M107 124l4-1" stroke={BORDE} strokeWidth=".8" {...linea} />
      </g>
    </svg>
  )
}
