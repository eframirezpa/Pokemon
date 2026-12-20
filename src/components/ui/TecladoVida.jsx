import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import i18next from 'i18next'
import { Delete, Minus, Plus } from 'lucide-react'
import Hoja from './Hoja'

const MAX_CIFRAS = 3

/**
 * Cambiar la vida de una vez: se escribe cuánto y se elige quitar o curar.
 * Los botones − / + de siempre siguen para mover de a un punto.
 *
 * onAplicar(delta) recibe la diferencia ya recortada entre 0 y el máximo.
 * Con teclado físico: números, Retroceso, "-" quita y "+" cura.
 */
export default function TecladoVida({ nombre, valor, max, onAplicar, onClose }) {
  const [texto, setTexto] = useState('')
  const n = Number(texto) || 0
  const baja = Math.max(0, valor - n)
  const sube = Math.max(valor, Math.min(max, valor + n))
  const t = (k, o) => i18next.t(`sala:TecladoVida.${k}`, o)

  const cifra = (c) => setTexto(s => String(Number(s + c) || '').slice(0, MAX_CIFRAS))
  const borrar = () => setTexto(s => s.slice(0, -1))
  const aplicar = (final) => { if (final !== valor) onAplicar(final - valor); onClose() }

  const teclas = useRef(null)
  useEffect(() => {
    teclas.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) cifra(e.key)
      else if (e.key === 'Backspace') borrar()
      else if (e.key === '-' && n) aplicar(baja)
      else if (e.key === '+' && n) aplicar(sube)
      else return
      e.preventDefault()
    }
  })
  useEffect(() => {
    const oir = (e) => teclas.current?.(e)
    window.addEventListener('keydown', oir)
    return () => window.removeEventListener('keydown', oir)
  }, [])

  const tecla = 'h-12 rounded-xl bg-superficie hover:bg-relleno-2 active:bg-relleno-2 text-[20px] font-semibold tabular-nums grid place-items-center transition-colors'
  const accion = 'h-14 rounded-xl flex flex-col items-center justify-center leading-tight text-white transition-[filter] hover:brightness-110 disabled:opacity-35'
  // Portal: las tarjetas viven en contenedores con scroll y transform, que
  // recortarían una ventana fixed
  return createPortal(
    <div className="modo-oscuro">
      <Hoja titulo={nombre} onClose={onClose} ancho="sm:max-w-xs" z="z-[130]">
        <div className="flex items-end justify-between gap-3 mb-3">
          <p className="text-[13px] text-texto-2 tabular-nums">
            HP <b className="text-[17px] text-texto">{valor}</b>/{max}
          </p>
          <p aria-live="polite" className={`text-[40px] font-bold leading-none tabular-nums ${texto ? 'text-texto' : 'text-texto-2/50'}`}>{texto || '0'}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(c => (
            <button key={c} type="button" onClick={() => cifra(c)} className={tecla}>{c}</button>
          ))}
          <button type="button" onClick={() => aplicar(max)} disabled={valor >= max} aria-label={t('alMaximo')}
            className={`${tecla} !text-[14px] text-ok disabled:opacity-35`}>{t('alMaximo')}</button>
          <button type="button" onClick={() => cifra('0')} className={tecla}>0</button>
          <button type="button" onClick={borrar} disabled={!texto} aria-label={t('borrar')} className={`${tecla} disabled:opacity-35`}><Delete size={20} /></button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button type="button" onClick={() => aplicar(baja)} disabled={!n || baja === valor} className={`${accion} bg-[#C9302C]`}>
            <span className="flex items-center gap-1 text-[15px] font-bold"><Minus size={16} strokeWidth={2.6} /> {t('quitar')}</span>
            <span className="text-[12px] tabular-nums opacity-90">{valor} → {baja}</span>
          </button>
          <button type="button" onClick={() => aplicar(sube)} disabled={!n || sube === valor} className={`${accion} bg-[#1F7A3A]`}>
            <span className="flex items-center gap-1 text-[15px] font-bold"><Plus size={16} strokeWidth={2.6} /> {t('curar')}</span>
            <span className="text-[12px] tabular-nums opacity-90">{valor} → {sube}</span>
          </button>
        </div>
      </Hoja>
    </div>, document.body)
}
