import { Dices } from 'lucide-react'
import i18next from 'i18next'
import { useDados } from './dadosContext'

/**
 * Dado pequeño junto a un campo donde se escribe una tirada: tira lo que
 * corresponde y entrega el resultado (onResultado). Fuera de una partida no
 * hay tirador, así que no se pinta y el campo se sigue llenando a mano.
 * usar: 'total' entrega el total con modificador; 'dado' solo lo que salió en
 * el dado (para campos que suman el modificador aparte, como la iniciativa).
 *
 * Estados alterados (lib/estados.js):
 *   modo: 'desventaja' | 'ventaja' → con 1d20 se tiran dos y se usa el menor/mayor
 *   menorDeDos: se tira dos veces y se usa la tirada menor (daño con Quemado)
 *   mayorDeDos: se tira dos veces y se usa la mayor (daño con el clima a favor)
 * inspirable: es una tirada del entrenador; si tiene inspiración, se le ofrece repetirla
 * Con cualquiera de los dos el botón se ve distinto y el título dice por qué.
 */
export default function BotonDado({ notacion, etiqueta, onResultado, usar = 'total', className = '', modo = null, menorDeDos = false, mayorDeDos = false, motivo = null, inspirable = false }) {
  const dados = useDados()
  if (!dados || !notacion) return null
  const valor = (r) => (usar === 'dado' ? r.usados.reduce((a, v) => a + v, 0) : r.total)
  const tirar = async () => {
    if (menorDeDos || mayorDeDos) {
      const a = await dados.tirar(notacion, { etiqueta: etiqueta ? `${etiqueta} (1 de 2)` : '1 de 2' })
      const b = await dados.tirar(notacion, { etiqueta: etiqueta ? `${etiqueta} (2 de 2)` : '2 de 2' })
      return menorDeDos ? Math.min(valor(a), valor(b)) : Math.max(valor(a), valor(b))
    }
    return valor(await dados.tirar(notacion, { etiqueta, modo, inspirable }))
  }
  const especial = modo || menorDeDos || mayorDeDos
  const titulo = menorDeDos ? i18next.t('sala:BotonDado.tirarDosVecesY', { notacion, v: motivo ? ` (${motivo})` : '' })
    : mayorDeDos ? i18next.t('sala:BotonDado.tirarDosVecesY2', { notacion, v: motivo ? ` (${motivo})` : '' })
    : modo ? i18next.t('sala:BotonDado.tirarCon', { notacion, modo, v: motivo ? ` (${motivo})` : '' }) : `Tirar ${notacion}`
  return (
    <button type="button" disabled={dados.tirando} title={titulo} aria-label={titulo}
      onClick={() => tirar().then(onResultado).catch(() => {})}
      className={`shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg text-white shadow disabled:opacity-40 transition-colors
                  ${especial ? 'bg-purple-700 hover:bg-purple-800 ring-2 ring-amber-300/70' : 'bg-red-600 hover:bg-red-700'} ${className}`}>
      <Dices size={15} />
    </button>
  )
}

/** Aviso corto bajo una tirada con desventaja: "Desventaja · Envenenado". */
export function AvisoDesventaja({ motivo, texto = 'Desventaja', className = '' }) {
  if (!motivo) return null
  return (
    <p className={`text-center text-[12px] font-bold text-amber-300 ${className}`}>
      ⬇ {texto} · {motivo}
    </p>
  )
}

/** Lo mismo para la ventaja: "Tira dos veces y usa la mayor · Sol intenso…". */
export function AvisoVentaja({ motivo, texto = 'Ventaja', className = '' }) {
  if (!motivo) return null
  return (
    <p className={`text-center text-[12px] font-bold text-emerald-300 ${className}`}>
      ⬆ {texto} · {motivo}
    </p>
  )
}
