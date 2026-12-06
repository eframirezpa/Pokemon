import { useState } from 'react'
import i18next from 'i18next'
import { ArrowRightLeft, ChevronDown, Eye, EyeOff, Leaf, Minus, Plus, Search, X, Zap, Swords } from 'lucide-react'
import { POKEBALL_SPRITE, hpPct, hpColor } from '../../lib/partidaShared'
import { xpAlDerrotar, xpAlAtrapar } from '../../lib/xpAtrapar'
import { TypeBadge } from './TypeBadge'
import NumerosFlotantes from '../NumerosFlotantes'
import { EstadoTrigger, EstadosChips } from '../EstadosControl'
import { incapacitado } from '../../lib/estados'
import EfectosChips from './EfectosChips'
import { claveCampo } from '../../lib/efectos'

/* Card de un Pokémon del master — colapsable (toggle) */
function MasterPokemonCard({ pokemon, onHp, onRemove, onCast, onToggleHidden, onToggleSalvaje = null, onInspect, onToggleBall, onTransfer, onMoveInfo, onEstados, efectos = [], ronda = null, onQuitarEfecto = null, abrirPorTurno = false }) {
  // Plegada de entrada: con varios Pokémon en el campo, los movimientos de
  // todos abiertos obligaban a desplazarse mucho. La vida y sus botones se
  // quedan a la vista; los movimientos salen al abrirla.
  const [collapsed, setCollapsed] = useState(true)
  // En el turno del DM se abre sola (si puede actuar) y al acabar el turno se
  // vuelve a plegar; si el DM la tocó mientras tanto, se queda como la dejó.
  const [turnoPrevio, setTurnoPrevio] = useState(false)
  const [autoAbierta, setAutoAbierta] = useState(false)
  if (abrirPorTurno !== turnoPrevio) {
    setTurnoPrevio(abrirPorTurno)
    if (abrirPorTurno && collapsed) { setAutoAbierta(true); setCollapsed(false) }
    if (!abrirPorTurno && autoAbierta) { setAutoAbierta(false); setCollapsed(true) }
  }
  const alternar = () => { setAutoAbierta(false); setCollapsed(c => !c) }
  // Dormido, Congelado o Paralizado con 1: no puede lanzar movimientos
  const bloqueo = incapacitado(pokemon.estados, pokemon.estadosMeta)
  return (
    <div className="relative bg-superficie border border-separador rounded-xl p-3 shadow-lg self-start">
      <NumerosFlotantes valor={pokemon.hp_current} />
      {/* Encabezado (toggle repliega/expande) */}
      <div
        onClick={alternar}
        className="flex items-start justify-between gap-2 cursor-pointer select-none"
      >
        <div className="min-w-0 flex-1">
          {/* Si no cabe todo, los botones bajan a otra línea y el nombre se sigue viendo */}
          <div className="flex items-center gap-x-1.5 gap-y-1 flex-wrap">
            <span className="flex items-center gap-1.5 min-w-0 max-w-full">
              <ChevronDown size={14} className={`text-texto-2 shrink-0 transition-transform ${collapsed ? '-rotate-90' : ''}`} />
              <span className="text-white font-bold text-sm truncate">{pokemon.name}</span>
              <span className="text-[12px] text-texto-2 shrink-0">Lv.{pokemon.level}</span>
            </span>
            {/* Guardar/soltar de la pokébola: dentro se ve un rayo para liberarlo */}
            <button
              onClick={e => { e.stopPropagation(); onToggleBall(pokemon.uid) }}
              className={`shrink-0 transition-colors flex items-center justify-center ${pokemon.inBall ? 'text-tinte hover:text-tinte' : 'text-texto-2 hover:text-white'}`}
              title={pokemon.inBall ? i18next.t('sala:MasterPokemonFieldPanel.sacarDeLaPokebola') : i18next.t('sala:MasterPokemonFieldPanel.guardarEnLaPokebola')}
            >
              {pokemon.inBall
                ? <Zap size={32} />
                : <img src={POKEBALL_SPRITE} alt="" className="w-8 h-8 object-contain opacity-70 hover:opacity-100"
                    onError={e => { e.target.style.opacity = '0.3' }} />}
            </button>
            {/* Transferir el Pokémon a un entrenador */}
            <button
              onClick={e => { e.stopPropagation(); onTransfer(pokemon) }}
              className="shrink-0 text-texto-2 hover:text-white transition-colors"
              title={i18next.t('sala:MasterPokemonFieldPanel.transferirAUnEntrenador')}
            >
              <ArrowRightLeft size={18} />
            </button>
            {/* Estado alterado (quemado, envenenado…) */}
            {onEstados && (
              <span onClick={e => e.stopPropagation()} className="shrink-0">
                <EstadoTrigger size={22} title={i18next.t('sala:MasterPokemonFieldPanel.estadosDelPokemon')} onClick={() => onEstados(pokemon)} />
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-1 pl-5">
            <TypeBadge type={pokemon.type1} />
            <TypeBadge type={pokemon.type2} />
            <EstadosChips estados={pokemon.estados} size="chico" />
            {/* Lo que otorga al derrotarlo (atraparlo da 1/5). Solo en la tarjeta
                del master: es un dato que el jugador no debería ver antes de decidir. */}
            {xpAlDerrotar(pokemon.level, pokemon.sr) != null && (
              <span title={i18next.t('sala:MasterPokemonFieldPanel.alDerrotarlo200X', { level: pokemon.level, sr: pokemon.sr, v: xpAlAtrapar(pokemon.level, pokemon.sr).toLocaleString() })}
                className="shrink-0 text-[10px] font-black tabular-nums text-tinte
                           bg-tinte/10 border border-tinte/40 rounded px-1.5 py-0.5">
                {xpAlDerrotar(pokemon.level, pokemon.sr).toLocaleString()} EXP
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {pokemon.master_pokemon_id != null && (
            <button
              onClick={e => { e.stopPropagation(); onInspect(pokemon.master_pokemon_id) }}
              className="text-texto-2 hover:text-white transition-colors"
              title={i18next.t('sala:MasterPokemonFieldPanel.verInformacionDelPokemon')}
            >
              <Search size={16} />
            </button>
          )}
          {onToggleSalvaje && pokemon.master_pokemon_id != null && (
            <button
              onClick={e => { e.stopPropagation(); onToggleSalvaje(pokemon.uid) }}
              className={`transition-colors ${pokemon.salvaje === false ? 'text-texto-2 hover:text-white' : 'text-emerald-400 hover:text-emerald-300'}`}
              title={pokemon.salvaje === false ? i18next.t('sala:MasterPokemonFieldPanel.deUnEntrenador') : i18next.t('sala:MasterPokemonFieldPanel.salvaje')}
            >
              <Leaf size={16} />
            </button>
          )}
          <button
            onClick={e => { e.stopPropagation(); onToggleHidden(pokemon.uid) }}
            className={`transition-colors ${pokemon.hidden ? 'text-tinte hover:text-tinte' : 'text-texto-2 hover:text-white'}`}
            title={pokemon.hidden ? i18next.t('sala:MasterPokemonFieldPanel.revelarALosJugadores') : i18next.t('sala:MasterPokemonFieldPanel.ocultarALosJugadores')}
          >
            {pokemon.hidden ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
          <button onClick={e => { e.stopPropagation(); onRemove(pokemon.uid) }} className="text-texto-2 hover:text-tinte transition-colors" title={i18next.t('sala:MasterPokemonFieldPanel.quitar')}>
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Controles de vida */}
      <div className="flex items-center gap-2 mt-3">
        <button onClick={() => onHp(pokemon.uid, -1)}
          className="w-8 h-8 shrink-0 rounded-lg bg-elevada hover:bg-acento-hover flex items-center justify-center text-white transition-colors">
          <Minus size={15} />
        </button>
        <div className="flex-1">
          {/* Barra de solo lectura: la vida solo se mueve de a un punto con los botones */}
          <div className="w-full h-2.5 rounded-full bg-elevada overflow-hidden">
            <div className="h-full rounded-full transition-all"
              style={{ width: `${hpPct(pokemon)}%`, backgroundColor: hpColor(hpPct(pokemon)) }} />
          </div>
          <p className="text-center text-[12px] font-bold text-white mt-1">
            HP {pokemon.hp_current}/{pokemon.hp_max}
          </p>
        </div>
        <button onClick={() => onHp(pokemon.uid, 1)}
          className="w-8 h-8 shrink-0 rounded-lg bg-elevada hover:bg-ok flex items-center justify-center text-white transition-colors">
          <Plus size={15} />
        </button>
      </div>

      <EfectosChips efectos={efectos} ronda={ronda} onQuitar={onQuitarEfecto} className="mt-2 !justify-start" />

      {!collapsed && (
        <>
          {/* Movimientos según el nivel */}
          {pokemon.moves?.length > 0 && (
            <div className="mt-3 border-t border-separador pt-2">
              <p className="text-[10px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:MasterPokemonFieldPanel.movimientos')}</p>
              {bloqueo && <p className="mb-1.5 text-[12px] font-semibold text-aviso">⛔ {bloqueo}</p>}
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {pokemon.moves.map((m, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <button onClick={e => { e.stopPropagation(); onMoveInfo?.(m) }} title={i18next.t('sala:MasterPokemonFieldPanel.verDetalleDelMovimiento')}
                        className="text-white text-xs font-medium truncate underline decoration-dotted decoration-gray-400 underline-offset-2 hover:text-tinte transition-colors">
                        {m.name}
                      </button>
                      <TypeBadge type={m.type} />
                    </div>
                    <button
                      onClick={() => onCast(pokemon, m.name, m.type)} disabled={!!bloqueo} title={bloqueo || undefined}
                      className="shrink-0 text-[12px] font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1 rounded-md transition-colors"
                    >
                      {i18next.t('sala:MasterPokemonFieldPanel.lanzar')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* Panel de Pokémon del master — botón + grid de Pokémon (máx. según `max`).
   Se llama "FieldPanel" (y no "MasterPokemonPanel") para no chocar con
   src/components/MasterPokemonPanel.jsx, el modal "Mis Pokémon" del dashboard. */
export function MasterPokemonFieldPanel({ pokemons, max = 4, onAdd, onHp, onRemove, onCast, onToggleHidden, onToggleSalvaje = null, onInspect, onToggleBall, onTransfer, onMoveInfo, onEstados = null, efectosPorClave = {}, ronda = null, onQuitarEfecto = null, capturaAuto = false, onCapturaAuto = null, danoAuto = true, onDanoAuto = null, turnoDelDm = false }) {
  const full = pokemons.length >= max
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className="shrink-0 flex flex-col px-4 pt-3">
      <div className="flex items-stretch gap-2">
        <button
          onClick={onAdd}
          disabled={full}
          className="shrink-0 flex-1 flex items-center justify-center gap-1.5 py-2 bg-superficie hover:bg-relleno-2
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-relleno
                     border border-separador text-texto text-xs font-semibold rounded-xl transition-colors"
        >
          <Plus size={15} /> {' '}{i18next.t('sala:MasterPokemonFieldPanel.pokemon')}{' '} <span className="text-texto-2">({pokemons.length}/{max})</span>
        </button>
        {/* Repliega la rejilla de invocados sin perderlos de la partida */}
        <button
          onClick={() => setCollapsed(c => !c)}
          disabled={pokemons.length === 0}
          title={collapsed ? i18next.t('sala:MasterPokemonFieldPanel.expandirPokemonInvocados') : i18next.t('sala:MasterPokemonFieldPanel.comprimirPokemonInvocados')}
          className="shrink-0 w-10 flex items-center justify-center bg-superficie hover:bg-relleno-2
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-relleno
                     border border-separador text-texto rounded-xl transition-colors"
        >
          <ChevronDown size={16} className={`transition-transform duration-300 ${collapsed ? '-rotate-90' : ''}`} />
        </button>
      </div>

      {/* Los dos automatismos del DM, en una fila (antes ocupaban una fila
          entera cada uno):
          - Atrapado automático: la pokébola de un entrenador pide la tirada y
            el servidor decide. Apagado, decides tú como siempre.
          - Daño automático: tus ataques restan la vida del objetivo. Apagado
            (situación especial), se anuncian igual pero no restan vida. */}
      {(onCapturaAuto || onDanoAuto) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {onCapturaAuto && (
            <label className="flex-1 min-w-[11rem] flex items-center gap-2 px-3 py-1.5 bg-superficie border border-separador rounded-xl cursor-pointer select-none"
              title={i18next.t('sala:MasterPokemonFieldPanel.conEstoActivoLa')}>
              <input type="checkbox" checked={capturaAuto} onChange={e => onCapturaAuto(e.target.checked)}
                className="w-4 h-4 accent-red-600 shrink-0" />
              <img src={POKEBALL_SPRITE} alt="" className="w-5 h-5 object-contain shrink-0" />
              <span className="text-xs font-semibold text-texto">{i18next.t('sala:MasterPokemonFieldPanel.atrapadoAutomatico')}</span>
              <span className={`ml-auto text-[12px] font-bold ${capturaAuto ? 'text-ok' : 'text-texto-2'}`}>
                {capturaAuto ? i18next.t('sala:MasterPokemonFieldPanel.activo') : i18next.t('sala:MasterPokemonFieldPanel.decideElDm')}
              </span>
            </label>
          )}
          {onDanoAuto && (
            <label className="flex-1 min-w-[11rem] flex items-center gap-2 px-3 py-1.5 bg-superficie border border-separador rounded-xl cursor-pointer select-none"
              title={i18next.t('sala:MasterPokemonFieldPanel.activoTusAtaquesRestan')}>
              <input type="checkbox" checked={danoAuto} onChange={e => onDanoAuto(e.target.checked)}
                className="w-4 h-4 accent-[#7F00B2] shrink-0" />
              <Swords size={16} className="text-tinte shrink-0" />
              <span className="text-xs font-semibold text-texto">{i18next.t('sala:MasterPokemonFieldPanel.danoAutomatico')}</span>
              <span className={`ml-auto text-[12px] font-bold ${danoAuto ? 'text-ok' : 'text-texto-2'}`}>
                {danoAuto ? i18next.t('sala:MasterPokemonFieldPanel.restaVida') : i18next.t('sala:MasterPokemonFieldPanel.noRestaVida')}
              </span>
            </label>
          )}
        </div>
      )}

      {/* Sin alto fijo: la rejilla crece con las tarjetas y solo hace scroll al
          pasar de 75vh. Sigue siendo redimensionable con el borde inferior. */}
      {!collapsed && pokemons.length > 0 && (
        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2 overflow-auto resize-y content-start max-h-[75vh]">
          {pokemons.map(p => (
            <MasterPokemonCard
              key={p.uid}
              pokemon={p}
              onEstados={onEstados}
              onHp={onHp}
              onRemove={onRemove}
              onCast={onCast}
              onToggleHidden={onToggleHidden}
              onToggleSalvaje={onToggleSalvaje}
              onInspect={onInspect}
              onToggleBall={onToggleBall}
              onTransfer={onTransfer}
              onMoveInfo={onMoveInfo}
              efectos={efectosPorClave[claveCampo(p.uid)] || []} ronda={ronda} onQuitarEfecto={onQuitarEfecto}
              abrirPorTurno={turnoDelDm && !p.inBall && Number(p.hp_current) > 0}
            />
          ))}
        </div>
      )}
    </div>
  )
}
