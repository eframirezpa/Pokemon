import { useState } from 'react'
import i18next from 'i18next'
import { ChevronDown, Plus, ScrollText, Swords } from 'lucide-react'
import NumerosFlotantes from '../NumerosFlotantes'
import { EstadoTrigger, EstadosChips } from '../EstadosControl'
import { incapacitado } from '../../lib/estados'
import { BotonOjo, BotonQuitar, EtiquetaOculto, VidaDm } from './ControlesDm'
import { claseTarjetaDm } from '../../lib/tarjetaDm'

/* Tarjeta de un NPC en el panel del master: vida, ojo para revelarlo, ficha y ataque */
function MasterNpcCard({ npc, onHp, onRemove, onToggleHidden, onAttack, onEstados, onFicha }) {
  return (
    <div className={claseTarjetaDm(npc.hidden)} data-campo={npc.uid}>
      <NumerosFlotantes valor={npc.hp_current} />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img src={`/avatars/${npc.avatar}`} alt=""
            className="w-9 h-9 rounded-lg object-cover bg-elevada shrink-0"
            onError={e => { e.currentTarget.style.opacity = '0.3' }} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 min-w-0">
              <span className={`font-bold text-[15px] truncate ${npc.hidden ? 'text-texto-2' : 'text-white'}`}>{npc.name}</span>
              {npc.hidden && <EtiquetaOculto />}
            </p>
            <p className="text-[12px] text-texto-2 flex items-center gap-1 mt-0.5">
              Lv.{npc.level}
              <EstadosChips estados={npc.estados} size="chico" />
            </p>
          </div>
        </div>
        <BotonQuitar nombre={npc.name} onClick={() => onRemove(npc.uid)} />
      </div>

      <VidaDm nombre={npc.name} e={npc} onHp={d => onHp(npc.uid, d)} />

      {/* Dormido, Congelado o Paralizado con 1: no puede atacar */}
      {incapacitado(npc.estados, npc.estadosMeta) && (
        <p className="mt-2 text-[12px] font-semibold text-aviso">⛔ {incapacitado(npc.estados, npc.estadosMeta)}</p>
      )}
      <div className="mt-2 flex items-center gap-1.5">
        <BotonOjo hidden={npc.hidden} onClick={() => onToggleHidden(npc.uid)} />
        {onEstados && (
          <span className="shrink-0 w-9 h-9 grid place-items-center">
            <EstadoTrigger size={26} title={i18next.t('sala:MasterNpcFieldPanel.estadosDelNpc')} onClick={() => onEstados(npc)} />
          </span>
        )}
        {/* La ficha completa (stats, salvaciones, acciones, rasgos): solo la ve el DM */}
        {onFicha && (
          <button onClick={() => onFicha(npc)} title={i18next.t('sala:MasterNpcFieldPanel.verSuFicha')}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 bg-elevada hover:bg-relleno-2
                       text-texto hover:text-white text-xs font-bold rounded-lg transition-colors">
            <ScrollText size={14} /> {' '}{i18next.t('sala:MasterNpcFieldPanel.ficha')}
          </button>
        )}
        <button onClick={() => onAttack(npc)} disabled={!!incapacitado(npc.estados, npc.estadosMeta)}
          className="flex-1 flex items-center justify-center gap-1.5 h-9 bg-elevada hover:bg-acento-hover
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-elevada
                     text-texto hover:text-white text-xs font-bold rounded-lg transition-colors">
          <Swords size={14} /> {' '}{i18next.t('sala:MasterNpcFieldPanel.atacar')}
        </button>
      </div>
    </div>
  )
}

/* Sección de NPC invocados, debajo de la de Pokémon */
export function MasterNpcFieldPanel({ npcs, max, onAdd, onHp, onRemove, onToggleHidden, onAttack, unaColumna = false, onEstados = null, onFicha = null }) {
  const full = npcs.length >= max
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className="shrink-0 flex flex-col px-4 pt-2">
      <div className="flex items-stretch gap-2">
        <button onClick={onAdd} disabled={full}
          className="shrink-0 flex-1 flex items-center justify-center gap-1.5 py-2 bg-superficie hover:bg-relleno-2
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-relleno
                     border border-separador text-texto text-xs font-semibold rounded-xl transition-colors">
          <Plus size={15} /> NPC <span className="text-texto-2">({npcs.length}/{max})</span>
        </button>
        <button onClick={() => setCollapsed(c => !c)} disabled={npcs.length === 0}
          title={collapsed ? i18next.t('sala:MasterNpcFieldPanel.expandirNpcInvocados') : i18next.t('sala:MasterNpcFieldPanel.comprimirNpcInvocados')}
          className="shrink-0 w-10 flex items-center justify-center bg-superficie hover:bg-relleno-2
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-relleno
                     border border-separador text-texto rounded-xl transition-colors">
          <ChevronDown size={16} className={`transition-transform duration-300 ${collapsed ? '-rotate-90' : ''}`} />
        </button>
      </div>
      {!collapsed && npcs.length > 0 && (
        <div className={`mt-2 grid grid-cols-1 ${unaColumna ? '' : 'md:grid-cols-2 2xl:grid-cols-3'} gap-2 overflow-auto resize-y content-start max-h-[75vh]`}>
          {npcs.map(n => (
            <MasterNpcCard key={n.uid} npc={n} onHp={onHp} onRemove={onRemove}
              onToggleHidden={onToggleHidden} onAttack={onAttack} onEstados={onEstados} onFicha={onFicha} />
          ))}
        </div>
      )}
    </div>
  )
}
