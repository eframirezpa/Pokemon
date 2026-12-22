import { useEffect, useRef, useState } from 'react'
import AvisoVarios from './AvisoVarios'
import i18next from 'i18next'
import { Crosshair, Megaphone, Shield, Check, X as Equis } from 'lucide-react'
import { apiFetch } from '../../api'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import FormulaAtaqueModal from '../FormulaAtaqueModal'
import DanoMoveModal from '../DanoMoveModal'
import { tieneDano, esCuracion } from '../../lib/danoMove'
import { relacionContra, danoTrasRelacion, etiquetaRelacion, cuentaRelacion, aplicaStab, conResistenciaExtra } from '../../lib/objetivos'
import { effectivenessByNames } from '../../lib/typeEffect'
import { statModPokemon } from '../../lib/trainerStats'
import { useObjetivosDm } from '../../hooks/useObjetivosDm'
import { useTocarFicha } from '../../hooks/useTocarFicha'
import ListaObjetivosDm from './ListaObjetivosDm'
import LoteArea from './LoteArea'
import { loteDe, modDelPower } from '../../lib/loteArea'
import { apuntarArea, desventajaDeCobertura, enAreaApuntada, esObjetivoDe, leerAlcance, objetivosDeMovimiento, rangoDe, vetoDeAlcance, rematarArea, rematarVarios, enTablero, hayTablero } from '../../lib/alcance'
import { clavesEstados, cambiarEstados, desventajaAtaque, desventajaSalvacion, danoMenorDeDos, alternarEstado, esVolatil, enGracia, estadosInmunes, etiquetaEstado, leerEstados, ESTADOS } from '../../lib/estados'
import { estadoDeMovimiento, tirarRondas } from '../../lib/estadoMovimiento'
import { ajusteDanoClima } from '../../lib/clima'
import { detalleDm } from '../../lib/desglose'
import { rondasDeDuracion, clavePokemon, clavePersonaje, claveCampo } from '../../lib/efectos'

const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha']
// Id de cada salvación pedida: su respuesta trae el mismo
const nuevoIdSalvacion = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

/**
 * Ataque de un Pokémon del DM contra un jugador (plan-xp-y-mesa, etapa 5).
 *
 * El DM tira con los dados de la app, igual que los jugadores (las mismas
 * ventanas de fórmula y de daño). La app compara con la AC del objetivo, resta
 * la vida si acierta (salvo con "Daño automático" apagado: entonces solo se
 * anuncia) y lo deja en el chat. Con tirada de salvación, el DM
 * marca el resultado y, si la superó, elige daño completo, mitad o nada.
 *
 *   atacante: entrada del campo (PartidaRoom): { master_pokemon_id, name, hidden, sprite, talla, type1, type2, level }
 *   move:     el movimiento completo (de /master/pokemon/:id)
 */
export default function AtaqueDm({ partidaId, atacante, move, presentes = [], invocados = {}, onAnunciar, onAplicado, onCerrar: alCerrar,
                                   sendSalvacionPedida = null, salvacionResultado = null, restarVida = true,
                                   clima = null, ponerEfecto = null, onDeshacer = null, combate = true, oportunidad = null,
                                   salvacionesRecibidas = null, pokemonsCampo = [], npcsCampo = [], onHpPokemon = null, onHpNpc = null }) {
  const [paso, setPaso] = useState('objetivo')   // objetivo · formula · salvacion · dano · listo
  const [datosAtacante, setDatosAtacante] = useState(null)
  const { listo, efectividades, objetivos, cargarObjetivo } = useObjetivosDm({ partidaId, presentes, invocados, clima })
  const [objetivo, setObjetivo] = useState(null) // { tipo, nombre, ac, hp, hpMax, tipos, saves, ruta, ... }
  const [cargando, setCargando] = useState(false)
  const [tirada, setTirada] = useState(null)     // { ataque, dificultad, critico, power, pifia }
  const [salvacion, setSalvacion] = useState(null) // 'fallo' | 'completo' | 'mitad' | 'nada'
  const [idSalvacion, setIdSalvacion] = useState(null) // la pedida al jugador; su respuesta trae el mismo id
  // Movimiento de área con el mapa puesto: primero se apunta en el tablero (lo ven todos) y de ahí sale a quién cubre
  const [areaDm, setAreaDm] = useState(null)       // { cubiertos: [claves], nombres }
  const [apuntando, setApuntando] = useState(false)
  // Movimiento de área: al cerrar, si llegó a usarse, la ráfaga por toda el área (aunque no cubriera a nadie)
  const usado = useRef(false)
  // «Hasta N criaturas» con el atacante en el mapa: los tiros salen juntos al acabar, uno a cada golpeado
  const golpeados = useRef([])
  // Con qué se lanzó (DC, «Move», nivel, STAB): si deja zona, con eso se resuelve después lo que haga
  const datosZona = useRef(null)
  const variosEnMapa = !oportunidad && objetivosDeMovimiento(move)?.tipo === 'varios' && enTablero({ campo: atacante.uid })
  const onCerrar = () => {
    if (areaDm && usado.current) rematarArea(move.move_type, { move, quien: atacante.hidden ? null : atacante.name, datos: datosZona.current })
    else if (variosEnMapa && golpeados.current.length) rematarVarios({ campo: atacante.uid }, golpeados.current, move.move_type)
    alCerrar?.()
  }
  const apuntado = useRef(false)
  useEffect(() => {
    if (apuntado.current) return
    apuntado.current = true
    if (oportunidad) return
    const espera = apuntarArea({ campo: atacante.uid }, objetivosDeMovimiento(move), move.move_name)
    if (!espera) return
    setApuntando(true)
    // «Sin mapa»: sigue con la lista de siempre, sin área apuntada
    espera.then(r => { if (!r) return onCerrar(); if (!r.sinMapa) setAreaDm(r); setApuntando(false) })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, al abrir
  }, [])

  useEffect(() => {
    let vigente = true
    apiFetch(`/master/pokemon/${atacante.master_pokemon_id}`).then(r => r.json()).then(d => { if (vigente) setDatosAtacante(d) }).catch(() => {})
    return () => { vigente = false }
  }, [atacante.master_pokemon_id])

  const nombreAtacante = atacante.hidden ? i18next.t('sala:AtaqueDm.elPokemon') : atacante.name
  const stats = datosAtacante ? STATS.map(k => ({
    key: k.toUpperCase(), mod: statModPokemon(datosAtacante, k), prof: !!datosAtacante.stats?.[`pokemon_stats_${k}_prof`],
  })) : []
  const prof = Number(datosAtacante?.pokemon_proficient) || 2
  const stab = aplicaStab(move.move_type, [atacante.type1, atacante.type2].filter(Boolean)) ? (Number(datosAtacante?.personaje_pokemon_stab) || 0) : 0

  // Movimiento a varios objetivos (lib/alcance.js): se resuelven uno por uno, cada cual con su tirada y su daño.
  // Al acabar con uno se vuelve a la lista, hasta que no quede a quién o el DM la cierre.
  const multi = oportunidad ? null : objetivosDeMovimiento(move)
  const claveObjetivo = (o) => `${o.tipo}:${o.id_personaje_pokemon ?? o.id_personaje}`
  const [resueltos, setResueltos] = useState([])   // claves de los ya atacados
  // Salvación en lote: los de la party y lo del propio DM (fuego amigo) que quedaron dentro del área
  const [unoPorUno, setUnoPorUno] = useState(false)
  const [lote, setLote] = useState(null)           // { dc, power } tras la fórmula
  const partyEnArea = areaDm ? objetivos.filter(o => enAreaApuntada(o, areaDm.cubiertos)) : []
  const campoEnArea = areaDm ? [...pokemonsCampo.map(ent => ({ ent, esNpc: false })), ...npcsCampo.map(ent => ({ ent, esNpc: true }))]
    .filter(x => String(x.ent.uid) !== String(atacante.uid) && !x.ent.inBall && areaDm.cubiertos.includes(claveCampo(x.ent.uid))) : []
  const loteInfo = areaDm && !unoPorUno ? loteDe(move, atacante.level) : null
  // (ya empezado no se sale del lote aunque alguien se desconecte)
  const enLote = !!loteInfo && (!!lote || campoEnArea.length >= 1 || partyEnArea.length >= 2)
  const [avisado, setAvisado] = useState(false)
  const dcZona = lote?.dc ?? tirada?.dificultad ?? null
  const modZona = datosAtacante ? modDelPower(move, stats, lote?.power ?? tirada?.power ?? null) : null
  useEffect(() => { datosZona.current = { dc: dcZona, mod: modZona, nivel: atacante.level ?? null, stab } }, [dcZona, modZona, atacante.level, stab])
  const yaResuelto = (o) => multi?.tipo === 'area' && resueltos.includes(claveObjetivo(o))
  // Por qué a ese no se le puede atacar (queda apagado en la lista, con el motivo)
  const vetoDe = (o) => (oportunidad ? (esObjetivoDe(o, oportunidad) ? null : i18next.t('sala:AtaqueDm.soloQuienSeAleja')) : null)
    || (yaResuelto(o) ? i18next.t('sala:AtaqueDm.yaAtacado') : null)
    || (areaDm && !enAreaApuntada(o, areaDm.cubiertos) ? i18next.t('sala:AtaqueDm.fueraDelArea') : null)
    // Apuntada en el mapa, el área ya dice a quién cubre: la distancia al atacante no cuenta
    || (oportunidad || areaDm ? null : vetoDeAlcance({ campo: atacante.uid }, o, leerAlcance(rangoDe(move))))
  const terminar = () => {
    if (objetivo) golpeados.current.push(objetivo.tipo === 'pokemon' ? clavePokemon(objetivo.id_personaje_pokemon) : clavePersonaje(objetivo.id_personaje))
    if (!multi || !objetivo) return onCerrar()
    const hechos = [...resueltos, claveObjetivo(objetivo)]
    const quedan = multi.tipo === 'varios' ? hechos.length < multi.max
      : objetivos.some(o => !hechos.includes(claveObjetivo(o)) && (!areaDm || enAreaApuntada(o, areaDm.cubiertos)))
    if (!quedan) return onCerrar()
    setResueltos(hechos)
    setObjetivo(null); setTirada(null); setSalvacion(null); setIdSalvacion(null); setSalvEstado(false)
    setPaso('objetivo')
  }

  // AC, tipos y salvaciones del objetivo elegido: de su ficha (useObjetivosDm)
  const elegir = async (o) => {
    setCargando(true)
    try {
      setObjetivo(await cargarObjetivo(o))
      setPaso('formula')
    } catch { /* sin ficha no se puede seguir: queda en el selector */ } finally { setCargando(false) }
  }
  // Con la lista abierta, tocar la ficha en el mapa también lo elige
  useTocarFicha((ficha) => {
    if (!document.querySelector('[data-lista-objetivos]')) return false
    const o = objetivos.find(x => esObjetivoDe(x, ficha))
    if (!o) return false
    if (!cargando && datosAtacante && !vetoDe(o)) elegir(o)
    return true
  }, paso === 'objetivo')
  // Ataque de oportunidad (desde el mapa): el objetivo ya viene dado —quien se alejó— y no se mide el alcance,
  // porque ya se movió. Si no se le encuentra, queda el selector de siempre.
  const deOportunidad = oportunidad ? objetivos.find(o => esObjetivoDe(o, oportunidad)) : null
  const yaElegido = useRef(false)
  useEffect(() => {
    if (!deOportunidad || !datosAtacante || yaElegido.current) return
    yaElegido.current = true
    elegir(deOportunidad)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, cuando ya se le puede leer la ficha
  }, [deOportunidad, datosAtacante])

  const relacion = objetivo?.tipo === 'pokemon' && efectividades
    ? relacionContra(conResistenciaExtra(effectivenessByNames(efectividades, objetivo.tipos[0], objetivo.tipos[1]),
        objetivo.resistenciaRuta), move.move_type)
    : 'neutral'
  const contra = objetivo ? (objetivo.tipo === 'pokemon' ? `${objetivo.nombre} (de ${objetivo.dueno})` : objetivo.nombre) : null

  // ¿La tirada fue de ataque (contra AC) o solo de salvación?
  const tieneAtaque = tirada?.ataque != null

  // Desglose de las tiradas de este ataque: sale una vez, en la siguiente línea
  const desgloseRef = useRef({})
  const sacarDetalle = () => { const d = detalleDm(desgloseRef.current); desgloseRef.current = {}; return d || null }

  const anunciar = (texto, extra = {}) => { usado.current = true; return onAnunciar?.(texto, {
    pokemonName: atacante.name, moveName: move.move_name, type: move.move_type, hidden: !!atacante.hidden, enArea: !!areaDm || variosEnMapa,
    sprite: atacante.sprite, talla: atacante.talla, objetivo: contra,
    // De quién a quién va (animación con dirección en la sala de los jugadores)
    origenClave: claveCampo(atacante.uid),
    objetivoClave: objetivo ? (objetivo.tipo === 'trainer' ? clavePersonaje(objetivo.id_personaje) : clavePokemon(objetivo.id_personaje_pokemon)) : null,
    relacion: extra.dano > 0 ? relacion : null,
    ...extra,
  }, sacarDetalle()) }

  // ── Estado que causa el movimiento (lib/estadoMovimiento.js) ──
  // Directo: al acertar (solo ataque) o al fallar la salvación (solo salvación).
  // Con ataque y salvación: al acertar se pide la salvación para el efecto.
  const estadoMov = estadoDeMovimiento(move)
  const modoEstado = (acerto, salv) => {
    if (!estadoMov) return null
    if (tieneAtaque) {
      if (!acerto) return null
      return move.move_save_attribute && tirada?.dificultad != null ? 'salvacion' : 'directo'
    }
    return salv === 'fallo' || salv === 'completo' ? 'directo' : null
  }
  // Le pone el estado al objetivo (o explica por qué no) y devuelve el texto para el registro
  const ponerEstado = async (obj = objetivo) => {
    if (!estadoMov) return ''
    const e = ESTADOS.find(x => x.clave === estadoMov.estado)
    const nombreE = etiquetaEstado(estadoMov.estado).toLowerCase()
    if (!estadoMov.auto) return i18next.t('sala:AtaqueDm.revisaloAMano', { nombreE, motivo: estadoMov.motivo })
    const cs = clavesEstados(obj.estados)
    if (estadosInmunes(obj.tipos || []).includes(estadoMov.estado)) return i18next.t('sala:AtaqueDm.esInmuneAPor', { nombreE })
    if (cs.includes(estadoMov.estado)) return i18next.t('sala:AtaqueDm.yaEstaba', { nombreE })
    if (enGracia(obj.estadosMeta, estadoMov.estado, combate)) return i18next.t('sala:AtaqueDm.seAcabaDeRecuperar', { nombreE })
    const nvActual = leerEstados(obj.estados).find(x => !esVolatil(x.clave))
    if (!esVolatil(estadoMov.estado) && nvActual) return i18next.t('sala:AtaqueDm.yaEstaNoPuede', { v: nvActual.label.toLowerCase(), nombreE })
    // Congelado: DC 10 + la proficiencia de quien lo congela
    // Retroceso con duración escrita en el movimiento («for 1d4 rounds»): se tira aquí
    const rondas = tirarRondas(estadoMov.rondas)
    const r = cambiarEstados({ claves: cs, meta: obj.estadosMeta }, alternarEstado(cs, estadoMov.estado), { dc: 10 + prof, combate, rondas })
    const url = obj.tipo === 'trainer'
      ? `/personaje/${obj.id_personaje}/estados`
      : `/personaje/${obj.id_personaje}/pokemon/${obj.id_personaje_pokemon}/estados`
    const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) }).then(x => x.ok).catch(() => false)
    if (!ok) return i18next.t('sala:AtaqueDm.noSePudoPoner', { nombreE })
    return ` · queda ${nombreE} ${e?.icono || ''}${rondas ? i18next.t('sala:AtaqueDm.duraRondas', { dado: estadoMov.rondas, count: rondas }) : ''}${estadoMov.estado === 'congelado' ? i18next.t('sala:AtaqueDm.dcParaLiberarse', { v: 10 + prof }) : ''}`
  }
  const [salvEstado, setSalvEstado] = useState(false) // pidiendo la salvación del efecto

  // Movimiento con duración ("1 minute"…): queda un recordatorio sobre el
  // objetivo con las rondas que le faltan. No cambia números.
  const recordarEfecto = (obj = objetivo) => {
    const rondas = rondasDeDuracion(move.move_duration)
    if (!rondas || !obj || !ponerEfecto) return
    ponerEfecto({
      nombre: move.move_name, descripcion: move.move_description || null, rondas,
      objetivo_clave: obj.tipo === 'trainer' ? clavePersonaje(obj.id_personaje) : clavePokemon(obj.id_personaje_pokemon),
      objetivo_nombre: obj.nombre, origen_nombre: nombreAtacante,
    })
  }

  // Resta la vida del objetivo y avisa a la mesa. modo: lo que pasa con el estado
  const aplicar = async (dano, detalle, modo = null) => {
    const cur = Number(objetivo.hp) || 0
    const nuevo = Math.max(0, cur - dano)
    const url = objetivo.tipo === 'trainer'
      ? `/personaje/${objetivo.id_personaje}/combate`
      : `/personaje/${objetivo.id_personaje}/pokemon/${objetivo.id_personaje_pokemon}/combate`
    // Con "Daño automático" apagado se anuncia igual, pero la vida no se toca
    if (restarVida && dano > 0) {
      const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: -dano }) }).then(r => r.ok).catch(() => false)
      if (ok) onDeshacer?.({ texto: i18next.t('sala:AtaqueDm.deDanoDeA', { dano, move_name: move.move_name, contra }), url, dano })
    }
    recordarEfecto()
    // Congelado termina si recibe daño de Fuego
    let deshielo = ''
    if (dano > 0 && move.move_type === 'Fire' && clavesEstados(objetivo.estados).includes('congelado')) {
      const r = cambiarEstados({ claves: objetivo.estados, meta: objetivo.estadosMeta }, clavesEstados(objetivo.estados).filter(c => c !== 'congelado'), { combate })
      const urlEst = objetivo.tipo === 'trainer'
        ? `/personaje/${objetivo.id_personaje}/estados`
        : `/personaje/${objetivo.id_personaje}/pokemon/${objetivo.id_personaje_pokemon}/estados`
      await apiFetch(urlEst, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) }).catch(() => {})
      deshielo = i18next.t('sala:AtaqueDm.elFuegoLoDescongela')
    }
    const estadoTxt = modo === 'directo' ? await ponerEstado() : ''
    const textoDano = (dano <= 0 ? i18next.t('sala:AtaqueDm.sinDano') : restarVida ? i18next.t('sala:AtaqueDm.deDanoVida', { dano, cur, nuevo }) : i18next.t('sala:AtaqueDm.deDano', { dano })) + deshielo + estadoTxt
    anunciar(i18next.t('sala:AtaqueDm.usoContra', { nombreAtacante, move_name: move.move_name, contra, detalle, textoDano }),
      { dano, critico: !!tirada?.critico })
    onAplicado?.()
    if (modo === 'salvacion') { pedirSalvacion(tirada.dificultad); setSalvEstado(true); setPaso('salvEstado'); return }
    terminar()
  }

  // Sin daño: solo el estado (o la salvación para él) y la línea del registro
  // dc: el de la tirada recién hecha (el estado `tirada` todavía no se actualizó)
  const soloEfecto = async (texto, modo, extra = {}, dc = tirada?.dificultad) => {
    if (modo === 'salvacion') {
      anunciar(texto, extra)
      pedirSalvacion(dc); setSalvEstado(true); setPaso('salvEstado'); return
    }
    const estadoTxt = modo === 'directo' ? await ponerEstado() : ''
    recordarEfecto()
    anunciar(`${texto}${estadoTxt}`, extra)
    if (estadoTxt) onAplicado?.()
    terminar()
  }

  // Tras la fórmula: con ataque se compara con la AC; con salvación, el DM marca el resultado
  const trasFormula = (ataque, dificultad, critico, power, pifia, desglose) => {
    desgloseRef.current = { ataque: ataque != null ? { total: ataque, desglose } : null }
    const t = { ataque, dificultad, critico, power, pifia }
    setTirada(t)
    if (ataque != null) {
      // Sin AC en su ficha (personaje sin armadura ni AC guardada): decide el DM
      if (objetivo.ac == null && !critico && !pifia) { setPaso('acierto'); return }
      seguirConAcierto(t, critico || (!pifia && ataque >= objetivo.ac))
      return
    }
    if (dificultad != null) { pedirSalvacion(dificultad); setPaso('salvacion'); return }
    anunciar(i18next.t('sala:AtaqueDm.usoContra2', { nombreAtacante, move_name: move.move_name, contra }))
    terminar()
  }

  // La salvación se le pide al jugador dueño del objetivo, con el bono ya
  // calculado de su ficha (modificador + proficiencia si es competente)
  const atributoSalv = String(move.move_save_attribute || '').trim().toUpperCase()
  const bonoSalv = (() => {
    const sv = (objetivo?.saves || []).find(x => x.key === atributoSalv)
    return sv ? (Number(sv.mod) || 0) + (sv.prof ? (objetivo.prof || 2) : 0) : 0
  })()
  const pedirSalvacion = (dc) => {
    const id = nuevoIdSalvacion()
    setIdSalvacion(id)
    sendSalvacionPedida?.({ id, personaje_id: objetivo.id_personaje, de_entrenador: objetivo.tipo === 'trainer', objetivo: contra, atacante: nombreAtacante,
      move: move.move_name, atributo: atributoSalv, dc, bono: bonoSalv,
      // Sus estados le dan desventaja (Dormido, Retroceso; Paralizado en STR/DEX)
      desventaja: desventajaSalvacion(objetivo.estados, atributoSalv),
      // Nurse nv 15 (Tip-top): ventaja para no recibir el estado del movimiento
      ventaja: estadoMov && objetivo.ventajaEstados ? 'Tip-top' : null })
  }
  const respuesta = salvacionResultado && salvacionResultado.id === idSalvacion ? salvacionResultado : null
  const textoTiradaSalv = respuesta ? i18next.t('sala:AtaqueDm.sacoD20', { total: respuesta.total, d20: respuesta.d20, v: respuesta.bono >= 0 ? '+' : '−', v2: Math.abs(respuesta.bono) }) : ''

  // Acertó o falló contra la AC (o según el DM, si no hay AC)
  const seguirConAcierto = (t, ok) => {
    const { ataque, dificultad, critico, pifia } = t
    const ac = objetivo.ac ?? '—'
    if (!ok) {
      anunciar(`${nombreAtacante} usó ${move.move_name} contra ${contra}: falló${pifia ? ' (¡pifia!)' : ''} (ataque ${ataque} vs AC ${ac})`, { ataque, pifia })
      terminar(); return
    }
    if (!tieneDano(move) || esCuracion(move)) {
      const modo = estadoMov ? (move.move_save_attribute && dificultad != null ? 'salvacion' : 'directo') : null
      soloEfecto(`${nombreAtacante} usó ${move.move_name} contra ${contra}: acertó (ataque ${ataque} vs AC ${ac})${dificultad != null && !modo ? i18next.t('sala:AtaqueDm.salvacionDeDcPara', { move_save_attribute: move.move_save_attribute, dificultad }) : ''}`, modo, { ataque, critico }, dificultad)
      return
    }
    setPaso('dano')
  }

  // ── Salvación en lote (lib/loteArea.js): el área cubre a varios y el movimiento solo pide salvación ──
  if (loteInfo && !apuntando && !listo) return null
  if (enLote && !apuntando) {
    if (!listo || !datosAtacante) return null
    if (!lote) {
      return (
        <FormulaAtaqueModal move={move} prof={prof} stats={stats} bonoRuta={{ total: 0, detalle: [] }} desventaja={null} onClose={onCerrar}
          onAtacar={(_a, dificultad, _c, power) => (dificultad == null ? setUnoPorUno(true) : setLote({ dc: dificultad, power }))} />
      )
    }
    const ajuste = ajusteDanoClima({ clima, tipoMove: move.move_type, quemado: danoMenorDeDos(atacante.estados), curacion: false })
    return (
      <LoteArea move={move} nombreAtacante={nombreAtacante} nivel={atacante.level} dc={lote.dc} lote={loteInfo}
        modMove={modDelPower(move, stats, lote.power)} stab={stab}
        dosVeces={ajuste.menorDeDos ? 'menor' : ajuste.mayorDeDos ? 'mayor' : null} notaDano={ajuste.menorDeDos || ajuste.mayorDeDos || ajuste.nota}
        party={partyEnArea} campo={campoEnArea} efectividades={efectividades} cargarObjetivo={cargarObjetivo}
        pedir={sendSalvacionPedida} recibidas={salvacionesRecibidas} restarVida={restarVida} onHpPokemon={onHpPokemon} onHpNpc={onHpNpc}
        anunciar={anunciar} ponerEstado={ponerEstado} recordarEfecto={recordarEfecto} hayEstado={!!estadoMov}
        onDeshacer={onDeshacer} onAplicado={onAplicado}
        onListo={() => { usado.current = true; onCerrar() }} onUnoPorUno={() => setUnoPorUno(true)} onCancelar={onCerrar} />
    )
  }

  if (paso === 'acierto') {
    return (
      <Hoja titulo={i18next.t('sala:AtaqueDm.acerto')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">
          {i18next.t('sala:AtaqueDm.ataque')}{' '} <b className="tabular-nums">{tirada.ataque}</b> {' '}{i18next.t('sala:AtaqueDm.contra')}{' '} <b>{contra}</b>.
        </p>
        <p className="text-[13px] text-texto-2 mt-1">{i18next.t('sala:AtaqueDm.suFichaNoTiene')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante="tintado" onClick={() => seguirConAcierto(tirada, false)}><Equis size={16} /> {' '}{i18next.t('sala:AtaqueDm.fallo')}</Boton>
          <Boton onClick={() => seguirConAcierto(tirada, true)}><Check size={16} /> {' '}{i18next.t('sala:AtaqueDm.acerto2')}</Boton>
        </div>
      </Hoja>
    )
  }

  if (paso === 'formula' && datosAtacante) {
    return (
      <FormulaAtaqueModal move={move} prof={prof} stats={stats} bonoRuta={{ total: 0, detalle: [] }}
        desventaja={desventajaAtaque(atacante.estados) || desventajaDeCobertura(objetivo, leerAlcance(rangoDe(move)))}
        onClose={onCerrar} onAtacar={trasFormula} />
    )
  }

  if (paso === 'dano') {
    return (
      <DanoMoveModal move={move} nivel={atacante.level} stats={stats} critico={!!tirada?.critico} power={tirada?.power}
        {...(({ menorDeDos, mayorDeDos, nota }) => ({ menorDeDos, mayorDeDos, notaClima: nota }))(
          ajusteDanoClima({ clima, tipoMove: move.move_type, quemado: danoMenorDeDos(atacante.estados), curacion: esCuracion(move) }))}
        stab={stab} objetivo={contra} relacion={relacion}
        // «Sin daño»: el ataque igual se lanzó. Sigue con el siguiente objetivo o, si era el último, cierra con su remate
        onOmitir={() => { usado.current = true; terminar() }}
        onConfirmar={(r) => {
          desgloseRef.current.dano = { total: r.total, desglose: r.desglose }
          const base = danoTrasRelacion(r.total, relacion)
          const final = salvacion === 'mitad' ? Math.floor(base / 2) : salvacion === 'nada' ? 0 : base
          const partes = [
            tieneAtaque ? `acertó${tirada.critico ? ' ¡crítico!' : ''} (ataque ${tirada.ataque} vs AC ${objetivo.ac ?? '—'})` : null,
            salvacion ? (salvacion === 'fallo' ? i18next.t('sala:AtaqueDm.falloLaSalvacionDe', { atributoSalv, textoTiradaSalv }) : `superó la salvación${textoTiradaSalv} (${salvacion === 'completo' ? i18next.t('sala:AtaqueDm.danoCompleto') : salvacion})`) : null,
            etiquetaRelacion(relacion) ? `${etiquetaRelacion(relacion)} ${cuentaRelacion(relacion)}` : null,
          ].filter(Boolean).join(' · ')
          aplicar(final, partes, modoEstado(true, salvacion))
        }} />
    )
  }

  // Acertó un movimiento con ataque y salvación: la salvación decide el estado
  if (paso === 'salvEstado' && salvEstado) {
    const supera = respuesta ? respuesta.total >= Number(tirada.dificultad) : null
    const nombreE = etiquetaEstado(estadoMov.estado).toLowerCase()
    const cerrarCon = async (fallo) => {
      const estadoTxt = fallo ? await ponerEstado() : i18next.t('sala:AtaqueDm.noLeAfecta')
      anunciar(`${contra} ${fallo ? 'falló' : 'superó'} la salvación de ${atributoSalv} contra ${move.move_name} (DC ${tirada.dificultad})${textoTiradaSalv}${estadoTxt}`)
      if (fallo) onAplicado?.()
      terminar()
    }
    return (
      <Hoja titulo={i18next.t('sala:AtaqueDm.salvacionPorElEfecto')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">
          <b>{move.move_name}</b> {' '}{i18next.t('sala:AtaqueDm.acertoParaNoQuedar')}{' '} <b>{nombreE}</b>, <b>{contra}</b> {' '}{i18next.t('sala:AtaqueDm.tiraSalvacionDe')}{' '} <b>{atributoSalv}</b> {' '}{i18next.t('sala:AtaqueDm.contra')}{' '} <b>DC {tirada.dificultad}</b>
          <span className="text-texto-2"> ({bonoSalv >= 0 ? '+' : ''}{bonoSalv})</span>.
        </p>
        {respuesta ? (
          <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
            {i18next.t('sala:AtaqueDm.sacoD202', { total: respuesta.total, d20: respuesta.d20, v: respuesta.bono >= 0 ? '+' : '−', v2: Math.abs(respuesta.bono) })}{' '} {supera ? i18next.t('sala:AtaqueDm.laSupero') : i18next.t('sala:AtaqueDm.laFallo')}
          </p>
        ) : (
          <p className="mt-3 text-[13px] text-texto-2">{i18next.t('sala:AtaqueDm.esperandoLaTiradaDel')}</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante={respuesta && !supera ? 'relleno' : 'tintado'} onClick={() => cerrarCon(true)}><Equis size={16} /> {' '}{i18next.t('sala:AtaqueDm.laFallo2')}</Boton>
          <Boton variante={respuesta && supera ? 'relleno' : 'tintado'} onClick={() => cerrarCon(false)}><Check size={16} /> {' '}{i18next.t('sala:AtaqueDm.laSupero2')}</Boton>
        </div>
      </Hoja>
    )
  }

  if (paso === 'salvacion') {
    const resolver = (s) => {
      setSalvacion(s)
      if (s === 'nada' || !tieneDano(move) || esCuracion(move)) {
        soloEfecto(`${nombreAtacante} usó ${move.move_name} contra ${contra}: ${s === 'fallo' ? 'falló' : 'superó'} la salvación de ${atributoSalv} (DC ${tirada.dificultad})${textoTiradaSalv}${s === 'nada' && tieneDano(move) ? i18next.t('sala:AtaqueDm.sinDano2') : ''}`,
          modoEstado(false, s))
        return
      }
      setPaso('dano')
    }
    const supera = respuesta ? respuesta.total >= Number(tirada.dificultad) : null
    return (
      <Hoja titulo={i18next.t('sala:AtaqueDm.tiradaDeSalvacion')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">
          <b>{contra}</b> {' '}{i18next.t('sala:AtaqueDm.tiraSalvacionDe')}{' '} <b>{atributoSalv}</b> {' '}{i18next.t('sala:AtaqueDm.contra')}{' '} <b>DC {tirada.dificultad}</b>
          <span className="text-texto-2"> ({bonoSalv >= 0 ? '+' : ''}{bonoSalv})</span>.
        </p>
        {respuesta ? (
          <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
            {i18next.t('sala:AtaqueDm.sacoD202', { total: respuesta.total, d20: respuesta.d20, v: respuesta.bono >= 0 ? '+' : '−', v2: Math.abs(respuesta.bono) })}{' '} {supera ? i18next.t('sala:AtaqueDm.laSupero') : i18next.t('sala:AtaqueDm.laFallo')}
          </p>
        ) : (
          <p className="mt-3 text-[13px] text-texto-2">{i18next.t('sala:AtaqueDm.esperandoLaTiradaDel')}</p>
        )}
        <div className="mt-4 space-y-2">
          {(!respuesta || !supera) && (
            <Boton tamano="lg" variante={respuesta ? 'relleno' : 'tintado'} onClick={() => resolver('fallo')}>
              <Equis size={18} /> {respuesta ? i18next.t('sala:AtaqueDm.aplicarEfectoCompleto') : i18next.t('sala:AtaqueDm.laFalloEfectoCompleto')}
            </Boton>
          )}
          {(!respuesta || supera) && (
            <>
              <p className="text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 pt-2">{i18next.t('sala:AtaqueDm.laSuperoQueLe')}</p>
              <div className="grid grid-cols-3 gap-2">
                <Boton variante="tintado" onClick={() => resolver('completo')}>{i18next.t('sala:AtaqueDm.completo')}</Boton>
                <Boton variante="tintado" onClick={() => resolver('mitad')}>{i18next.t('sala:AtaqueDm.mitad')}</Boton>
                <Boton variante="tintado" onClick={() => resolver('nada')}>{i18next.t('sala:AtaqueDm.nada')}</Boton>
              </div>
            </>
          )}
        </div>
      </Hoja>
    )
  }

  // Mientras apunta el área, la ventana se quita de en medio: se apunta sobre el mapa
  if (apuntando) return null

  // Pega a varios: antes de empezar, el aviso de que habrá una tirada y un daño por cada criatura
  // Cuántos va a pedir de verdad: los que el DM puede atacar y quedaron dentro del área
  const enArea = areaDm ? objetivos.filter(o => enAreaApuntada(o, areaDm.cubiertos)).length : null
  if (multi && !avisado && resueltos.length === 0 && (!areaDm || enArea > 1)) {
    return <AvisoVarios n={areaDm ? enArea : multi.tipo === 'varios' ? multi.max : null} onSeguir={() => setAvisado(true)} onCancelar={onCerrar} />
  }

  // Paso 1: a quién ataca
  return (
    <Hoja z="z-[126]" ancho="sm:max-w-md" onClose={onCerrar}
      titulo={<span className="flex items-center gap-2"><Crosshair size={18} className="text-tinte" /> {move.move_name}</span>}>
      <p className="text-[13px] text-texto-2 -mt-1 mb-3">{atacante.name}{atacante.hidden ? i18next.t('sala:AtaqueDm.oculto') : ''} {' '}{i18next.t('sala:AtaqueDm.aQuienAtaca')}{resueltos.length > 0 && <b className="text-tinte"> · {i18next.t('sala:AtaqueDm.otroObjetivo', { n: resueltos.length + 1 })}</b>}</p>
      <span data-lista-objetivos hidden />
      <ListaObjetivosDm objetivos={objetivos} listo={listo} deshabilitado={cargando || !datosAtacante} onElegir={elegir}
        veto={vetoDe} />
      {hayTablero() && <p className="mt-2 text-[12px] text-texto-2">{i18next.t('sala:AtaqueDm.oTocaSuFicha')}</p>}
      {areaDm && <p className="mt-2 text-[12px] font-semibold text-tinte">{areaDm.nombres.length ? i18next.t('sala:AtaqueDm.areaCubre', { nombres: areaDm.nombres.join(', ') }) : i18next.t('sala:AtaqueDm.areaNadie')}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[12px] text-texto-2"><Shield size={12} /> {' '}{i18next.t('sala:AtaqueDm.laAcSeLee')}</span>
        {resueltos.length > 0
          ? <Boton variante="tintado" tamano="sm" onClick={onCerrar}><Check size={14} /> {' '}{i18next.t('sala:AtaqueDm.terminar')}</Boton>
          : (
            <Boton variante="tintado" tamano="sm" onClick={() => { anunciar(i18next.t('sala:AtaqueDm.haUsadoElMovimiento', { nombreAtacante, move_name: move.move_name }), { objetivo: null }); onCerrar() }}>
              <Megaphone size={14} /> {' '}{i18next.t('sala:AtaqueDm.soloAnunciar')}
            </Boton>
          )}
      </div>
      {cargando && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-texto-2"><Check size={12} /> {' '}{i18next.t('sala:AtaqueDm.leyendoSuFicha')}</p>}
    </Hoja>
  )
}
