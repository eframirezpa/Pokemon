import { useState } from 'react'
import i18next from 'i18next'
import { useAutoConfirmar } from '../../hooks/useAutoConfirmar'
import { ShieldAlert } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import BotonDado, { AvisoDesventaja, AvisoVentaja } from '../dados/BotonDado'

const signo = (n) => (n >= 0 ? `+${n}` : `${n}`)

/**
 * Tirada de salvación que pide el DM (plan-xp-y-mesa, etapa 5C). La ve el
 * jugador dueño del objetivo: tira el d20 (dado de la app o escrito a mano) y
 * el resultado vuelve al DM, que aplica el efecto. El bono ya viene calculado
 * desde la ficha (modificador + proficiencia si es competente).
 *
 *   pedida: { id, objetivo, atacante, move, atributo, dc, bono, desventaja }
 *   de_entrenador: la tira el entrenador, no su Pokémon (puede usar su inspiración)
 *   desventaja: motivo (estado del objetivo) → el d20 se tira dos veces, el menor
 *   ventaja: motivo (Nurse nv 15, Tip-top) → dos veces, el mayor. Con las dos se anulan
 */
export default function TiradaSalvacion({ pedida, onResponder }) {
  const [d20, setD20] = useState('')
  const n = Number(d20)
  const valido = Number.isInteger(n) && n >= 1 && n <= 20
  const total = valido ? n + (Number(pedida.bono) || 0) : null
  const supera = total != null ? total >= Number(pedida.dc) : null
  const enviar = () => { if (valido) onResponder({ id: pedida.id, d20: n, bono: Number(pedida.bono) || 0, total }) }
  // Con el dado de la app se envía sola
  const auto = useAutoConfirmar(valido, enviar, 1100)

  // Ventaja y desventaja a la vez se anulan: se tira un solo d20
  const modoTirada = pedida.ventaja && pedida.desventaja ? null
    : pedida.desventaja ? 'desventaja' : pedida.ventaja ? 'ventaja' : null

  return (
    <Hoja z="z-[86]" ancho="sm:max-w-sm"
      titulo={<span className="flex items-center gap-2"><ShieldAlert size={18} className="text-aviso" /> {' '}{i18next.t('sala:TiradaSalvacion.tiradaDeSalvacion')}</span>}
      pie={
        <div className="flex items-center justify-between gap-2">
          <p className={`text-[13px] font-semibold ${supera == null ? 'text-texto-2' : supera ? 'text-ok' : 'text-peligro'}`}>
            {supera == null ? i18next.t('sala:TiradaSalvacion.necesitasOMas', { dc: pedida.dc }) : supera ? i18next.t('sala:TiradaSalvacion.laSuperas', { total }) : `${total}: no la superas`}
          </p>
          <Boton disabled={!valido} onClick={enviar}>
            {i18next.t('sala:TiradaSalvacion.enviarAlDm')}
          </Boton>
        </div>
      }>
      <p className="text-[15px]">
        <b>{pedida.atacante}</b> {' '}{i18next.t('sala:TiradaSalvacion.uso')}{' '} <b>{pedida.move}</b> {' '}{i18next.t('sala:TiradaSalvacion.contra')}{' '} <b>{pedida.objetivo}</b>.
      </p>
      <p className="text-[15px] mt-1">
        {i18next.t('sala:TiradaSalvacion.tiraSalvacionDe')}{' '} <b>{pedida.atributo}</b> {' '}{i18next.t('sala:TiradaSalvacion.contra')}{' '} <b>DC {pedida.dc}</b>.
      </p>
      {modoTirada === 'desventaja' && <AvisoDesventaja motivo={pedida.desventaja} className="mt-3" />}
      {modoTirada === 'ventaja' && <AvisoVentaja motivo={pedida.ventaja} className="mt-3" />}
      <div className="mt-4 flex items-center justify-center gap-2">
        <input type="number" min={1} max={20} inputMode="numeric" value={d20} placeholder="1d20"
          onChange={e => { auto.desarmar(); setD20(e.target.value) }} aria-label={i18next.t('sala:TiradaSalvacion.resultadoDelD20')}
          className="w-20 h-12 rounded-xl bg-relleno text-center text-[22px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        <BotonDado inspirable={!!pedida.de_entrenador} notacion="1d20" etiqueta={i18next.t('sala:TiradaSalvacion.salvacionDe', { atributo: pedida.atributo })} usar="dado" onResultado={v => { setD20(String(v)); auto.armar() }} className="!w-12 !h-12 !rounded-xl"
          modo={modoTirada} motivo={modoTirada === 'ventaja' ? pedida.ventaja : pedida.desventaja} />
        <span className="text-[22px] font-bold tabular-nums text-texto-2">{signo(Number(pedida.bono) || 0)}</span>
      </div>
    </Hoja>
  )
}
