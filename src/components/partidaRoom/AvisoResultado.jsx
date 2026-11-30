// Aviso breve al jugador con el resultado de su ataque.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useEffect } from 'react'

/* Aviso breve al jugador con el resultado de su ataque (etapa 7). Se va solo. */
export default function AvisoResultado({ r, onFin }) {
  useEffect(() => { const t = setTimeout(onFin, 3500); return () => clearTimeout(t) }, [onFin])
  return (
    <div role="status" onClick={onFin}
      className={`modo-oscuro cristal fixed left-1/2 -translate-x-1/2 top-16 z-[88] rounded-full px-4 py-2 animate-event-pop
                  text-[14px] font-semibold whitespace-nowrap max-w-[calc(100vw-2rem)] truncate cursor-pointer
                  ${r.acierto ? '!border-ok/60 text-ok' : '!border-peligro/60 text-peligro'}`}>
      {r.texto}
    </div>
  )
}
