import { escenaDeCampo } from '../../lib/fondoCampo'

// Horizontes en un lienzo de 1200 × 300, pegado abajo. Cada forma son dos
// capas: la lejana, más clara, y el suelo.
const arbol = (x, h) => `M${x} ${240 - h}l${h * 0.28} ${h * 0.5}h-${h * 0.12}l${h * 0.22} ${h * 0.5}h-${h * 0.76}l${h * 0.22} -${h * 0.5}h-${h * 0.12}z`
const fila = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const FORMAS = {
  arboles: [fila(22, i => arbol(i * 57 + 10, 95 + ((i * 37) % 60))) + 'M0 238H1200V300H0z', fila(15, i => arbol(i * 86 + 30, 60 + ((i * 53) % 45)) ) + 'M0 238H1200V300H0z'],
  colinas: ['M0 190Q200 90 430 180T860 160T1200 175V300H0z', 'M0 235Q300 170 620 230T1200 215V300H0z'],
  montanas: ['M0 210L150 90L240 160L390 40L540 170L680 80L820 180L980 55L1110 150L1200 110V300H0z', 'M0 250L220 190L420 240L640 180L880 245L1060 200L1200 235V300H0z'],
  dunas: ['M0 200Q260 110 520 195Q760 120 1000 190Q1110 150 1200 170V300H0z', 'M0 240Q340 175 700 238Q960 190 1200 232V300H0z'],
  olas: [`M0 190${fila(10, () => 'q60 -22 120 0')}V300H0z`, `M-60 235${fila(11, () => 'q60 -20 120 0')}V300H-60z`],
  juncos: [fila(40, i => `M${i * 30 + 6} 250l${(i % 5) - 2} -${50 + ((i * 29) % 70)}l5 0l3 ${50 + ((i * 29) % 70)}z`) + 'M0 246H1200V300H0z', 'M0 255Q300 232 600 252T1200 246V300H0z'],
  algas: [fila(18, i => `M${i * 68 + 20} 260q-22 -${30 + ((i * 17) % 30)} 0 -${60 + ((i * 31) % 50)}q18 -24 4 -48q34 26 14 58q-18 26 2 ${50 + ((i * 31) % 50)}z`) + 'M0 255H1200V300H0z', 'M0 262Q300 240 600 258T1200 252V300H0z'],
  cueva: ['M0 225L90 190L170 232L300 200L420 236L610 195L760 234L930 198L1060 230L1200 205V300H0z', 'M0 258Q300 238 600 256T1200 250V300H0z'],
}
const TECHO_CUEVA = fila(20, i => `M${i * 62} 0h62l-${26 + ((i * 13) % 12)} ${60 + ((i * 47) % 110)}z`)

/* El campo detrás de las figuras. No captura clics ni lo lee un lector de pantalla. */
export default function FondoCampo({ terreno, clima }) {
  const e = escenaDeCampo({ terreno, clima })
  if (!e) return null
  const [lejos, cerca] = FORMAS[e.forma]
  return (
    <div key={e.clave} aria-hidden data-fondo={e.clave} className="pointer-events-none absolute inset-0 -z-10 overflow-hidden animate-bgfade"
      style={{ background: `linear-gradient(to bottom, ${e.cielo[0]} 0%, ${e.cielo[1]} 78%)` }}>
      {e.forma === 'cueva' && (
        <svg viewBox="0 0 1200 180" preserveAspectRatio="xMidYMin slice" className="absolute top-0 inset-x-0 w-full h-[22%]">
          <path d={`M0 0H1200V14H0z${TECHO_CUEVA}`} fill={e.suelo} />
        </svg>
      )}
      <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 inset-x-0 w-full h-[46%]">
        <path d={lejos} fill={e.suelo} opacity=".55" />
        <path d={cerca} fill={e.suelo} />
      </svg>
      {e.velo && <div className="absolute inset-0" style={{ backgroundColor: e.velo }} />}
    </div>
  )
}
