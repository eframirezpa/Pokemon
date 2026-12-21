import { useState } from 'react'
import i18next from 'i18next'
import { ArrowRightLeft, ChevronDown, Leaf, Plus, Search, Zap, Swords } from 'lucide-react'
import { POKEBALL_SPRITE } from '../../lib/partidaShared'
import { xpAlDerrotar, xpAlAtrapar } from '../../lib/xpAtrapar'
import { TypeBadge } from './TypeBadge'
import NumerosFlotantes from '../NumerosFlotantes'
import { EstadoTrigger, EstadosChips } from '../EstadosControl'
import { incapacitado } from '../../lib/estados'
import EfectosChips from './EfectosChips'
import { BotonOjo, BotonQuitar, EtiquetaOculto, VidaDm } from './ControlesDm'
import { ICONO_DM, claseTarjetaDm } from '../../lib/tarjetaDm'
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
  const textoBola = i18next.t(`sala:MasterPokemonFieldPanel.${pokemon.inBall ? 'sacarDeLaPokebola' : 'guardarEnLaPokebola'}`)
  const textoSalvaje = i18next.t(`sala:MasterPokemonFieldPanel.${pokemon.salvaje === false ? 'deUnEntrenador' : 'salvaje'}`)
  return (
    <div className={claseTarjetaDm(pokemon.hidden)} data-campo={pokemon.uid}>
      <NumerosFlotantes valor={pokemon.hp_current} />
      {/* Encabezado (toggle repliega/expande). La X va sola en su esquina,
          lejos del ojo: se quitaba a alguien queriendo ocultarlo. */}
      <div onClick={alternar} className="flex items-start justify-between gap-2 cursor-pointer select-none">
        <div className="min-w-0 flex-1 min-h-7 flex items-center gap-1.5">
          <ChevronDown size={16} className={`text-texto-2 shrink-0 transition-transform ${collapsed ? '-rotate-90' : ''}`} />
          <span className={`font-bold text-[15px] truncate ${pokemon.hidden ? 'text-texto-2' : 'text-white'}`}>{pokemon.name}</span>
          <span className="text-[12px] text-texto-2 shrink-0">Lv.{pokemon.level}</span>
          {pokemon.hidden && <EtiquetaOculto />}
        </div>
        <BotonQuitar nombre={pokemon.name} onClick={() => onRemove(pokemon.uid)} />
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <TypeBadge type={pokemon.type1} />
        <TypeBadge type={pokemon.type2} />
        <EstadosChips estados={pokemon.estados} size="chico" />
        {/* Lo que otorga al derrotarlo (atraparlo da 1/5). Solo en la tarjeta
            del master: es un dato que el jugador no debería ver antes de decidir. */}
        {xpAlDerrotar(pokemon.level, pokemon.sr) != null && (
          <span title={i18next.t('sala:MasterPokemonFieldPanel.alDerrotarlo200X', { level: pokemon.level, sr: pokemon.sr, v: xpAlAtrapar(pokemon.level, pokemon.sr).toLocaleString() })}
            className="shrink-0 text-[12px] leading-none font-black tabular-nums text-tinte
                       bg-tinte/10 border border-tinte/40 rounded px-1.5 py-0.5">
            {xpAlDerrotar(pokemon.level, pokemon.sr).toLocaleString()} EXP
          </span>
        )}
      </div>

      {/* Acciones: todas del mismo tamaño, cómodas con el dedo */}
      <div className="mt-1.5 -mx-1 flex items-center justify-between max-w-xs">
        <BotonOjo hidden={pokemon.hidden} onClick={() => onToggleHidden(pokemon.uid)} />
        {/* Guardar/soltar de la pokébola: dentro se ve un rayo para liberarlo */}
        <button onClick={() => onToggleBall(pokemon.uid)} title={textoBola} aria-label={textoBola} className={`${ICONO_DM} text-tinte`}>
          {pokemon.inBall
            ? <Zap size={22} />
            : <img src={POKEBALL_SPRITE} alt="" className="w-7 h-7 object-contain opacity-80 hover:opacity-100"
                onError={e => { e.target.style.opacity = '0.3' }} />}
        </button>
        {/* Estado alterado (quemado, envenenado…) */}
        {onEstados && (
          <span className="w-9 h-9 grid place-items-center">
            <EstadoTrigger size={26} title={i18next.t('sala:MasterPokemonFieldPanel.estadosDelPokemon')} onClick={() => onEstados(pokemon)} />
          </span>
        )}
        {pokemon.master_pokemon_id != null && (
          <button onClick={() => onInspect(pokemon.master_pokemon_id)} className={`${ICONO_DM} text-texto-2 hover:text-white`}
            title={i18next.t('sala:MasterPokemonFieldPanel.verInformacionDelPokemon')} aria-label={i18next.t('sala:MasterPokemonFieldPanel.verInformacionDelPokemon')}>
            <Search size={18} />
          </button>
        )}
        {onToggleSalvaje && pokemon.master_pokemon_id != null && (
          <button onClick={() => onToggleSalvaje(pokemon.uid)} title={textoSalvaje} aria-label={textoSalvaje}
            className={`${ICONO_DM} ${pokemon.salvaje === false ? 'text-texto-2 hover:text-white' : 'text-emerald-400 hover:text-emerald-300'}`}>
            <Leaf size={18} />
          </button>
        )}
        {/* Transferir el Pokémon a un entrenador */}
        <button onClick={() => onTransfer(pokemon)} className={`${ICONO_DM} text-texto-2 hover:text-white`}
          title={i18next.t('sala:MasterPokemonFieldPanel.transferirAUnEntrenador')} aria-label={i18next.t('sala:MasterPokemonFieldPanel.transferirAUnEntrenador')}>
          <ArrowRightLeft size={18} />
        </button>
      </div>

      <VidaDm nombre={pokemon.name} e={pokemon} onHp={d => onHp(pokemon.uid, d)} />

      <EfectosChips efectos={efectos} ronda={ronda} onQuitar={onQuitarEfecto} className="mt-2 !justify-start" />

      {!collapsed && (
        <>
          {/* Movimientos según el nivel */}
          {pokemon.moves?.length > 0 && (
            <div className="mt-3 border-t border-separador pt-2">
              <p className="text-[12px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:MasterPokemonFieldPanel.movimientos')}</p>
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
                      className="shrink-0 text-[12px] font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed toque h-8 px-3 rounded-lg transition-colors"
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
export function MasterPokemonFieldPanel({ pokemons, max = 4, onAdd, onHp, onRemove, onCast, onToggleHidden, onToggleSalvaje = null, onInspect, onToggleBall, onTransfer, onMoveInfo, unaColumna = false, onEstados = null, efectosPorClave = {}, ronda = null, onQuitarEfecto = null, capturaAuto = false, onCapturaAuto = null, danoAuto = true, onDanoAuto = null, turnoDelDm = false }) {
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
            <label className="flex-1 min-w-[11rem] flex items-center gap-2 px-3 min-h-10 bg-superficie border border-separador rounded-xl cursor-pointer select-none"
              title={i18next.t('sala:MasterPokemonFieldPanel.conEstoActivoLa')}>
              <input type="checkbox" checked={capturaAuto} onChange={e => onCapturaAuto(e.target.checked)}
                className="w-[18px] h-[18px] accent-[#7F00B2] shrink-0" />
              <img src={POKEBALL_SPRITE} alt="" className="w-5 h-5 object-contain shrink-0" />
              <span className="text-xs font-semibold text-texto">{i18next.t('sala:MasterPokemonFieldPanel.atrapadoAutomatico')}</span>
              <span className={`ml-auto text-[12px] font-bold ${capturaAuto ? 'text-ok' : 'text-texto-2'}`}>
                {capturaAuto ? i18next.t('sala:MasterPokemonFieldPanel.activo') : i18next.t('sala:MasterPokemonFieldPanel.decideElDm')}
              </span>
            </label>
          )}
          {onDanoAuto && (
            <label className="flex-1 min-w-[11rem] flex items-center gap-2 px-3 min-h-10 bg-superficie border border-separador rounded-xl cursor-pointer select-none"
              title={i18next.t('sala:MasterPokemonFieldPanel.activoTusAtaquesRestan')}>
              <input type="checkbox" checked={danoAuto} onChange={e => onDanoAuto(e.target.checked)}
                className="w-[18px] h-[18px] accent-[#7F00B2] shrink-0" />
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
        <div className={`mt-2 grid grid-cols-1 ${unaColumna ? '' : 'md:grid-cols-2 2xl:grid-cols-3'} gap-2 overflow-auto resize-y content-start max-h-[75vh]`}>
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
