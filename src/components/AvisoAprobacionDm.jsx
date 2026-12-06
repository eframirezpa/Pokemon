import { ShieldCheck } from 'lucide-react'
import i18next from 'i18next'
import Hoja from './ui/Hoja'
import Boton from './ui/Boton'

/**
 * Antes de editar al entrenador o entrenar un feat a mano a un Pokémon: la
 * mesa tiene que saber que el DM lo aprobó. Aceptar abre la edición.
 */
export default function AvisoAprobacionDm({ onAceptar, onCancelar }) {
  return (
    <Hoja z="z-[95]" ancho="sm:max-w-sm" onClose={onCancelar}
      titulo={<span className="flex items-center gap-2"><ShieldCheck size={18} className="text-tinte" /> {' '}{i18next.t('sala:AvisoAprobacionDm.aprobacionDelDm')}</span>}
      pie={
        <div className="flex justify-end gap-2">
          <Boton variante="tintado" onClick={onCancelar}>{i18next.t('sala:AvisoAprobacionDm.cancelar')}</Boton>
          <Boton onClick={onAceptar}>{i18next.t('sala:AvisoAprobacionDm.aceptar')}</Boton>
        </div>
      }>
      <p className="text-[15px]">{i18next.t('sala:AvisoAprobacionDm.estaAccionDebeEstar')}</p>
      <p className="text-[13px] text-texto-2 mt-1">{i18next.t('sala:AvisoAprobacionDm.losFeatsQueAgregues')}</p>
    </Hoja>
  )
}
