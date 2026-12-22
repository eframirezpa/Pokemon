// Pasos del ataque del Pokémon (objetivo, fórmula, PP y daño) y la gestión de PP.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import AvisoVarios from '../partida/AvisoVarios'
import { useJugador } from './jugadorContext'
import i18next from 'i18next'
import { X, Minus, Plus } from 'lucide-react'
import FormulaAtaqueModal from '../FormulaAtaqueModal'
import { apiFetch } from '../../api'
import { ajusteDanoClima } from '../../lib/clima'
import BotonAtras from '../ui/BotonAtras'
import { desventajaAtaque, danoMenorDeDos } from '../../lib/estados'
import PokeballSpinner from '../PokeballSpinner'
import { esCuracion } from '../../lib/danoMove'
import DanoMoveModal from '../DanoMoveModal'
import { ObjetivoModal } from '../ObjetivoSelector'
import { desventajaDeCobertura, leerAlcance, rangoDe, vetoDeAlcance } from '../../lib/alcance'

// Bono de ataque de la ruta para este objetivo: al fijo (Ace Trainer, Type
// Master…) se le suma el de Ranger nv 9 (Partners) si el Pokémon es el
// compañero del día y ataca a un Pokémon salvaje del DM.
const bonoContra = (pokeData, objetivo) => {
  const base = pokeData?.attack_bonus_path || { total: 0, detalle: [] }
  const c = pokeData?.companero_ruta
  if (!c?.es || !c.bono || objetivo?.tipo !== 'pokemon' || objetivo.salvaje === false) return base
  return {
    total: (Number(base.total) || 0) + c.bono,
    detalle: [...(base.detalle || []), { nivel: 9, nombre: `${c.nombre} (${i18next.t('sala:VentanasAtaque.contraSalvaje')})`, valor: c.bono }],
  }
}

export default function VentanasAtaque({ ataque }) {
  const { clima, partidaApiRef, personajeId, pokeData, pokeEstados, pokemonInvocado } = useJugador()
  const { avisoVarios, setAvisoVarios, abrirFormulaAtaque, abrirPP, confirmarGestionPP, confirmarPP, danoPend, formulaMove, gpBusy, gpCur, gpError, gpMax, gpMove, guardarDesglose, lanzar, objetivoLanzado, objetivoMove, ppCantidad, ppError, ppMove, relacionObjetivo, setAtaqueLanzado, setCriticoLanzado, setDanoPend, setDificultadLanzada, setFormulaMove, setGpCur, setGpMax, setGpMove, setObjetivoLanzado, setObjetivoMove, setObjetivosLanzamiento, setPifiaLanzada, setPowerLanzado, setPpCantidad, setPpMove, stabDe, terminarTanda, volverAFormula, volverAObjetivo, volverAPP } = ataque
  return (
    <>
      {/* Gestión de PP: edita máximo y actual, se persiste solo al confirmar */}
      {gpMove && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget && !gpBusy) setGpMove(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-[17rem] shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold text-white text-sm">{i18next.t('sala:VentanasAtaque.gestionDePp')}</h4>
                <p className="text-[12px] text-texto-2 truncate">{gpMove.move_name}</p>
              </div>
              <button onClick={() => setGpMove(null)} disabled={gpBusy}
                aria-label={i18next.t('sala:CombatePanel.cerrar')} className="toque text-texto-2 hover:text-white shrink-0 disabled:opacity-40"><X size={18} /></button>
            </div>
            <div className="px-4 py-3 space-y-3">
              {[
                [i18next.t('sala:VentanasAtaque.ppMaximos'), gpMax, (n) => { const v = Math.max(0, n); setGpMax(v); if (gpCur > v) setGpCur(v) }],
                ['PP actuales', gpCur, (n) => setGpCur(Math.max(0, Math.min(gpMax, n)))],
              ].map(([label, valor, set]) => (
                <div key={label} className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-black text-texto-2 uppercase">{label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => set(valor - 1)} disabled={gpBusy || valor <= 0}
                      className="w-7 h-7 rounded-lg bg-elevada hover:bg-acento-hover disabled:opacity-30 flex items-center justify-center text-white transition-colors">
                      <Minus size={14} />
                    </button>
                    <span className="w-8 text-center font-black text-white tabular-nums">{valor}</span>
                    <button onClick={() => set(valor + 1)} disabled={gpBusy}
                      className="w-7 h-7 rounded-lg bg-elevada hover:bg-ok disabled:opacity-30 flex items-center justify-center text-white transition-colors">
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <button onClick={() => setGpCur(gpMax)} disabled={gpBusy || gpCur === gpMax}
                className="w-full text-xs font-bold text-texto bg-elevada hover:bg-relleno-2 disabled:opacity-40 py-1.5 rounded-lg transition-colors">
                {i18next.t('sala:VentanasAtaque.restore')}
              </button>
              {gpError && <p className="text-xs text-tinte font-medium text-center">{gpError}</p>}
            </div>
            <div className="px-4 py-3 border-t border-separador flex items-center justify-center">
              <button onClick={confirmarGestionPP} disabled={gpBusy}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-5 py-2 rounded-lg transition-colors">
                {gpBusy ? <PokeballSpinner size={15} /> : null} {' '}{i18next.t('sala:VentanasAtaque.confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PPs a gastar antes de lanzar el movimiento */}
      {/* Fórmula del ataque: va delante de la ventana de PP */}
      {formulaMove && (
        <FormulaAtaqueModal
          move={formulaMove}
          desventaja={desventajaAtaque(pokeEstados) || desventajaDeCobertura(objetivoLanzado, leerAlcance(rangoDe(formulaMove)))}
          prof={pokeData?.prof}
          stats={pokeData?.stats || []}
          bonoRuta={bonoContra(pokeData, objetivoLanzado)}
          onClose={() => { setFormulaMove(null); setAtaqueLanzado(null); setDificultadLanzada(null); setCriticoLanzado(false); setPowerLanzado(null); setPifiaLanzada(false); setObjetivosLanzamiento(null); setObjetivoLanzado(null); terminarTanda() }}
          onAtras={volverAObjetivo ? () => { const m = formulaMove; setFormulaMove(null); volverAObjetivo(m) } : null}
          onAtacar={(ataque, dificultad, critico, power, pifia, desglose) => {
            guardarDesglose(desglose)
            const m = formulaMove
            setAtaqueLanzado(ataque); setDificultadLanzada(dificultad); setCriticoLanzado(critico); setPowerLanzado(power)
            setPifiaLanzada(pifia)
            setFormulaMove(null); abrirPP(m, ataque, dificultad, critico, power, pifia)
          }}
        />
      )}

      {/* Ataque que pega a varios: se avisa antes de empezar */}
      {avisoVarios && (
        <AvisoVarios n={avisoVarios.n}
          onCancelar={() => { setAvisoVarios(null); setObjetivoLanzado(null); terminarTanda() }}
          onSeguir={() => { const { seguir } = avisoVarios; setAvisoVarios(null); seguir() }} />
      )}

      {/* Objetivo del movimiento: lo primero al lanzar */}
      {objetivoMove && (
        <ObjetivoModal titulo={`${pokeData?.name || i18next.t('sala:VentanasAtaque.pokemon')} · ${objetivoMove.m.move_name}${objetivoMove.numero ? ` · ${i18next.t('sala:VentanasAtaque.otroObjetivo', { n: objetivoMove.numero })}` : ''}`}
          objetivos={objetivoMove.objetivos}
          veto={o => vetoDeAlcance('pokemon', o, leerAlcance(rangoDe(objetivoMove.m)))}
          onClose={() => { setObjetivoMove(null); setObjetivosLanzamiento(null); terminarTanda() }}
          onElegir={o => { const { m, objetivos } = objetivoMove; setObjetivoMove(null); setObjetivosLanzamiento(objetivos); setObjetivoLanzado(o); abrirFormulaAtaque(m) }} />
      )}

      {/* Daño del movimiento: después de los PP y antes de lanzar */}
      {danoPend && (
        <DanoMoveModal move={danoPend.m} nivel={pokeData?.level} stats={pokeData?.stats || []}
          {...(({ menorDeDos, mayorDeDos, nota }) => ({ menorDeDos, mayorDeDos, notaClima: nota }))(
            ajusteDanoClima({ clima, tipoMove: danoPend.m.move_type, quemado: danoMenorDeDos(pokeEstados), curacion: esCuracion(danoPend.m) }))}
          critico={danoPend.critico} power={danoPend.power} heldItems={danoPend.heldItems}
          stab={stabDe(danoPend.m)} bonoRuta={pokeData?.damage_bonus_path} noLetalRuta={!!pokeData?.noLetalRuta} objetivo={objetivoLanzado?.nombreChat || null} relacion={relacionObjetivo(danoPend.m)}
          onConfirmar={(r) => {
            const d = danoPend; setDanoPend(null); lanzar(d.m, d.ataque, d.dificultad, d.pp, d.critico, r)
            // Fling: el held item lanzado se pierde (se gasta, no vuelve a la mochila)
            if (r.heldItem) {
              apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}/held-items/${r.heldItem.personaje_pokemon_held_item_id}/usar`, { method: 'POST' })
                .then(res => {
                  if (!res.ok) return
                  partidaApiRef.current?.registrar?.(`${pokeData?.name || i18next.t('sala:VentanasAtaque.elPokemon')} lanzó su ${r.heldItem.item_name} con Fling y lo perdió.`, 'item')
                  partidaApiRef.current?.sendPartyUpdate?.()
                })
                .catch(() => {})
            }
          }}
          onOmitir={() => { const d = danoPend; setDanoPend(null); lanzar(d.m, d.ataque, d.dificultad, d.pp, d.critico) }}
          onAtras={(() => { const d = danoPend; const f = volverAPP(d.m, d.pp); return f ? () => { setDanoPend(null); f() } : null })()} />
      )}

      {ppMove && (() => {
        const maxPP = Number(ppMove.personaje_pokemon_moves_max_pp) || 0
        const actual = Number(ppMove.personaje_pokemon_moves_current_pp) || 0
        const tope = maxPP > 0 ? actual : 99 // max 0 = ilimitado
        const set = (n) => setPpCantidad(Math.max(1, Math.min(tope, n)))
        return (
          <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
            onClick={e => { if (e.target === e.currentTarget) setPpMove(null) }}>
            <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-[15rem] shadow-hoja overflow-hidden">
              <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-white text-sm">{i18next.t('sala:VentanasAtaque.ppsAGastar')}</h4>
                  <p className="text-[12px] text-texto-2 truncate">{ppMove.move_name}</p>
                </div>
                <button onClick={() => { setPpMove(null); setObjetivosLanzamiento(null); setObjetivoLanzado(null) }}
                  aria-label={i18next.t('sala:CombatePanel.cerrar')} className="toque text-texto-2 hover:text-white shrink-0 disabled:opacity-40"><X size={18} /></button>
              </div>
              <div className="px-4 py-4">
                <div className="flex items-center justify-center gap-3">
                  <button onClick={() => set(ppCantidad - 1)} disabled={ppCantidad <= 1}
                    className="w-9 h-9 shrink-0 rounded-lg bg-elevada hover:bg-acento-hover disabled:opacity-30 flex items-center justify-center text-white transition-colors">
                    <Minus size={16} />
                  </button>
                  <span className="w-12 text-center text-2xl font-black text-white tabular-nums">{ppCantidad}</span>
                  <button onClick={() => set(ppCantidad + 1)} disabled={ppCantidad >= tope}
                    className="w-9 h-9 shrink-0 rounded-lg bg-elevada hover:bg-ok disabled:opacity-30 flex items-center justify-center text-white transition-colors">
                    <Plus size={16} />
                  </button>
                </div>
                <p className="text-center text-[12px] text-texto-2 mt-2">
                  {maxPP > 0 ? i18next.t('sala:VentanasAtaque.disponibles', { actual, maxPP }) : i18next.t('sala:VentanasAtaque.ppIlimitados')}
                </p>
                {ppError && <p className="text-xs text-tinte font-medium mt-2 text-center">{ppError}</p>}
              </div>
              <div className="px-4 py-3 border-t border-separador flex items-center justify-center gap-2">
                <BotonAtras onClick={(() => { const f = volverAFormula(ppMove); return f ? () => { setPpMove(null); f() } : null })()} />
                <button onClick={confirmarPP}
                  className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-5 py-2 rounded-lg transition-colors">
                  {i18next.t('sala:VentanasAtaque.confirmar')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </>
  )
}
