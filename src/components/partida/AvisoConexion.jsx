import i18next from 'i18next'
import { WifiOff } from 'lucide-react'

/* Sin conexión con la mesa. Para el DM va en la fila (enFlujo): arriba tiene
   el campo para escribir a los jugadores y flotando lo tapaba. */
export default function AvisoConexion({ enFlujo = false }) {
  return (
    <div role="status" aria-live="polite"
      className={`${enFlujo ? 'self-end sm:self-center mr-3 sm:mr-0 shrink-0 mb-1.5 max-w-[calc(100vw-5rem)]' : 'w-max max-w-[calc(100vw-8.5rem)] fixed top-2 left-1/2 -translate-x-1/2 z-[150] animate-conexion'}
                  flex items-center gap-2 min-h-9 px-4 py-1 leading-tight rounded-full bg-[#3A1D1D] border border-peligro/60 text-[13px] font-semibold text-white shadow-lg`}>
      <WifiOff size={15} className="text-peligro shrink-0" /> {i18next.t('sala:PartidaRoom.sinConexionConLa')}
    </div>
  )
}
