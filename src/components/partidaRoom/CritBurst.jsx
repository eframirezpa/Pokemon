// Estallido del golpe crítico sobre el campo.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Explosión puntiaguda que acompaña al número del crítico
export default function CritBurst() {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    const r = i % 2 ? 9 : (i % 4 ? 20 : 24)
    return `${24 + r * Math.cos(a)},${24 + r * Math.sin(a)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" aria-hidden="true">
      <defs>
        <radialGradient id="crit-burst" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="45%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#dc2626" />
        </radialGradient>
      </defs>
      <polygon points={pts} fill="url(#crit-burst)" stroke="#3b1d0a" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
