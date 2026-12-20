import i18next from 'i18next'
import { Crown, Dices } from 'lucide-react'

/* El orden de la iniciativa en la columna derecha del DM (solo en pantalla
   ancha: en el celular ya está en la barra de arriba). Tocarlo abre la ventana
   de iniciativa, que es donde se mueve el turno. */
export default function TurnoPanelDm({ iniciativa, onAbrir }) {
  const t = (k, o) => i18next.t(`sala:TurnoPanelDm.${k}`, o)
  const activa = iniciativa?.estado === 'activa'
  const participantes = iniciativa?.participantes || []
  const turno = Number(iniciativa?.turno) || 0
  return (
    <div className="hidden lg:block shrink-0 px-4 pt-3">
      <button type="button" onClick={onAbrir}
        className="w-full text-left bg-superficie hover:bg-relleno-2 border border-separador rounded-xl px-3 py-2.5 transition-colors">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-black uppercase tracking-widest text-texto-2">{t('turno')}</span>
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-tinte">
            <Dices size={14} /> {activa ? t('ronda', { n: iniciativa.ronda ?? 1 }) : participantes.length ? t('pidiendo') : t('pedir')}
          </span>
        </span>
        {participantes.length > 0 && (
          <span className="mt-2 block space-y-0.5">
            {participantes.map((p, i) => {
              const ahora = activa && i === turno
              return (
                <span key={p.clave} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-[13px] ${ahora ? 'bg-acento text-white font-bold' : 'text-texto'}`}>
                  <span className={`w-4 text-center text-[12px] tabular-nums ${ahora ? '' : 'text-texto-2'}`}>{activa ? i + 1 : '·'}</span>
                  {p.es_master && <Crown size={12} className="shrink-0 text-[#FFD60A]" />}
                  <span className="flex-1 min-w-0 truncate">{p.nombre}</span>
                  <span className="tabular-nums">{p.listo ? p.total : '…'}</span>
                </span>
              )
            })}
          </span>
        )}
      </button>
    </div>
  )
}
