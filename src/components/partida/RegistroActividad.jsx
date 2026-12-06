import { useMemo, useState } from 'react'
import i18next from 'i18next'
import { Swords, Dices, Sparkles, CircleDot, Package, MessageSquare, TrendingUp, Eye, ScrollText } from 'lucide-react'

// Cada tipo de línea: su icono, su color y a qué filtro pertenece
const TIPOS = {
  ataque:      { Icono: Swords,        color: '#FF6961', grupo: 'combate' },
  tirada:      { Icono: Dices,         color: '#64D2FF', grupo: 'dados' },
  experiencia: { Icono: Sparkles,      color: '#FFD60A', grupo: 'progreso' },
  nivel:       { Icono: TrendingUp,    color: '#FFD60A', grupo: 'progreso' },
  evolucion:   { Icono: Sparkles,      color: '#BF5AF2', grupo: 'progreso' },
  captura:     { Icono: CircleDot,     color: '#FF9F0A', grupo: 'progreso' },
  item:        { Icono: Package,       color: '#30D158', grupo: 'objetos' },
  aparicion:   { Icono: Eye,           color: '#D9A1FF', grupo: 'combate' },
  mensaje:     { Icono: MessageSquare, color: '#E2D8E4', grupo: 'otros' },
}
const SIN_TIPO = { Icono: ScrollText, color: '#9CA3AF', grupo: 'otros' }

// La etiqueta se traduce al pintar (así sigue el idioma si se cambia en la sala)
const FILTROS = [
  ['todo', 'filtroTodo'],
  ['combate', 'filtroCombate'],
  ['dados', 'filtroDados'],
  ['progreso', 'filtroProgreso'],
  ['objetos', 'filtroObjetos'],
]

const hora = (t) => new Date(t).toLocaleTimeString(i18next.language || 'es', { hour: '2-digit', minute: '2-digit' })

/**
 * El registro de la sala: cada línea con el icono y el color de su tipo, y
 * filtros arriba. Las líneas que anuncian una ronda nueva salen como
 * separador, para ubicar qué pasó en cada una.
 *
 *   log — [{ text, role, tipo, time }]
 */
export default function RegistroActividad({ log = [], finRef = null }) {
  const [filtro, setFiltro] = useState('todo')
  const visibles = useMemo(() => (filtro === 'todo' ? log
    : log.filter(e => e.tipo === 'ronda' || (TIPOS[e.tipo] || SIN_TIPO).grupo === filtro)), [log, filtro])

  return (
    <>
      <div className="flex gap-1 px-3 py-1.5 overflow-x-auto shrink-0 border-b border-separador" role="tablist" aria-label={i18next.t('sala:RegistroActividad.filtrarElRegistro')}>
        {FILTROS.map(([clave, etiqueta]) => (
          <button key={clave} type="button" role="tab" aria-selected={filtro === clave} onClick={() => setFiltro(clave)}
            className={`shrink-0 h-6 px-2.5 rounded-full text-[11.5px] font-semibold transition-colors ${
              filtro === clave ? 'bg-acento text-white' : 'bg-relleno text-texto-2 hover:bg-relleno-2'}`}>
            {i18next.t(`sala:RegistroActividad.${etiqueta}`)}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
        {visibles.length === 0
          ? <p className="text-[13px] text-texto-2 italic px-1">{log.length ? i18next.t('sala:RegistroActividad.nadaDeEsteTipo') : i18next.t('sala:RegistroActividad.sinActividadAun')}</p>
          : visibles.map((e, i) => {
            // Ronda nueva: separador, para ubicar qué pasó en cada una
            if (e.tipo === 'ronda') {
              return (
                <div key={i} className="flex items-center gap-2 pt-1.5" role="separator">
                  <span className="h-px flex-1 bg-separador" />
                  <span className="text-[11px] font-bold uppercase tracking-[.08em] text-tinte">{e.text}</span>
                  <span className="h-px flex-1 bg-separador" />
                </div>
              )
            }
            const t = TIPOS[e.tipo] || SIN_TIPO
            return (
              <div key={i} className="flex items-start gap-2 text-[13px] leading-snug">
                <span className="mt-[1px] grid place-items-center w-5 h-5 rounded-full shrink-0" style={{ backgroundColor: `${t.color}26`, color: t.color }}>
                  <t.Icono size={12} strokeWidth={2.4} aria-hidden />
                </span>
                <p className="flex-1 min-w-0 text-[#E5E7EB] break-words">
                  {e.text}
                  <span className="text-texto-2 text-[12px] ml-1.5 tabular-nums whitespace-nowrap">{hora(e.time)}</span>
                </p>
              </div>
            )
          })}
        <div ref={finRef} />
      </div>
    </>
  )
}
