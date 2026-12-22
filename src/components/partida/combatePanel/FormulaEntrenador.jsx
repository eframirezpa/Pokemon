// Fórmula de ataque y de habilidad del entrenador (con arma, munición y objetivo) del panel de combate.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { Check, RefreshCw, Sword, X } from 'lucide-react'
import i18next from 'i18next'
import BotonDado from '../../dados/BotonDado'
import { AvisoDesventaja } from '../../dados/BotonDado'
import { desventajaAtaque } from '../../../lib/estados'
import { esCompatible, elementoDeProyectil } from '../../../lib/proyectiles'
import { armaFx, spriteArma } from '../../../lib/armasFx'
import { usaMunicion, dadosArma, GOLPE_SIN_ARMA, TIPO_GOLPE_SIN_ARMA } from '../../../lib/armaDano'
import ObjetivoSelector from '../../ObjetivoSelector'
import { alcanceDeArma, desventajaDeAlcance, desventajaDeCobertura, vetoDeAlcance } from '../../../lib/alcance'

export default function FormulaEntrenador({ alternarEnUso, bonoRuta, armaElegida, armasEquipadas, autoAtaque, avisoArma, bloqueo, bonus, botonAtacar, conProf, dado, elegirArma, eligiendoArma, eligiendoStat, estados, municionSel, municiones, objetivo, objetivos, onAtaque, profManual, recursos, setArmaSel, setAvisoArma, setBonus, setDado, setDanoPend, setEligiendoArma, setEligiendoStat, setMunicionSel, setMuniciones, setObjetivo, setProfManual, setStatManual, setVerFormula, statSel, statsRef, todasArmas, v, verFormula, weaponProfs }) {
  // Desventaja al atacar: por un estado, por tirar más allá del alcance normal del arma, o a distancia contra alguien a cubierto
  const motivoDesventaja = desventajaAtaque(estados) || desventajaDeAlcance('trainer', objetivo, alcanceDeArma(armaElegida)) || desventajaDeCobertura(objetivo, alcanceDeArma(armaElegida))
  return (
    <>
      {/* Fórmula del ataque con habilidad. Cada término va en su propia ficha y
          con su color para poder leerla de un vistazo en mesa; el de la
          proficiencia lleva borde punteado porque es el único condicional. */}
      {verFormula !== null && (
        // Con scroll propio: en un celular la fórmula entera no cabe debajo
        // del borde del panel, y lo de abajo (la lista de stats) quedaba fuera.
        <div className="fixed inset-0 z-[120] overflow-y-auto overscroll-contain flex items-start justify-center px-4 pb-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', paddingTop: window.innerHeight < 700 ? Math.min(verFormula, 16) : verFormula }}
          onClick={e => { if (e.target === e.currentTarget) setVerFormula(null) }}>
          <div className={`bg-superficie border border-separador rounded-2xl w-full shadow-2xl overflow-hidden ${
            recursos ? 'max-w-md' : 'max-w-sm'}`}>
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <h4 className="font-bold text-white text-sm flex items-center gap-2 min-w-0">
                <Sword size={15} className="text-tinte shrink-0" /> {' '}{i18next.t('sala:FormulaEntrenador.formula')}
              </h4>
              <button onClick={() => setVerFormula(null)} aria-label={i18next.t('sala:CombatePanel.cerrar')} className="toque text-texto-2 hover:text-white shrink-0"><X size={16} /></button>
            </div>
            <div className="px-4 py-4">
              <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 font-black">
                <span className="text-texto text-sm">{i18next.t('sala:FormulaEntrenador.attack')}</span>
                <span className="text-texto-2 text-sm">=</span>
                <span className="text-[12px] text-tinte bg-tinte/10 border border-tinte/40 rounded-md px-2 py-1">
                  1d20
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-sky-300 bg-sky-500/10 border border-sky-500/40 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.statMod')}
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-emerald-300 bg-emerald-500/10 border border-dashed border-emerald-500/50 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.ifWeaponProf', { v: Number(v.prof) || 0 })}
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-violet-300 bg-violet-500/10 border border-violet-500/40 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.bonus')}
                </span>
              </div>
              {/* Move DC: la misma fórmula que Attack, solo que el 1d20 se
                  reemplaza por un 8 fijo. Reutiliza el mismo Stat/prof/Bonus ya
                  elegidos arriba, no son controles aparte. */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 font-black">
                <span className="text-texto text-sm">{i18next.t('sala:FormulaEntrenador.moveDc')}</span>
                <span className="text-texto-2 text-sm">=</span>
                <span className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/40 rounded-md px-2 py-1">
                  8
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-sky-300 bg-sky-500/10 border border-sky-500/40 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.statMod')}
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-emerald-300 bg-emerald-500/10 border border-dashed border-emerald-500/50 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.ifWeaponProf', { v: Number(v.prof) || 0 })}
                </span>
                <span className="text-texto-2 text-sm">+</span>
                <span className="text-[12px] text-violet-300 bg-violet-500/10 border border-violet-500/40 rounded-md px-2 py-1">
                  {i18next.t('sala:FormulaEntrenador.bonus')}
                </span>
              </div>
              <p className="mt-3 text-[12px] text-texto-2 text-center leading-relaxed">
                {i18next.t('sala:FormulaEntrenador.elStatSaleDel')}
              </p>

              {/* Calculadora, solo en el panel del entrenador: es quien ataca con
                  habilidad. El total se recalcula solo; no hay botón de calcular
                  porque no hay nada que confirmar. */}
              {recursos && (v.stats || []).length > 0 && (() => {
                const n20 = dado === '' ? 0 : Number(dado)
                const modStat = statSel ? Number(statSel.mod) || 0 : 0
                // El bono de proficiencia del entrenador (sube con su nivel), no un +2 fijo
                const bonoProf = conProf ? (Number(v.prof) || 0) : 0
                const extra = bonus === '' ? 0 : Number(bonus)
                // Un modificador negativo resta, así que el total puede bajar del dado.
                const total = n20 + modStat + bonoProf + extra
                // Move DC: no se tira, el término del d20 es un 8 fijo. Usa el
                // mismo Stat, la misma proficiencia y el mismo Bonus de arriba.
                const totalDC = 8 + modStat + bonoProf + extra
                const critico = n20 === 20
                const signo = m => (m >= 0 ? `+${m}` : `${m}`)
                // Daño del arma elegida (null si no tiene dados: red, sin arma)
                // Sin arma: 1 + STR, bludgeoning, sin dados (no hay crítico que doblar)
                const dadosArmaSel = armaElegida ? dadosArma(armaElegida) : GOLPE_SIN_ARMA
                const tipoDano = armaElegida ? armaElegida.weapon_type_damage_type : TIPO_GOLPE_SIN_ARMA
                // Munición elegida; por defecto el primer proyectil de la mochila
                // Solo los proyectiles que dispara esta arma (flechas → arcos…)
                const municionesArma = municiones.filter(m => esCompatible(m, armaElegida))
                const municionElegida = municionSel === 'otra' ? null
                  : (municionesArma.find(m => m.id_personaje_equipo === municionSel) || municionesArma[0] || null)
                // Proyectil elemental: conserva el daño del arma y cambia su tipo
                const elementoMunicion = usaMunicion(armaElegida) ? elementoDeProyectil(municionElegida) : null
                return (
                  <div className="mt-4 border-t border-separador pt-4">
                    {/* El lado derecho va en su propio grupo: si no cabe, la fila
                        se parte después del '=' y no por la mitad de la suma. */}
                    <div className="flex items-center justify-center gap-0.5 flex-wrap">
                      {/* Total. En un 20 natural se enciende y late. */}
                      <div className="relative shrink-0">
                        {critico && (
                          <span className="absolute inset-0 rounded-xl bg-amber-400/40 animate-ping pointer-events-none" />
                        )}
                        <div className={`relative w-11 h-9 rounded-xl border-2 flex items-center justify-center
                                         font-black text-base tabular-nums transition-all ${
                          critico
                            ? 'bg-tinte/15 border-tinte/60 text-tinte shadow-[0_0_20px_rgba(251,191,36,0.7)]'
                            : 'bg-superficie border-separador text-white'}`}>
                          {total}
                        </div>
                      </div>

                      <span className="text-texto-2 font-black shrink-0 text-xs">=</span>

                      <div className="flex items-center gap-0.5 flex-wrap justify-center">
                      {/* El dado. El texto gris de fondo es el placeholder: se va
                          en cuanto se escribe. */}
                      <input type="number" min={1} max={20} value={dado}
                        onChange={e => {
                          const t = e.target.value
                          autoAtaque.desarmar()
                          if (t === '') return setDado('')
                          const n = Math.trunc(Number(t))
                          if (!Number.isFinite(n)) return
                          setDado(String(Math.max(1, Math.min(20, n))))
                        }}
                        placeholder="1d20"
                        className={`shrink-0 w-11 h-9 text-center rounded-xl border-2 bg-superficie font-black tabular-nums
                                    text-white placeholder:text-texto-2 placeholder:font-bold placeholder:text-xs
                                    focus:outline-none focus:ring-2 focus:ring-tinte/60 transition-colors ${
                          critico ? 'border-tinte/60' : 'border-separador'}`} />
                      {/* Solo el d20: el resto lo suma la fórmula */}
                      <BotonDado inspirable notacion="1d20" usar="dado" etiqueta={i18next.t('sala:FormulaEntrenador.ataque')} className="w-9 h-9 rounded-xl"
                        modo={motivoDesventaja ? 'desventaja' : null} motivo={motivoDesventaja}
                        onResultado={v => { setDado(String(v)); autoAtaque.armar() }} />

                      <span className="text-texto-2 font-black shrink-0 text-xs">+</span>

                      {/* Sin elegir dice Stat; elegido, muestra su modificador y
                          sigue abriendo la lista para poder cambiarlo. */}
                      <button onClick={() => setEligiendoStat(v => !v)}
                        title={statSel ? statSel.key : i18next.t('sala:FormulaEntrenador.elegirStat')}
                        className={`shrink-0 h-9 min-w-[2rem] px-0.5 rounded-xl border-2 font-black tabular-nums
                                    transition-colors ${
                          statSel
                            ? `bg-sky-500/15 border-sky-500/60 ${modStat < 0 ? 'text-tinte' : 'text-sky-200'}`
                            : 'bg-superficie border-separador border-dashed text-texto hover:border-separador text-xs'}`}>
                        {statSel ? signo(modStat) : i18next.t('sala:FormulaEntrenador.stat')}
                      </button>

                      <span className="text-texto-2 font-black shrink-0 text-xs">+</span>

                      <select value={conProf ? 'si' : 'no'} onChange={e => setProfManual(e.target.value === 'si')}
                        title={profManual === null ? i18next.t('sala:FormulaEntrenador.calculadaSegunElArma') : i18next.t('sala:FormulaEntrenador.cambiadaAMano')}
                        className={`shrink-0 h-9 px-0.5 rounded-xl border-2 bg-superficie text-[12px] font-black
                                    focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition-colors ${
                          conProf ? 'border-emerald-500/60 text-emerald-200' : 'border-separador text-texto'}`}>
                        <option value="no">{i18next.t('sala:FormulaEntrenador.noProf')}</option>
                        <option value="si">{i18next.t('sala:FormulaEntrenador.prof', { v: Number(v.prof) || 0 })}</option>
                      </select>

                      <span className="text-texto-2 font-black shrink-0 text-xs">+</span>

                      {/* Bonus: lo que da la ruta, editable para ajustarlo en
                          mesa. Los bonos condicionales de feats NO entran aquí:
                          dependen de dónde se pelee y los suma el jugador. */}
                      <input type="number" value={bonus}
                        onChange={e => setBonus(e.target.value)}
                        title={bonoRuta.detalle.length
                          ? bonoRuta.detalle.map(d => `Nv ${d.nivel} ${d.nombre}: ${d.valor >= 0 ? '+' : ''}${d.valor}`).join(' · ')
                          : i18next.t('sala:FormulaEntrenador.bonusAdicional')}
                        className={`shrink-0 w-11 h-9 text-center rounded-xl border-2 bg-superficie font-black tabular-nums
                                    text-white focus:outline-none focus:ring-2 focus:ring-violet-400/60 transition-colors ${
                          bonoRuta.total ? 'border-violet-500/60' : 'border-separador'}`} />
                      </div>
                    </div>

                    {/* Fila de Move DC: mismo layout que Attack, pero de solo
                        lectura -Stat, prof y Bonus ya se eligieron arriba-,
                        con el 8 fijo en vez del dado. */}
                    <div className="mt-2 flex items-center justify-center gap-0.5 flex-wrap">
                      <div className="w-11 h-9 rounded-xl border-2 flex items-center justify-center
                                      font-black text-base tabular-nums bg-superficie border-separador text-white">
                        {totalDC}
                      </div>
                      <span className="text-texto-2 font-black shrink-0 text-xs">=</span>
                      <div className="flex items-center gap-0.5 flex-wrap justify-center">
                        <span className="shrink-0 w-11 h-9 rounded-xl border-2 border-rose-500/60 bg-rose-500/15
                                         text-rose-200 font-black tabular-nums flex items-center justify-center"
                          title={i18next.t('sala:FormulaEntrenador.laMoveDcNo')}>
                          8
                        </span>
                        <span className="text-texto-2 font-black shrink-0 text-xs">+</span>
                        <span className={`shrink-0 h-9 min-w-[2rem] px-0.5 rounded-xl border-2 font-black tabular-nums
                                          flex items-center justify-center ${
                          statSel
                            ? `bg-sky-500/15 border-sky-500/60 ${modStat < 0 ? 'text-tinte' : 'text-sky-200'}`
                            : 'bg-superficie border-separador border-dashed text-texto text-xs'}`}>
                          {statSel ? signo(modStat) : '—'}
                        </span>
                        <span className="text-texto-2 font-black shrink-0 text-xs">+</span>
                        <span className={`shrink-0 h-9 px-1 rounded-xl border-2 font-black tabular-nums text-[12px]
                                          flex items-center justify-center ${
                          conProf ? 'border-emerald-500/60 text-emerald-200' : 'border-separador text-texto'}`}>
                          {signo(bonoProf)}
                        </span>
                        <span className="text-texto-2 font-black shrink-0 text-xs">+</span>
                        <span className={`shrink-0 w-11 h-9 rounded-xl border-2 font-black tabular-nums
                                          flex items-center justify-center ${
                          bonoRuta.total ? 'border-violet-500/60 text-violet-200' : 'border-separador text-texto'}`}>
                          {signo(extra)}
                        </span>
                      </div>
                    </div>

                    {critico && (
                      <p className="mt-2 text-center text-[12px] font-black uppercase tracking-widest text-tinte">
                        {i18next.t('sala:FormulaEntrenador.golpeCritico')}
                      </p>
                    )}
                    {onAtaque && <AvisoDesventaja motivo={motivoDesventaja} texto={i18next.t('sala:FormulaEntrenador.ataqueConDesventaja')} className="mt-2" />}

                    {/* Atacar cierra la fórmula y lo anuncia a la partida. Pide el
                        dado: sin tirada no hay ataque, y un 'poder de 0' en el
                        historial solo puede ser un clic de más. */}
                    {/* Con qué se pega: solo cambia la animación y el anuncio */}
                    {onAtaque && (
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                        {[...armasEquipadas, null].map(a => {
                          const activa = a ? armaElegida?.id_personaje_weapon === a.id_personaje_weapon : !armaElegida
                          return (
                            <button key={a ? a.id_personaje_weapon : 'ninguna'}
                              onClick={() => { setArmaSel(a ? a.id_personaje_weapon : 'ninguna'); setProfManual(null); setStatManual(null) }}
                              className={`flex items-center gap-1 rounded-lg pl-1.5 pr-2.5 h-9 text-[12px] font-bold transition-colors ${
                                activa ? 'bg-tinte/15 ring-1 ring-tinte/60 text-tinte' : 'bg-superficie text-texto hover:bg-relleno-2'}`}>
                              <img src={spriteArma(armaFx(a).sprite)} alt="" className="w-5 h-5" />
                              {a ? a.weapon_type_name : i18next.t('sala:FormulaEntrenador.sinArma')}
                            </button>
                          )
                        })}
                        {/* Cambiar de arma: la lista de la Mochila */}
                        <button type="button" onClick={() => { setAvisoArma(''); setEligiendoArma(true) }}
                          title={i18next.t('sala:FormulaEntrenador.cambiarDeArma')} aria-label={i18next.t('sala:FormulaEntrenador.cambiarDeArma')}
                          className="toque group w-8 h-8 rounded-full bg-acento/20 text-tinte grid place-items-center hover:bg-acento hover:text-white transition-colors">
                          <RefreshCw size={14} className="animate-[spin_3s_linear_infinite] group-hover:animate-[spin_1s_linear_infinite]" />
                        </button>
                      </div>
                    )}

                    {eligiendoArma && (
                      <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
                        onClick={e => { if (e.target === e.currentTarget) setEligiendoArma(false) }}>
                        <div role="dialog" aria-label={i18next.t('sala:FormulaEntrenador.cambiarDeArma')}
                          className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full sm:max-w-sm max-h-[80dvh] flex flex-col shadow-hoja overflow-hidden">
                          <div className="px-5 py-3.5 border-b border-separador flex items-center justify-between">
                            <h4 className="font-bold text-[17px]">{i18next.t('sala:FormulaEntrenador.cambiarDeArma')}</h4>
                            <button onClick={() => setEligiendoArma(false)} aria-label={i18next.t('sala:FormulaEntrenador.cerrar')}
                              className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2"><X size={16} strokeWidth={2.4} /></button>
                          </div>
                          {avisoArma && <p className="px-5 pt-2 text-[13px] text-aviso">{avisoArma}</p>}
                          <div className="px-5 py-1.5 grid grid-cols-[auto_1fr] gap-x-3 text-[12px] font-bold text-texto-2 uppercase">
                            <span>{i18next.t('sala:FormulaEntrenador.enUso')}</span><span>{i18next.t('sala:FormulaEntrenador.armaTocaParaAtacar')}</span>
                          </div>
                          <div className="flex-1 overflow-y-auto divide-y divide-separador">
                            {[...todasArmas, null].map(w => {
                              const prof = w ? (weaponProfs ? weaponProfs.isWeaponProf(w) : !!w.personaje_weapon_prof) : false
                              const activa = w ? armaElegida?.id_personaje_weapon === w.id_personaje_weapon : !armaElegida
                              return (
                                <div key={w ? w.id_personaje_weapon : 'ninguna'} className="grid grid-cols-[auto_1fr] gap-x-3 items-center px-5 py-2.5">
                                  {w ? (
                                    <button onClick={() => alternarEnUso(w)} aria-label={w.personaje_weapon_in_use ? i18next.t('sala:FormulaEntrenador.desequipar') : i18next.t('sala:FormulaEntrenador.equipar')}
                                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                                        w.personaje_weapon_in_use ? 'bg-acento border-acento' : 'border-separador bg-superficie hover:border-tinte/60'}`}>
                                      {w.personaje_weapon_in_use && <Check size={13} className="text-white" strokeWidth={3} />}
                                    </button>
                                  ) : <span className="w-5" />}
                                  <button onClick={() => elegirArma(w)}
                                    className={`min-w-0 text-left flex items-center gap-2 rounded-lg px-1.5 py-1 -mx-1.5 transition-colors ${activa ? 'bg-tinte/15' : 'hover:bg-relleno'}`}>
                                    <img src={spriteArma(armaFx(w).sprite)} alt="" className="w-6 h-6 shrink-0" />
                                    <span className="min-w-0">
                                      <span className="block font-semibold text-sm truncate">{w ? w.weapon_type_name : i18next.t('sala:FormulaEntrenador.sinArma')}</span>
                                      <span className="block text-[12px] text-texto-2 truncate">
                                        {w ? `${w.weapon_type_dnd_category} · ${w.weapon_type_damage_dice} ${w.weapon_type_damage_type}` : `1 + STR · ${TIPO_GOLPE_SIN_ARMA}`}
                                        {w && <> · <span className={prof ? 'text-ok' : 'text-texto-2'}>{prof ? i18next.t('sala:FormulaEntrenador.proficiente') : i18next.t('sala:FormulaEntrenador.noProficiente')}</span></>}
                                      </span>
                                    </span>
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Munición: solo armas con Ammunition. Opcional: "Otra"
                        no descuenta nada (piedras, lo que haya a mano). */}
                    {onAtaque && usaMunicion(armaElegida) && (
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                        <span className="text-[12px] font-black uppercase tracking-widest text-texto-2">{i18next.t('sala:FormulaEntrenador.municion')}</span>
                        {[...municionesArma, null].map(m => {
                          const clave = m ? m.id_personaje_equipo : 'otra'
                          const activa = municionElegida ? municionElegida.id_personaje_equipo === clave : clave === 'otra'
                          return (
                            <button key={clave} onClick={() => setMunicionSel(clave)}
                              className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[12px] font-bold transition-colors ${
                                activa ? 'bg-tinte/15 ring-1 ring-tinte/60 text-tinte' : 'bg-superficie text-texto hover:bg-relleno-2'}`}>
                              {m?.item_media_sprite && <img src={m.item_media_sprite} alt="" className="w-4 h-4 object-contain" />}
                              {m ? `${m.item_name} ×${m.cantidad}` : i18next.t('sala:FormulaEntrenador.otraNoDescuenta')}
                              {elementoDeProyectil(m) && <span className="text-[12px] font-black uppercase opacity-70">{i18next.t('sala:FormulaEntrenador.tipo', { v: elementoDeProyectil(m) })}</span>}
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {onAtaque && (
                      <div className="mt-3">
                        <ObjetivoSelector objetivos={objetivos} valor={objetivo} onChange={setObjetivo} veto={o => vetoDeAlcance('trainer', o, alcanceDeArma(armaElegida))} />
                      </div>
                    )}

                    {onAtaque && (
                      <button ref={botonAtacar} onClick={() => {
                          autoAtaque.desarmar()
                          const municion = usaMunicion(armaElegida) ? municionElegida : null
                          const datos = { critico, arma: armaElegida, pifia: n20 === 1, objetivo, municion,
                            desglose: { d20: n20, stat: statSel?.key || null, mod: modStat, prof: bonoProf, bono: extra, desventaja: motivoDesventaja } }
                          // La munición gastada sale de la lista de inmediato
                          if (municion) {
                            setMuniciones(ms => ms.map(m => m.id_personaje_equipo === municion.id_personaje_equipo
                              ? { ...m, cantidad: Number(m.cantidad) - 1 } : m).filter(m => Number(m.cantidad) > 0))
                          }
                          const topFormula = verFormula
                          setObjetivo(null)
                          setVerFormula(null)
                          // Como los movimientos: primero el ataque y después, en su
                          // propia ventana, el daño. Una pifia o un arma sin daño
                          // propio (la red) se anuncian directo.
                          if (n20 === 1 || !dadosArmaSel) { onAtaque(total, { ...datos, dano: null }); return }
                          setDanoPend({ total, datos, topFormula, dados: dadosArmaSel, tipo: elementoMunicion || tipoDano || null, elemental: !!elementoMunicion, mod: modStat, statKey: statSel?.key || null })
                        }}
                        disabled={dado === '' || !objetivo || !!bloqueo}
                        title={bloqueo || dado === '' ? (bloqueo || i18next.t('sala:FormulaEntrenador.escribePrimeroElResultado'))
                          : !objetivo ? i18next.t('sala:FormulaEntrenador.eligeAQuienAtacas') : i18next.t('sala:FormulaEntrenador.anunciarElAtaqueA')}
                        className="mt-3 w-full flex items-center justify-center gap-1.5 h-10 rounded-xl
                                   text-xs font-black uppercase tracking-widest text-white transition-colors
                                   bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed">
                        <Sword size={14} /> {' '}{i18next.t('sala:FormulaEntrenador.atacar')}
                      </button>
                    )}

                    {statSel && !eligiendoStat && (
                      <p className="mt-2 text-center text-[12px] text-texto-2 truncate">
                        {statSel.key}
                      </p>
                    )}

                    {/* Modificador crudo del stat (mismo que la pestaña Stats):
                        sin proficiencia de skill, sin bono de tirada de salvación. */}
                    {eligiendoStat && (
                      <div ref={statsRef} className="mt-3 grid grid-cols-3 gap-1 pr-0.5 scroll-mb-4">
                        {(v.stats || []).map(st => (
                          <button key={st.key}
                            onClick={() => { setStatManual(st); setEligiendoStat(false) }}
                            className={`flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 min-w-0 text-left
                                        transition-colors ${
                              statSel?.key === st.key
                                ? 'bg-sky-500/20 ring-1 ring-sky-500/60'
                                : 'bg-superficie hover:bg-relleno-2'}`}>
                            <span className="text-white text-xs font-medium truncate">{st.key}</span>
                            <span className={`text-xs font-black tabular-nums w-7 text-right ${
                              st.mod < 0 ? 'text-tinte' : 'text-white'}`}>
                              {signo(Number(st.mod) || 0)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
