// Antes de un ataque que pega a varios (lib/alcance.js › objetivosDeMovimiento): avisa de que
// habrá que tirar el ataque y el daño una vez por cada criatura afectada. Lo ven el jugador y el DM.
import i18next from 'i18next'
import { Users } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'

/** `n`: a cuántos afecta (null si aún no se sabe: se eligen de la lista) */
export default function AvisoVarios({ n = null, onSeguir, onCancelar, z = 'z-[126]' }) {
  return (
    <Hoja z={z} ancho="sm:max-w-sm" onClose={onCancelar}
      titulo={<span className="flex items-center gap-2"><Users size={18} className="text-tinte" /> {i18next.t('sala:AvisoVarios.titulo')}</span>}>
      <p className="text-[14px] leading-snug">
        {n ? i18next.t('sala:AvisoVarios.textoN', { count: n }) : i18next.t('sala:AvisoVarios.texto')}
      </p>
      <p className="mt-2 text-[13px] text-texto-2">{i18next.t('sala:AvisoVarios.nota')}</p>
      <div className="mt-4 grid gap-2">
        <Boton onClick={onSeguir}>{i18next.t('sala:AvisoVarios.seguir')}</Boton>
        <Boton variante="tintado" onClick={onCancelar}>{i18next.t('sala:AvisoVarios.cancelar')}</Boton>
      </div>
    </Hoja>
  )
}
