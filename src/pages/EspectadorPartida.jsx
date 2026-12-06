import PartidaRoom from '../components/PartidaRoom'
import i18next from 'i18next'

export default function EspectadorPartida() {
  return (
    <PartidaRoom>
      <div className="flex items-center justify-center h-full">
        <p className="text-texto-2 text-sm">{i18next.t('sala:EspectadorPartida.panelDelEspectadorProximamente')}</p>
      </div>
    </PartidaRoom>
  )
}
