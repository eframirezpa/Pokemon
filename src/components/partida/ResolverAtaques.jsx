import { useEffect, useRef, useState } from 'react'
import i18next from 'i18next'
import { tirarRondas } from '../../lib/estadoMovimiento'
import { useAutoConfirmar } from '../../hooks/useAutoConfirmar'
import { ShieldAlert, Swords, Check, X as Equis } from 'lucide-react'
import { apiFetch } from '../../api'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import BotonDado, { AvisoDesventaja } from '../dados/BotonDado'
import { relacionContra, danoTrasRelacion, etiquetaRelacion } from '../../lib/objetivos'
import { getEffectivenessRows, effectivenessByNames } from '../../lib/typeEffect'
import { statModPokemon } from '../../lib/trainerStats'
import { bonoAcPorClima } from '../../lib/clima'
import { claveCampo } from '../../lib/efectos'
import { fichaDeDetalle, fichaEfectiva } from '../../lib/npcFicha'
import ResolverAliado from './ResolverAliado'
import { leerEstados, estadosInmunes, clavesEstados, esVolatil, enGracia, etiquetaEstado, desventajaSalvacion, alternarEstado } from '../../lib/estados'

const signo = (n) => (n >= 0 ? `+${n}` : `${n}`)

/**
 * Ataques de los jugadores contra lo del DM (plan-xp-y-mesa, etapa 7). Vive en
 * la pantalla del DM, que siempre está abierta en partida: ahí están la AC y
 * la vida de sus Pokémon, que el jugador no ve.
 *
 * - Pokémon con tirada de ataque: se resuelve solo contra su AC.
 * - Pokémon y movimiento con salvación: el DM tira la salvación de su Pokémon.
 * - NPC: igual que un Pokémon, con la AC y las salvaciones de su ficha
 *   (lib/npcFicha.js). No tiene tipos, así que no hay efectividad. Si su ficha
 *   no se pudo leer, el DM confirma a mano si acertó.
 * Si acierta, el daño (con la efectividad de tipo en los movimientos) se resta
 * con el mismo camino que los botones −/+ del DM —salvo con "Daño automático"
 * apagado—, queda la línea en el registro y el jugador recibe un aviso breve.
 *
 *   cola: [{ id, user_id, quien, move, tipoAtaque: 'move'|'arma', moveType, saveAttr,
 *            objetivo: { tipo: 'pokemon'|'npc', uid }, ataque, dificultad, critico, pifia, dano, curacion,
 *            proyectil: { nombre, elemento, efecto, descripcion } | null }]
 *
 * Proyectiles (lib/proyectiles.js): el elemental cambia el tipo del daño del
 * arma (moveType), así que cuenta la efectividad contra el Pokémon. Si el
 * proyectil tiene efecto, al acertar sale un paso más: el DM tira la salvación
 * del objetivo y se aplica lo que toque (daño extra, estado…).
 */
export default function ResolverAtaques({ cola, consumir, pokemons, npcs, danoAuto, onHpPokemon, onHpNpc, anunciar, responder, onEstado = null, clima = null, ponerEfecto = null, combate = true, pedirSalvacion = null, salvacionResultado = null, avisarParty = null }) {
  const [efect, setEfect] = useState(null)
  const [detalles, setDetalles] = useState({})   // id_master_pokemon → detalle (AC, stats)
  // id_master_npc → { ac, saves: { STR: n… } } de su ficha, o { error: true } si no se pudo leer
  const [fichasNpc, setFichasNpc] = useState({})
  const procesando = useRef(null)
  // Ataque acertado que espera el efecto de su proyectil: { a, dano, extra }
  const [efectoPend, setEfectoPend] = useState(null)
  useEffect(() => { getEffectivenessRows().then(setEfect) }, [])

  const actual = cola[0] || null
  const pk = actual?.objetivo?.tipo === 'pokemon' ? pokemons.find(p => String(p.uid) === String(actual.objetivo.uid)) : null
  const npc = actual?.objetivo?.tipo === 'npc' ? npcs.find(n => String(n.uid) === String(actual.objetivo.uid)) : null
  const det = pk ? detalles[pk.master_pokemon_id] : null
  const fichaNpc = npc ? fichasNpc[npc.master_npc_id] : null
  const npcListo = !!fichaNpc && !fichaNpc.error
  const nombreObj = pk ? (pk.hidden ? i18next.t('sala:ResolverAtaques.elPokemon') : pk.name) : npc ? (npc.hidden ? 'alguien' : npc.name) : i18next.t('sala:ResolverAtaques.elObjetivo')

  // Acertó con un proyectil con efecto: antes de cerrar, el paso del efecto.
  // Los efectos solo narrativos (humo, marcas…) van al registro.
  const terminar = (a, acierto, dano, extra = '', opciones = {}) => {
    if (acierto && conEfecto(a)) {
      procesando.current = a.id
      setEfectoPend({ a, dano, extra })
      return
    }
    finalizar(a, acierto, dano, `${extra}${notaProyectil(a, acierto)}`, opciones)
  }
  const conEfecto = (a) => { const ef = a?.proyectil?.efecto; return !!ef && !ef.nota && !!(pk || npc) }
  const notaProyectil = (a, acierto) => (acierto && a.proyectil?.efecto?.nota && a.proyectil?.descripcion
    ? ` · ${a.proyectil.nombre}: ${a.proyectil.descripcion}` : '')

  // Ataque contra un Pokémon que se resuelve solo (sin salvación): null si no aplica
  const resolucionAuto = (a) => {
    // NPC con ficha: su AC decide, sin efectividad de tipo
    if (a && npc && npcListo) {
      if (a.ataque == null && a.dificultad != null) return null   // salvación: la tira el DM
      const { dano } = danoContra(a)
      if (a.ataque == null) return { acierto: true, dano, extra: '' }
      const acierto = !!a.critico || (!a.pifia && a.ataque >= fichaNpc.ac)
      return { acierto, dano, extra: acierto ? (a.critico ? ' ¡crítico!' : '') : (a.pifia ? ' (¡pifia!)' : '') }
    }
    if (!a || !pk || !det || !efect) return null
    if (a.ataque == null && a.dificultad != null) return null   // salvación: la tira el DM
    if (a.ataque == null) return { acierto: true, dano: danoContra(a).dano, extra: '' }
    // Roca en tormenta de arena y Hielo en la nieve: +1 AC
    const porClima = bonoAcPorClima(clima, [pk.type1, pk.type2])
    const acBase = Number(det.personaje_pokemon_ac) || null
    const ac = acBase != null ? acBase + porClima.bono : null
    const acierto = !!a.critico || (!a.pifia && ac != null && a.ataque >= ac)
    const { dano, extra } = danoContra(a)
    const notaAc = porClima.bono && !a.critico && !a.pifia ? ` (${porClima.motivo})` : ''
    return { acierto, dano, extra: acierto ? `${a.critico ? ' ¡crítico!' : ''}${extra}` : (a.pifia ? ' (¡pifia!)' : notaAc) }
  }

  // Estado que causa el movimiento del jugador (lo leyó su pantalla de la
  // descripción, lib/estadoMovimiento.js). Se aplica solo, sin ventana: si el
  // DM no está de acuerdo, lo quita a mano. Devuelve el texto para el registro.
  const estadoDelMovimiento = (a) => {
    const em = a?.estadoMov
    const ent = pk || npc
    if (!em || !ent) return ''
    const nombreE = etiquetaEstado(em.estado).toLowerCase()
    if (!em.auto) return i18next.t('sala:ResolverAtaques.revisaloAMano', { nombreE, motivo: em.motivo })
    // Tirada de ataque Y salvación aparte para el estado: esa salvación no se tiró
    if (a.ataque != null && a.dificultad != null) return i18next.t('sala:ResolverAtaques.pideSuSalvacionAparte', { nombreE })
    const cs = clavesEstados(ent.estados)
    if (pk && estadosInmunes([pk.type1, pk.type2]).includes(em.estado)) return i18next.t('sala:ResolverAtaques.esInmuneAPor', { nombreE })
    if (cs.includes(em.estado)) return i18next.t('sala:ResolverAtaques.yaEstaba', { nombreE })
    if (enGracia(ent.estadosMeta, em.estado, combate)) return i18next.t('sala:ResolverAtaques.seAcabaDeRecuperar', { nombreE })
    const nv = leerEstados(ent.estados).find(e => !esVolatil(e.clave))
    if (!esVolatil(em.estado) && nv) return i18next.t('sala:ResolverAtaques.yaEstaNoPuede', { v: nv.label.toLowerCase(), nombreE })
    // Congelado: DC 10 + la proficiencia de quien lo congela
    const rondas = tirarRondas(em.rondas)
    onEstado?.(pk ? 'pokemon' : 'npc', ent.uid, alternarEstado(cs, em.estado), { dc: 10 + (Number(a.prof) || 2), rondas })
    return ` · queda ${nombreE}${rondas ? i18next.t('sala:AtaqueDm.duraRondas', { dado: em.rondas, count: rondas }) : ''}`
  }

  // Termina un ataque: resta la vida si acertó, registro, aviso al jugador.
  // estado: false cuando el objetivo superó la salvación (no le entra el estado)
  const finalizar = (a, acierto, dano, extra = '', { fuego = a.moveType === 'Fire', estado = true } = {}) => {
    let final = Math.max(0, Math.floor(Number(dano) || 0))
    // Collector nv 9 (Disciplined Strikes): el jugador pidió no debilitarlo
    const hpPk = pk ? Number(pk.hp_current) : NaN
    if (acierto && a.noLetal && pk && hpPk > 0 && final >= hpPk) {
      final = hpPk - 1
      extra = i18next.t('sala:ResolverAtaques.quedaEn1Hp', { extra })
    }
    if (acierto && estado) extra = `${extra}${estadoDelMovimiento(a)}`
    // Movimiento con duración: recordatorio sobre el objetivo
    if (acierto && a.efecto?.rondas && (pk || npc)) {
      const ent0 = pk || npc
      ponerEfecto?.({
        nombre: a.efecto.nombre, descripcion: a.efecto.descripcion || null, rondas: a.efecto.rondas,
        objetivo_clave: claveCampo(ent0.uid), objetivo_nombre: ent0.hidden ? null : ent0.name, origen_nombre: a.quien,
      })
    }
    // Congelado termina si recibe daño de Fuego
    const ent = pk || npc
    if (acierto && final > 0 && fuego && ent && clavesEstados(ent.estados).includes('congelado')) {
      onEstado?.(pk ? 'pokemon' : 'npc', ent.uid, clavesEstados(ent.estados).filter(c => c !== 'congelado'))
      extra = i18next.t('sala:ResolverAtaques.elFuegoLoDescongela', { extra })
    }
    if (acierto && final > 0 && danoAuto) {
      if (pk) onHpPokemon(pk.uid, -final)
      else if (npc) onHpNpc(npc.uid, -final)
    }
    const conDano = acierto && final > 0 ? i18next.t('sala:ResolverAtaques.deDano', { final }) : ''
    anunciar(`Resultado: ${a.quien} ${acierto ? i18next.t('sala:ResolverAtaques.acertoA') : i18next.t('sala:ResolverAtaques.falloContra')} ${nombreObj}${extra}${conDano}`)
    responder({ id: a.id, user_id: a.user_id, acierto,
      texto: acierto ? `¡Acertaste a ${nombreObj}!${final > 0 ? i18next.t('sala:ResolverAtaques.deDano2', { final }) : ''}${extra}` : `Fallaste contra ${nombreObj}${extra}` })
    // procesando se queda con este id (son únicos): aunque la cola tarde un
    // render en soltarlo, no se resuelve dos veces
    procesando.current = a.id
    consumir(a.id)
  }

  // Daño de un movimiento tras la efectividad de tipo; las armas no tienen tipo
  const danoContra = (a) => {
    if (a.dano == null || a.curacion) return { dano: 0, extra: '' }
    // Movimientos, y armas con proyectil elemental (moveType = su tipo)
    if ((a.tipoAtaque !== 'move' && !a.moveType) || !pk || !efect) return { dano: a.dano, extra: '' }
    const rel = relacionContra(effectivenessByNames(efect, pk.type1, pk.type2), a.moveType)
    const et = etiquetaRelacion(rel)
    return { dano: danoTrasRelacion(a.dano, rel), extra: et ? ` (${et})` : '' }
  }

  // Detalle del Pokémon del DM (AC y stats), una vez por Pokémon
  useEffect(() => {
    if (!pk || detalles[pk.master_pokemon_id]) return
    let vigente = true
    apiFetch(`/master/pokemon/${pk.master_pokemon_id}`).then(r => r.json())
      .then(d => { if (vigente) setDetalles(x => ({ ...x, [pk.master_pokemon_id]: d })) }).catch(() => {})
    return () => { vigente = false }
  }, [pk, detalles])

  // Ficha del NPC del DM (AC y salvaciones), una vez por NPC
  useEffect(() => {
    if (!npc || npc.master_npc_id == null || fichasNpc[npc.master_npc_id]) return
    let vigente = true
    const id = npc.master_npc_id
    apiFetch(`/master/npc/${id}`).then(r => (r.ok ? r.json() : Promise.reject(new Error(i18next.t('sala:ResolverAtaques.sinFicha')))))
      .then(d => {
        if (!vigente) return
        const ef = fichaEfectiva(fichaDeDetalle(d))
        setFichasNpc(x => ({ ...x, [id]: { ac: ef.ac, saves: Object.fromEntries(Object.entries(ef.stats).map(([k, v]) => [k.toUpperCase(), v.save])) } }))
      })
      .catch(() => { if (vigente) setFichasNpc(x => ({ ...x, [id]: { error: true } })) })
    return () => { vigente = false }
  }, [npc, fichasNpc])

  // Lo que se resuelve solo: objetivo que ya no está, y ataque contra un Pokémon o un NPC
  useEffect(() => {
    if (!actual || procesando.current === actual.id) return
    if (actual.objetivo?.tipo === 'aliado') return   // fuego amigo: ResolverAliado
    if (!pk && !npc) {
      procesando.current = actual.id
      responder({ id: actual.id, user_id: actual.user_id, acierto: false, texto: i18next.t('sala:ResolverAtaques.elObjetivoYaNo') })
      consumir(actual.id)
      return
    }
    const r = resolucionAuto(actual)
    if (!r) return
    // Acertó con un proyectil con efecto: lo resuelve el DM (se pinta abajo)
    if (r.acierto && conEfecto(actual)) return
    procesando.current = actual.id
    finalizar(actual, r.acierto, r.dano, `${r.extra}${notaProyectil(actual, r.acierto)}`)
  })

  if (!actual) return null

  // Fuego amigo: el área de un jugador alcanzó a un compañero o a su Pokémon
  if (actual.objetivo?.tipo === 'aliado') {
    return <ResolverAliado key={actual.id} a={actual} efect={efect} clima={clima} danoAuto={danoAuto} anunciar={anunciar} responder={responder}
      consumir={consumir} pedirSalvacion={pedirSalvacion} salvacionResultado={salvacionResultado} avisarParty={avisarParty} />
  }

  // Efecto del proyectil (salvación del objetivo y su consecuencia)
  // (del clic del DM, o el acierto automático contra un Pokémon)
  const auto = resolucionAuto(actual)
  const pend = efectoPend && efectoPend.a.id === actual.id ? efectoPend
    : (auto?.acierto && conEfecto(actual) ? { a: actual, dano: auto.dano, extra: auto.extra } : null)
  if (pend) {
    return <EfectoProyectil key={actual.id} pend={pend} pk={pk} npc={npc} det={det} efect={efect} fichaNpc={npcListo ? fichaNpc : null}
      nombreObj={nombreObj} danoAuto={danoAuto} onEstado={onEstado} finalizar={finalizar} combate={combate} />
  }

  // NPC con ficha y movimiento con salvación: la tira el DM con el bono del NPC
  if (npc && npcListo && actual.ataque == null && actual.dificultad != null) {
    const attr = String(actual.saveAttr || '').trim().toUpperCase()
    return <SalvacionDm key={actual.id} a={actual} nombre={npc.name} estados={npc.estados} bono={fichaNpc.saves[attr] ?? 0} nombreObj={nombreObj}
      dano={danoContra(actual)} danoAuto={danoAuto} terminar={terminar} />
  }
  // NPC con ficha: lo demás se resuelve solo (arriba); mientras llega su ficha, se espera
  if (npc && !fichaNpc) return null

  // NPC sin ficha legible: decide el DM
  if (npc && !npcListo) {
    const { dano } = danoContra(actual)
    return (
      <Hoja z="z-[124]" ancho="sm:max-w-sm"
        titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {' '}{i18next.t('sala:ResolverAtaques.acerto')}</span>}>
        <p className="text-[15px]">
          <b>{actual.quien}</b> {' '}{i18next.t('sala:ResolverAtaques.atacoA')}{' '} <b>{npc.name}</b> {' '}{i18next.t('sala:ResolverAtaques.con', { move: actual.move })}
          {actual.ataque != null && <> {' '}{i18next.t('sala:ResolverAtaques.ataque')}{' '} <b className="tabular-nums">{actual.ataque}</b></>}
          {actual.dificultad != null && <> · DC <b className="tabular-nums">{actual.dificultad}</b> ({actual.saveAttr})</>}
          {actual.critico && i18next.t('sala:ResolverAtaques.critico')}
        </p>
        <p className="text-[13px] text-texto-2 mt-1">
          {i18next.t('sala:ResolverAtaques.noSePudoLeer')}{dano > 0 && ` Si acertó, ${danoAuto ? i18next.t('sala:ResolverAtaques.seLeRestan') : i18next.t('sala:ResolverAtaques.seAnuncian')} ${dano} de daño.`}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante="tintado" onClick={() => terminar(actual, false, 0)}><Equis size={16} /> {' '}{i18next.t('sala:ResolverAtaques.fallo')}</Boton>
          <Boton onClick={() => terminar(actual, true, dano)}><Check size={16} /> {' '}{i18next.t('sala:ResolverAtaques.acerto2')}</Boton>
        </div>
      </Hoja>
    )
  }

  // Pokémon con salvación: la tira el DM
  if (pk && det && actual.ataque == null && actual.dificultad != null) {
    const k = String(actual.saveAttr || '').trim().toLowerCase()
    const bono = statModPokemon(det, k) + (det.stats?.[`pokemon_stats_${k}_prof`] ? (Number(det.pokemon_proficient) || 2) : 0)
    return <SalvacionDm key={actual.id} a={actual} nombre={pk.name} estados={pk.estados} bono={bono} nombreObj={nombreObj}
      dano={danoContra(actual)} danoAuto={danoAuto} terminar={terminar} />
  }
  return null
}

// nombre, estados y bono: los del Pokémon o el NPC del DM que tira la salvación
function SalvacionDm({ a, nombre, estados, bono, nombreObj, dano, danoAuto, terminar }) {
  const attr = String(a.saveAttr || '').trim().toUpperCase()
  const desv = desventajaSalvacion(estados, attr)
  const [d20, setD20] = useState('')
  const n = Number(d20)
  const valido = Number.isInteger(n) && n >= 1 && n <= 20
  const total = valido ? n + bono : null
  const supera = total != null ? total >= Number(a.dificultad) : null
  const tirada = valido ? i18next.t('sala:ResolverAtaques.salvacion', { total }) : ''
  const aplicarFallo = () => terminar(a, true, dano.dano, `${tirada}${dano.extra}`)
  // Con el dado de la app, si la falla se aplica solo; si la supera decide el DM
  const auto = useAutoConfirmar(supera === false, aplicarFallo, 1100)
  return (
    <Hoja z="z-[124]" ancho="sm:max-w-sm"
      titulo={<span className="flex items-center gap-2"><ShieldAlert size={18} className="text-aviso" /> {' '}{i18next.t('sala:ResolverAtaques.salvacionDe', { nombre })}</span>}>
      <p className="text-[15px]">
        <b>{a.quien}</b> {' '}{i18next.t('sala:ResolverAtaques.uso')}{' '} <b>{a.move}</b>{i18next.t('sala:ResolverAtaques.tiraSalvacionDe', { nombre })}{' '} <b>{attr}</b> {' '}{i18next.t('sala:ResolverAtaques.contra')}{' '} <b>DC {a.dificultad}</b>.
      </p>
      <AvisoDesventaja motivo={desv} className="mt-3" />
      <div className="mt-4 flex items-center justify-center gap-2">
        <input type="number" min={1} max={20} inputMode="numeric" value={d20} placeholder="1d20"
          onChange={e => { auto.desarmar(); setD20(e.target.value) }} aria-label={i18next.t('sala:ResolverAtaques.resultadoDelD20')}
          className="w-20 h-12 rounded-xl bg-relleno text-center text-[22px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        <BotonDado notacion="1d20" etiqueta={i18next.t('sala:ResolverAtaques.salvacionDe2', { attr })} usar="dado" onResultado={v => { setD20(String(v)); auto.armar() }} className="!w-12 !h-12 !rounded-xl"
          modo={desv ? 'desventaja' : null} motivo={desv} />
        <span className="text-[22px] font-bold tabular-nums text-texto-2">{signo(bono)}</span>
      </div>
      {supera != null && (
        <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold text-center ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
          {total}: {supera ? i18next.t('sala:ResolverAtaques.laSupero') : i18next.t('sala:ResolverAtaques.laFallo')}
        </p>
      )}
      {supera === false && (
        <div className="mt-3">
          <Boton tamano="lg" onClick={aplicarFallo}>
            {dano.dano > 0 ? `${danoAuto ? i18next.t('sala:ResolverAtaques.aplicar') : i18next.t('sala:ResolverAtaques.anunciar')} ${dano.dano} de daño` : i18next.t('sala:ResolverAtaques.aplicarElEfecto')}
          </Boton>
        </div>
      )}
      {supera === true && (
        <div className="mt-3">
          <p className="text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 mb-1.5">{i18next.t('sala:ResolverAtaques.laSuperoQueLe')}</p>
          <div className="grid grid-cols-3 gap-2">
            <Boton variante="tintado" onClick={() => terminar(a, true, dano.dano, `${tirada}${dano.extra}`, { estado: false })}>{i18next.t('sala:ResolverAtaques.completo')}</Boton>
            <Boton variante="tintado" onClick={() => terminar(a, true, Math.floor(dano.dano / 2), `${tirada} · mitad`, { estado: false })}>{i18next.t('sala:ResolverAtaques.mitad')}</Boton>
            <Boton variante="tintado" onClick={() => terminar(a, false, 0, tirada)}>{i18next.t('sala:ResolverAtaques.nada')}</Boton>
          </div>
        </div>
      )}
      <p className="sr-only">{nombreObj}</p>
    </Hoja>
  )
}

/**
 * Paso del efecto de un proyectil que acertó. El objetivo (Pokémon o NPC del
 * DM) tira su salvación; según el resultado:
 *   - daño extra (Explosive: 2d8 de Fuego, mitad si salva, con su efectividad)
 *   - estado (Poison Darts: Envenenado si falla), salvo inmunidad por tipo o
 *     si ya tiene otro estado (solo uno a la vez)
 *   - curar estado (Antidote Darts: quita Envenenado si salva)
 *   - texto para el registro (somnoliento, velocidad −10…)
 * Lo de área (las criaturas cerca) lo resuelve el DM a mano: se recuerda.
 */
function EfectoProyectil({ pend, pk, npc, det, efect, fichaNpc = null, nombreObj, danoAuto, onEstado, finalizar, combate }) {
  const { a, dano: danoBase, extra: extraBase } = pend
  const ef = a.proyectil.efecto
  const attr = ef.salvacion
  const k = attr.toLowerCase()
  // El bono sale de la ficha (Pokémon o NPC); solo si la del NPC no se pudo leer lo escribe el DM
  const bonoPk = pk && det ? statModPokemon(det, k) + (det.stats?.[`pokemon_stats_${k}_prof`] ? (Number(det.pokemon_proficient) || 2) : 0)
    : fichaNpc ? (fichaNpc.saves[String(attr).toUpperCase()] ?? 0) : null
  const [bonoNpc, setBonoNpc] = useState('0')
  const bono = bonoPk ?? (Number(bonoNpc) || 0)
  const [d20, setD20] = useState('')
  const [extraDados, setExtraDados] = useState('')
  const n = Number(d20)
  const valido = Number.isInteger(n) && n >= 1 && n <= 20
  const total = valido ? n + bono : null
  const supera = total != null ? total >= ef.dc : null

  // Daño extra (Explosive): 2d8 entre 2 y 16, mitad si salva, efectividad de su tipo
  const xd = Number(extraDados)
  const extraValido = !ef.dano || (Number.isInteger(xd) && xd >= 2 && xd <= 16)
  let danoExtra = 0, relTexto = ''
  if (ef.dano && extraValido && supera != null) {
    danoExtra = supera && ef.mitad ? Math.floor(xd / 2) : xd
    if (pk && efect) {
      const rel = relacionContra(effectivenessByNames(efect, pk.type1, pk.type2), ef.tipoDano)
      danoExtra = danoTrasRelacion(danoExtra, rel)
      const et = etiquetaRelacion(rel)
      if (et) relTexto = ` (${et})`
    }
  }

  // Estado: inmunidad por tipo y un estado a la vez
  const tipo = pk ? 'pokemon' : 'npc'
  const ent = pk || npc
  // Solo uno no volátil a la vez; el volátil (confuso…) no estorba
  const clavesEnt = clavesEstados(ent?.estados)
  const actualEstado = leerEstados(ent?.estados).find(e => !esVolatil(e.clave)) || null
  const etiquetaDe = etiquetaEstado
  const inmune = ef.estado && pk ? estadosInmunes([pk.type1, pk.type2]).includes(ef.estado) : false
  const gracia = ef.estado ? enGracia(ent?.estadosMeta, ef.estado, combate) : false
  // Desventaja en la salvación por sus estados
  const desv = desventajaSalvacion(clavesEnt, attr)

  const aplicar = () => {
    const partes = [` · ${a.proyectil.nombre}: salvación de ${attr} ${total} contra DC ${ef.dc} (${supera ? i18next.t('sala:ResolverAtaques.laSupero') : i18next.t('sala:ResolverAtaques.laFallo')})`]
    if (ef.dano) partes.push(`${danoExtra} de daño de ${ef.tipoDano}${supera && ef.mitad ? ' (mitad)' : ''}${relTexto}`)
    if (ef.estado && !supera) {
      if (inmune) partes.push(i18next.t('sala:ResolverAtaques.esInmuneAPor2', { v: etiquetaDe(ef.estado).toLowerCase() }))
      else if (gracia) partes.push(i18next.t('sala:ResolverAtaques.seAcabaDeRecuperar2', { v: etiquetaDe(ef.estado).toLowerCase() }))
      else if (actualEstado && actualEstado.clave !== ef.estado) partes.push(i18next.t('sala:ResolverAtaques.yaEstaNoPuede2', { v: actualEstado.label.toLowerCase(), v2: etiquetaDe(ef.estado).toLowerCase() }))
      else if (!actualEstado) { onEstado?.(tipo, ent.uid, [...clavesEnt, ef.estado]); partes.push(`queda ${etiquetaDe(ef.estado).toLowerCase()}`) }
    }
    if (ef.curaEstado && supera && actualEstado?.clave === ef.curaEstado) {
      onEstado?.(tipo, ent.uid, clavesEnt.filter(c => c !== ef.curaEstado))
      partes.push(ef.supera)
    }
    if (ef.falla && !ef.estado && !supera) partes.push(ef.falla)
    if (ef.area) partes.push(i18next.t('sala:ResolverAtaques.tambienAfectaALo', { area: ef.area }))
    finalizar(a, true, (Number(danoBase) || 0) + danoExtra, `${extraBase}${partes.join(' · ')}`,
      { fuego: a.moveType === 'Fire' || (ef.tipoDano === 'Fire' && danoExtra > 0) })
  }

  const puedeAplicar = !(supera == null || !extraValido || (ef.dano && extraDados === ''))
  // Con el dado de la app se aplica solo cuando ya están todas las tiradas
  const auto = useAutoConfirmar(puedeAplicar, aplicar, 1100)

  return (
    <Hoja z="z-[124]" ancho="sm:max-w-sm"
      titulo={<span className="flex items-center gap-2"><ShieldAlert size={18} className="text-aviso" /> {a.proyectil.nombre}</span>}>
      <p className="text-[15px]">
        <b>{a.quien}</b> {' '}{i18next.t('sala:ResolverAtaques.acertoA')}{' '} <b>{nombreObj}</b>{Number(danoBase) > 0 && <> {' '}{i18next.t('sala:ResolverAtaques.deDano3', { danoBase })}</>}{i18next.t('sala:ResolverAtaques.elProyectilPideSalvacion')}{' '} <b>{attr}</b> {' '}{i18next.t('sala:ResolverAtaques.contra')}{' '} <b>DC {ef.dc}</b>.
      </p>
      {ef.area && <p className="text-[12px] text-texto-2 mt-1">{i18next.t('sala:ResolverAtaques.tambienAfectaAEso', { area: ef.area })}</p>}
      <AvisoDesventaja motivo={desv} className="mt-3" />
      <div className="mt-4 flex items-center justify-center gap-2">
        <input type="number" min={1} max={20} inputMode="numeric" value={d20} placeholder="1d20"
          onChange={e => { auto.desarmar(); setD20(e.target.value) }} aria-label={i18next.t('sala:ResolverAtaques.resultadoDelD20')}
          className="w-20 h-12 rounded-xl bg-relleno text-center text-[22px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        <BotonDado notacion="1d20" etiqueta={i18next.t('sala:ResolverAtaques.salvacionDe2', { attr })} usar="dado" onResultado={v => { setD20(String(v)); auto.armar() }} className="!w-12 !h-12 !rounded-xl"
          modo={desv ? 'desventaja' : null} motivo={desv} />
        {bonoPk != null
          ? <span className="text-[22px] font-bold tabular-nums text-texto-2">{signo(bono)}</span>
          : <input type="number" value={bonoNpc} onChange={e => setBonoNpc(e.target.value)} aria-label={i18next.t('sala:ResolverAtaques.bonoDeSalvacionDel')}
              title={i18next.t('sala:ResolverAtaques.bonoDeSalvacionDel')}
              className="w-16 h-12 rounded-xl bg-relleno text-center text-[18px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />}
      </div>
      {supera != null && (
        <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold text-center ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
          {total}: {supera ? i18next.t('sala:ResolverAtaques.laSupero') : i18next.t('sala:ResolverAtaques.laFallo')}
        </p>
      )}
      {ef.dano && supera != null && (
        <div className="mt-3">
          <p className="text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 mb-1.5 text-center">
            {i18next.t('sala:ResolverAtaques.danoDe', { tipoDano: ef.tipoDano, dano: ef.dano })}{supera && ef.mitad ? i18next.t('sala:ResolverAtaques.mitad2') : ''}
          </p>
          <div className="flex items-center justify-center gap-2">
            <input type="number" min={2} max={16} inputMode="numeric" value={extraDados} placeholder={ef.dano}
              onChange={e => { auto.desarmar(); setExtraDados(e.target.value) }} aria-label={i18next.t('sala:ResolverAtaques.danoDe2', { tipoDano: ef.tipoDano })}
              className="w-20 h-12 rounded-xl bg-relleno text-center text-[22px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
            <BotonDado notacion={ef.dano} etiqueta={i18next.t('sala:ResolverAtaques.danoDe2', { tipoDano: ef.tipoDano })} usar="dado" onResultado={v => { setExtraDados(String(v)); auto.armar() }} className="!w-12 !h-12 !rounded-xl" />
            <span className="text-[22px] font-bold tabular-nums text-peligro">= {extraValido && extraDados !== '' ? danoExtra : '—'}</span>
          </div>
          {relTexto && <p className="text-center text-[12px] text-texto-2 mt-1">{relTexto.replace(/[()]/g, '')}</p>}
        </div>
      )}
      {supera === false && ef.estado && (
        <p className="mt-3 text-[13px] text-texto-2 text-center">
          {inmune ? i18next.t('sala:ResolverAtaques.esInmuneAPor3', { v: etiquetaDe(ef.estado).toLowerCase() })
            : gracia ? i18next.t('sala:ResolverAtaques.seAcabaDeRecuperar3')
            : actualEstado && actualEstado.clave !== ef.estado ? i18next.t('sala:ResolverAtaques.yaEstaSoloPuede', { v: actualEstado.label.toLowerCase() })
            : i18next.t('sala:ResolverAtaques.queda', { v: etiquetaDe(ef.estado).toLowerCase() })}
        </p>
      )}
      {supera === false && ef.falla && !ef.estado && <p className="mt-3 text-[13px] text-texto-2 text-center">{i18next.t('sala:ResolverAtaques.siFalla', { falla: ef.falla })}</p>}
      {supera === true && ef.curaEstado && (
        <p className="mt-3 text-[13px] text-texto-2 text-center">
          {actualEstado?.clave === ef.curaEstado ? i18next.t('sala:ResolverAtaques.seLeQuita', { v: actualEstado.label.toLowerCase() }) : i18next.t('sala:ResolverAtaques.noTeniaEseEstado')}
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Boton variante="tintado" onClick={() => finalizar(a, true, danoBase, i18next.t('sala:ResolverAtaques.efectoSinResolver', { extraBase, nombre: a.proyectil.nombre }))}>
          {i18next.t('sala:ResolverAtaques.omitirEfecto')}
        </Boton>
        <Boton disabled={!puedeAplicar} onClick={aplicar}>
          {danoAuto ? i18next.t('sala:ResolverAtaques.aplicar') : i18next.t('sala:ResolverAtaques.anunciar')}
        </Boton>
      </div>
    </Hoja>
  )
}
