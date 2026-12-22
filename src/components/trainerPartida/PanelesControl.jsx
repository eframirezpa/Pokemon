// Paneles de combate del entrenador y del Pokémon invocado, con sus ventanas de recursos y dados.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { leerAlcance, rangoDe, soloALaVista, vetoDeAlcance } from '../../lib/alcance'
import { useJugador } from './jugadorContext'
import { casillaDeTiempo } from '../../lib/efectos'
import i18next from 'i18next'
import { X, Minus, Plus, Dices } from 'lucide-react'
import { apiFetch } from '../../api'
import { registrarIntervencion } from '../../lib/xpMesa'
import HeldItemsModal from '../HeldItemsModal'
import { CombatePanel } from '../partida/CombatePanel'
import { armaFx } from '../../lib/armasFx'
import { effectivenessByNames } from '../../lib/typeEffect'
import { relacionContra, textoRelacion } from '../../lib/objetivos'
import { proyectilParaAtaque } from '../../lib/proyectiles'
import { desgloseAtaque, desgloseDano } from '../../lib/desglose'

export default function PanelesControl({ abrirLapizBond, abrirLapizDados, alAprenderTm, alCurar, ataque, charData, charNombre, charProfs, charSkills, closeControl, dadoBatalla, especialidades, gastarBond, gastarRecurso, guardarRecurso, hdPoke, hdTrainer, heldOpen, openControl, persistChar, persistPoke, recursoEdit, recursoVal, recursos, recursosFeat, recursosRasgos, recursosTitulo, returnPokemon, setDadoBatalla, setHeldOpen, setRecursoEdit, setRecursoVal, usarDadoBatalla }) {
  const { objetivoDirecto, bloqueoAtaque: bloqueoTurno, casillasGastadas = '', id, invocadoSprite, isInspirado, setEstadosPopup, setShowInspiradoInfo, user, charEstados, charEstadosMeta, nombrePj, openPokemonControl, openTrainerControl, partidaApiRef, personajeId, pokeData, pokeEstados, pokeEstadosMeta, pokemonInvocado } = useJugador()
  const { abrirFormulaAtaque, abrirGestionPP, apuntando, apuntarAtaque, avisoVarios, castCooldown, danoPend, efectividades, formulaMove, objetivoMove, ppMove, setObjetivoLanzado, setObjetivoMove } = ataque
  // Con la casilla ya gastada no se ataca: el arma usa la acción; cada movimiento, la de su tiempo
  const gastada = (casilla) => (casilla && casillasGastadas.split(',').includes(casilla) ? i18next.t(`sala:CombatePanel.gastada.${casilla}`) : null)
  const bloqueoAtaque = bloqueoTurno
  return (
    <>
      {/* Control del jugador */}
      {openControl === 'trainer' && charData && (
        <CombatePanel
          title={`${charNombre || i18next.t('sala:PanelesControl.jugador')}${charData.level != null ? i18next.t('sala:PanelesControl.nivel', { level: charData.level }) : ''}${objetivoDirecto ? ` ⚔ ${objetivoDirecto.nombre}` : ''}`}
          soloAtaque={!!objetivoDirecto}
          // Salta al Pokémon invocado; sin uno en campo no hay atajo
          switchSprite={pokemonInvocado ? invocadoSprite : null}
          switchLabel="Ir al Pokémon"
          onSwitch={openPokemonControl}
          getObjetivos={() => soloALaVista(partidaApiRef.current?.getObjetivos?.())}
          objetivoInicial={objetivoDirecto} bloqueoAtaque={bloqueoAtaque || gastada('accion')} soloMelee={objetivoDirecto?.oportunidad || null}
          onAtaque={(poder, { critico = false, arma = null, pifia = false, dano = null, municion = null, objetivo = null, desglose = null } = {}) => {
            const quien = nombrePj || i18next.t('sala:PanelesControl.elEntrenador')
            partidaApiRef.current?.gastarCasilla?.('accion', arma ? arma.weapon_type_name : i18next.t('sala:PanelesControl.ataqueSinArma'))
            // Experiencia en mesa: intervino el entrenador (sin Pokémon)
            registrarIntervencion(id, objetivo, { personajeId, tipo: 'ataque' })
            // Etapa 7: el DM lo resuelve contra la AC y resta la vida
            // Proyectil: si es elemental el daño cambia de tipo (cuenta la
            // efectividad contra Pokémon); si tiene efecto, lo resuelve el DM
            const proyectil = proyectilParaAtaque(municion)
            partidaApiRef.current?.enviarAtaque?.({
              quien: nombrePj || i18next.t('sala:PanelesControl.elEntrenador'), move: arma ? arma.weapon_type_name : i18next.t('sala:PanelesControl.sinArma'), tipoAtaque: 'arma',
              moveType: proyectil?.elemento || null, proyectil,
              objetivo: objetivo ? { tipo: objetivo.tipo, uid: objetivo.uid } : null,
              ataque: poder, dificultad: null, critico, pifia, dano: pifia ? null : (dano?.total ?? null),
            })
            // Daño: total y de dónde sale (dados + modificador del stat)
            const textoDano = dano
              ? i18next.t('sala:PanelesControl.dano', { total: dano.total, v: (dano.tipo || arma?.weapon_type_damage_type) ? ` ${dano.tipo || arma.weapon_type_damage_type}` : '', notacion: dano.notacion, dados: dano.dados, v2: dano.mod ? ` ${dano.mod > 0 ? '+' : '−'} ${Math.abs(dano.mod)}` : '' })
              : ''
            // El cartel va corto; el registro, con el desglose de las dos tiradas
            const texto = (poderTxt, danoTxt) =>
              `${quien} ha atacado${objetivo?.nombreChat ? ` ${/^el /.test(objetivo.nombreChat) ? objetivo.nombreChat.replace(/^el /, 'al ') : `a ${objetivo.nombreChat}`}` : ''}${arma ? ` con ${arma.weapon_type_name}` : ''}${municion ? ` (${municion.item_name})` : ''} con un poder de ${poderTxt}${critico ? ' ¡crítico!' : ''}${pifia ? ' ¡pifia!' : ''}${danoTxt}`
            const tipoDano = dano?.tipo || arma?.weapon_type_damage_type
            partidaApiRef.current?.anunciar?.(texto(poder, textoDano), null, null, 'ataque',
              texto(`${poder}${desgloseAtaque(desglose)}`, dano ? i18next.t('sala:PanelesControl.danoDesglose', {
                total: dano.total, v: tipoDano ? ` ${tipoDano}` : '', desglose: desgloseDano(dano.desglose),
              }) : ''))
            // Proyectil elemental contra un Pokémon: lo que le haría según su tipo
            if (dano && proyectil?.elemento && objetivo?.tipo === 'pokemon' && efectividades) {
              const rel = relacionContra(effectivenessByNames(efectividades, objetivo.type1, objetivo.type2), proyectil.elemento)
              const t = textoRelacion(objetivo.nombreChat || i18next.t('sala:PanelesControl.elObjetivo'), rel, proyectil.elemento, dano.total)
              if (t) partidaApiRef.current?.registrar?.(t, 'ataque')
            }
            // Munición del inventario: se gasta una
            if (municion && personajeId) {
              apiFetch(`/personaje/${personajeId}/equipo/${municion.id_personaje_equipo}`,
                { method: 'PATCH', body: JSON.stringify({ cantidad: Math.max(0, Number(municion.cantidad) - 1) }) })
                .catch(() => {})
            }
            // La animación del ataque con su arma, para toda la mesa
            partidaApiRef.current?.sendAttack?.({
              soloFx: true, pokemonName: quien, moveName: arma ? arma.weapon_type_name : i18next.t('sala:PanelesControl.sinArma'),
              sprite: user?.avatar_face_url || null, arma: armaFx(arma), ataque: poder, critico, pifia,
              dano: dano?.total ?? null,
            })
            // Se cierra el panel para que se vea la animación del ataque
            closeControl()
          }}
          recursosFeat={recursosFeat}
          weaponProfs={charProfs}
          initial={charData}
          skills={charSkills}
          bonoRuta={charData.attack_bonus_path || { total: 0, detalle: [] }}
          recursos={recursos}
          recursosTitulo={recursosTitulo}
          recursosRasgos={recursosRasgos}
          especialidades={especialidades}
          onSpendBond={gastarBond}
          onManageBond={abrirLapizBond}
          onSpendRecurso={gastarRecurso}
          onManageRecurso={r => { setRecursoEdit(r); setRecursoVal(r.actual) }}
          hitDice={hdTrainer}
          onManageHitDice={() => abrirLapizDados('hd-trainer')}
          personajeId={personajeId}
          inspirado={isInspirado}
          onInspiradoInfo={() => setShowInspiradoInfo(true)}
          onEstados={() => setEstadosPopup('trainer')}
          partidaId={id}
          getPresentes={() => partidaApiRef.current?.getPresentes?.() ?? []}
          onCurado={alCurar}
          onTmAprendido={alAprenderTm}
          estadosTitle="Estados del entrenador"
          estados={charEstados}
          estadosMeta={charEstadosMeta}
          onPersist={persistChar}
          onClose={closeControl}
        />
      )}

      {/* Lápiz de un Extra Point: solo ajusta lo que queda. El máximo se deriva
          del personaje (nivel, proficiencia...) y no se edita a mano. */}
      {/* Recurso de dados (Battle Dice, Skill Dice...): recuerda qué dado tirar.
          La tirada es física; la app solo lleva la cuenta de los usos. El título
          es el nombre del recurso, que cada ruta pone el suyo. */}
      {dadoBatalla && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onClick={e => { if (e.target === e.currentTarget) setDadoBatalla(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <h4 className="font-bold text-white text-sm flex items-center gap-2 min-w-0">
                <Dices size={15} className="text-tinte shrink-0" />
                <span className="truncate">{dadoBatalla.nombre}</span>
              </h4>
              <button onClick={() => setDadoBatalla(null)} className="text-texto-2 hover:text-white shrink-0">
                <X size={16} />
              </button>
            </div>
            <div className="px-4 py-4 text-center">
              <p className="text-[11px] text-texto-2 uppercase tracking-widest font-bold mb-1">{i18next.t('sala:PanelesControl.tira')}</p>
              <p className="text-3xl font-black text-tinte">1{dadoBatalla.dado}</p>
              <p className="mt-2 text-[12px] text-texto-2 leading-relaxed">
                {i18next.t('sala:PanelesControl.sumaloALaTirada')}
              </p>
              <p className="mt-2 text-[12px] text-texto-2">
                {i18next.t('sala:PanelesControl.teQuedanDe', { actual: dadoBatalla.actual, maximo: dadoBatalla.maximo })}
              </p>
              <button onClick={usarDadoBatalla}
                className="mt-4 w-full flex items-center justify-center gap-1.5 h-10 rounded-xl
                           text-xs font-black uppercase tracking-widest text-white transition-colors
                           bg-acento hover:bg-acento-hover">
                <Dices size={14} /> {' '}{i18next.t('sala:PanelesControl.gastarPunto')}
              </button>
            </div>
          </div>
        </div>
      )}

      {recursoEdit && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setRecursoEdit(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h3 className="font-bold text-texto truncate">{recursoEdit.nombre}</h3>
              <p className="text-[12px] text-texto-2">
                {i18next.t('sala:PanelesControl.maximo', { maximo: recursoEdit.maximo })}{' '} {recursoEdit.tipo && recursoEdit.tipo !== 'path' ? i18next.t('sala:PanelesControl.loFijaElNivel') : i18next.t('sala:PanelesControl.seDerivaDeTu')}
              </p>
            </div>
            <div className="px-5 py-4">
              <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">
                {recursoEdit.tipo && recursoEdit.tipo !== 'path' ? i18next.t('sala:PanelesControl.dadosRestantes') : i18next.t('sala:PanelesControl.puntosRestantes')}
              </label>
              <div className="flex items-center gap-2">
                <button onClick={() => setRecursoVal(v => Math.max(0, v - 1))}
                  className="w-8 h-8 rounded-lg border border-separador text-texto-2 hover:bg-relleno flex items-center justify-center"><Minus size={15} /></button>
                <input type="number" min={0} max={recursoEdit.maximo} value={recursoVal}
                  onChange={e => setRecursoVal(Math.min(recursoEdit.maximo, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                  className="flex-1 px-3 py-2 text-sm text-center text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                <button onClick={() => setRecursoVal(v => Math.min(recursoEdit.maximo, v + 1))}
                  className="w-8 h-8 rounded-lg border border-separador text-texto-2 hover:bg-relleno flex items-center justify-center"><Plus size={15} /></button>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
              <button onClick={() => setRecursoEdit(null)} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{i18next.t('sala:PanelesControl.cancelar')}</button>
              <button onClick={guardarRecurso}
                className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-4 py-1.5 rounded-lg transition-colors">{i18next.t('sala:PanelesControl.guardar')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Objetos equipados del Pokémon invocado. En modo combate solo se
          consultan y se usan: quitarlos y devolverlos a la mochila es cosa del
          cinturón, no de la mesa. */}
      {heldOpen && pokemonInvocado && (
        <HeldItemsModal
          personajeId={personajeId}
          idpp={pokemonInvocado}
          modo="combate"
          onClose={() => setHeldOpen(false)}
        />
      )}

      {/* Control del Pokémon invocado */}
      {openControl === 'pokemon' && pokeData && (
        <CombatePanel
          title={`${pokeData.name || i18next.t('sala:PanelesControl.pokemon')}${pokeData.level != null ? i18next.t('sala:PanelesControl.nivel', { level: pokeData.level }) : ''}${objetivoDirecto ? ` ⚔ ${objetivoDirecto.nombre}` : ''}`}
          // De vuelta al entrenador: aquí siempre hay a dónde ir
          switchSprite={user?.avatar_face_url || null}
          switchLabel="Ir al entrenador"
          onSwitch={openTrainerControl}
          onHeldItems={() => setHeldOpen(true)}
          onEstados={() => setEstadosPopup('pokemon')}
          estadosTitle="Estados del Pokémon"
          estados={pokeEstados}
          estadosMeta={pokeEstadosMeta}
          attackBonos={pokeData.attack_bonos || []}
          recursosTrainer={recursos}
          recursosFeat={recursosFeat}
          elementos={pokeData.feat_elementos || []}
          onSpendRecurso={gastarRecurso}
          onManageRecurso={r => { setRecursoEdit(r); setRecursoVal(r.actual) }}
          initial={pokeData}
          moves={pokeData.moves}
          pasivas={pokeData.pasivas}
          skills={pokeData.skills}
          // Con el objetivo ya elegido en la lista ("Contra"), se salta la ventana de objetivo
          bloqueoAtaque={bloqueoAtaque} soloMelee={objetivoDirecto?.oportunidad || null}
          // …y también si el panel se abrió atacando directo a alguien
          soloAtaque={!!objetivoDirecto}
          vetoMovimiento={m => gastada(casillaDeTiempo(m.move_time)) || (objetivoDirecto && !objetivoDirecto.oportunidad ? vetoDeAlcance('pokemon', objetivoDirecto, leerAlcance(rangoDe(m))) : null)}
          onCastRequest={(m, o = objetivoDirecto) => {
            // Ataque de área con tablero a la vista: se apunta ahí y de ahí salen los objetivos
            const seguir = () => {
              if (o) { setObjetivoLanzado(o); abrirFormulaAtaque(m); return }
              setObjetivoMove({ m, objetivos: soloALaVista(partidaApiRef.current?.getObjetivos?.()) })
            }
            // (si pega a varios y no hay tablero, avisa primero y luego sigue)
            if (apuntarAtaque(m, seguir)) return
            seguir()
          }}
          getObjetivos={() => soloALaVista(partidaApiRef.current?.getObjetivos?.())}
          // Oculto: sus tipos no se delatan con la marca de efectividad
          // Un paso a la vez: mientras se elige objetivo, fórmula, PP o daño, el panel se esconde
          oculto={!!(objetivoMove || formulaMove || ppMove || danoPend || apuntando || avisoVarios)}
          onManagePP={abrirGestionPP}
          castDisabled={castCooldown}
          hitDice={hdPoke}
          recursosPokemon={pokeData.path_recursos || []}
          recursosRasgos={recursosRasgos}
          onSpendBond={gastarBond}
          onManageBond={abrirLapizBond}
          onManageHitDice={() => abrirLapizDados('hd-poke')}
          personajeId={personajeId}
          partidaId={id}
          getPresentes={() => partidaApiRef.current?.getPresentes?.() ?? []}
          onCurado={alCurar}
          onTmAprendido={alAprenderTm}
          onPersist={persistPoke}
          onReturn={returnPokemon}
          onClose={closeControl}
        />
      )}
    </>
  )
}
