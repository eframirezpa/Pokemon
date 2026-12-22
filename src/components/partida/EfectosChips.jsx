import { useState } from 'react'
import i18next from 'i18next'
import { Hourglass, X } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import { textoRestante, rondasRestantes } from '../../lib/efectos'
import { txt } from '../../lib/txt'

/**
 * Efectos con duración sobre alguien (recordatorios): "⏳ Growl · 9". Al
 * tocar uno sale su descripción y, si se puede, el botón de quitarlo.
 *
 *   efectos  — los de ESE objetivo
 *   ronda    — la ronda en curso (null fuera de combate: no hay cuenta atrás)
 *   onQuitar — (idEfecto) => …; sin él no se ofrece quitar
 *   compacto — solo el reloj y el número (figuras pequeñas del escenario)
 */
export default function EfectosChips({ efectos = [], ronda = null, onQuitar = null, compacto = false, className = '' }) {
  const [abierto, setAbierto] = useState(null)
  if (!efectos.length) return null
  const sel = abierto != null ? efectos.find(e => e.id_efecto === abierto) : null
  return (
    <>
      {/* Por encima de los iconos de combate que tenga al lado: es lo que hay que poder leer y tocar */}
      <div className={`relative z-30 flex flex-wrap justify-center gap-1 ${className}`}>
        {efectos.map(e => {
          const r = rondasRestantes(e, ronda)
          return (
            <button key={e.id_efecto} type="button" onClick={ev => { ev.stopPropagation(); setAbierto(e.id_efecto) }}
              title={`${e.efecto_nombre}${textoRestante(e, ronda) ? ` · ${textoRestante(e, ronda)}` : ''}`}
              className="pointer-events-auto inline-flex items-center gap-1 h-[18px] px-1.5 rounded-full bg-[#3a2a55] border border-[#B45CE6]/60
                         text-[12px] font-bold text-[#E9D5FF] leading-none hover:bg-[#4a3470] transition-colors">
              <Hourglass size={10} strokeWidth={2.6} aria-hidden />
              {!compacto && <span className="max-w-[5.5rem] truncate">{e.efecto_nombre}</span>}
              {r != null && <span className="tabular-nums">{r}</span>}
            </button>
          )
        })}
      </div>
      {sel && (
        <Hoja titulo={sel.efecto_nombre} onClose={() => setAbierto(null)} ancho="sm:max-w-sm" z="z-[130]"
          pie={
            <div className="flex gap-2 justify-end">
              {onQuitar && (
                <Boton variante="tintado" onClick={() => { onQuitar(sel.id_efecto); setAbierto(null) }}>
                  <X size={15} /> {' '}{i18next.t('sala:EfectosChips.quitar')}
                </Boton>
              )}
              <Boton onClick={() => setAbierto(null)}>{i18next.t('sala:EfectosChips.cerrar')}</Boton>
            </div>
          }>
          <p className="text-[13px] text-texto-2">
            {sel.objetivo_nombre ? <>{i18next.t('sala:EfectosChips.sobre')}{' '} <b className="text-texto">{sel.objetivo_nombre}</b></> : i18next.t('sala:EfectosChips.efectoActivo')}
            {sel.origen_nombre ? <> {' '}{i18next.t('sala:EfectosChips.loUso')}{' '} <b className="text-texto">{sel.origen_nombre}</b></> : null}
            {textoRestante(sel, ronda) ? <> · <b className="text-tinte">{textoRestante(sel, ronda)}</b></> : null}
          </p>
          {sel.efecto_descripcion
            // El de un movimiento, en el idioma de quien lo lee (la API trae su traducción en `movimiento.tr`)
            ? <p className="mt-3 text-[14px] leading-relaxed whitespace-pre-line">{txt(sel.movimiento, 'move_description') ?? sel.efecto_descripcion}</p>
            : <p className="mt-3 text-[14px] text-texto-2">{i18next.t('sala:EfectosChips.sinDescripcion')}</p>}
          <p className="mt-3 text-[12px] text-texto-2">
            {i18next.t('sala:EfectosChips.esUnRecordatorioLa')}
          </p>
        </Hoja>
      )}
    </>
  )
}
