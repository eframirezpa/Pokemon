// Ataque del Pokémon invocado: objetivo, fórmula, PP, daño y lanzamiento, con «Atrás» en cada paso.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { apuntarArea, objetivosDeMovimiento, soloALaVista, rematarArea, rematarVarios, enTablero } from '../lib/alcance'
import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api'
import { registrarIntervencion } from '../lib/xpMesa'
import { estadoDeMovimiento } from '../lib/estadoMovimiento'
import { rondasDeDuracion, casillaDeTiempo, clavePokemon, clavePersonaje, claveCampo } from '../lib/efectos'
import { tieneDano, esFling } from '../lib/danoMove'
import { getEffectivenessRows, effectivenessByNames, typeNamesByIds } from '../lib/typeEffect'
import { relacionContra, textoRelacion, aplicaStab } from '../lib/objetivos'

export function useAtaquePokemon({
  closeControl, id, invocadoSprite, invocadoTalla, partidaApiRef, personajeId, pokeData,
  pokemonInvocado, setPokeData,
}) {
  const [ppMove, setPpMove]           = useState(null)  // movimiento cuyo gasto de PP se está confirmando
  const [ppCantidad, setPpCantidad]   = useState(1)
  const [ppError, setPpError]         = useState('')
  const [castCooldown, setCastCooldown] = useState(false)
  const castTimerRef = useRef(null)
  const [gpMove, setGpMove]     = useState(null)  // movimiento en gestión de PP
  const [gpMax, setGpMax]       = useState(0)
  const [gpCur, setGpCur]       = useState(0)
  const [gpBusy, setGpBusy]     = useState(false)
  const [gpError, setGpError]   = useState('')

  const [formulaMove, setFormulaMove] = useState(null)
  const [ataqueLanzado, setAtaqueLanzado] = useState(null)
  const [dificultadLanzada, setDificultadLanzada] = useState(null)
  const [criticoLanzado, setCriticoLanzado] = useState(false)
  // Power elegido en la fórmula ({ nombre, mod }): su modificador suma al daño
  const [powerLanzado, setPowerLanzado] = useState(null)
  // De dónde salió la tirada de ataque (lib/desglose.js). En un ref: lanzar()
  // puede correr en el mismo clic que la fórmula, antes de otro render
  const desgloseAtaqueRef = useRef(null)
  const guardarDesglose = (d) => { desgloseAtaqueRef.current = d }
  // 1 natural en el d20 del ataque: pifia, no hay ventana de daño
  const [pifiaLanzada, setPifiaLanzada] = useState(false)
  // Ventana de daño pendiente, después de los PP: { m, ataque, dificultad, pp, critico, power }
  const [danoPend, setDanoPend] = useState(null)

  // Objetivo del movimiento: se elige antes de la fórmula (objetivoMove es el
  // movimiento que espera objetivo) y viaja hasta el anuncio del ataque.
  const [objetivoMove, setObjetivoMove] = useState(null)
  const [objetivoLanzado, fijarObjetivoLanzado] = useState(null)
  // …y al día también para lanzar(), que con un movimiento sin tirada ni daño se encadena sin pasar por un render
  const objetivoRef = useRef(null)
  const setObjetivoLanzado = (o) => { objetivoRef.current = o; fijarObjetivoLanzado(o) }
  // Objetivos ofrecidos al empezar este lanzamiento: "Atrás" desde la fórmula
  // vuelve a esa ventana (null si el lanzamiento no la tuvo)
  const [objetivosLanzamiento, setObjetivosLanzamiento] = useState(null)
  // Ataque de área apuntado en el tablero: { objetivos: [los del DM que cubre], nota } (null en los demás)
  const [area, setArea] = useState(null)
  const [apuntando, setApuntando] = useState(false)
  // Movimiento a varios objetivos (lib/alcance.js › objetivosDeMovimiento): se resuelve uno por uno. Los PP y la
  // acción se gastan con el primero. { hechos, cola: los que faltan de lo apuntado | null, usados: [uid] }
  const tandaRef = useRef(null)
  /** Si el movimiento es de área y hay tablero, se apunta ahí. Devuelve si se hizo cargo. */
  // Aviso antes de un ataque que pega a varios: { n: cuántos (null = no se sabe aún), seguir }
  const [avisoVarios, setAvisoVarios] = useState(null)
  const datosTanda = useRef(null)  // con qué se lanzó (DC, «Move», nivel, STAB): para resolver después lo que haga la zona
  const moveTanda = useRef(null)   // y el movimiento entero: si dura, deja su zona en el mapa
  const tipoTanda = useRef(null)   // tipo del movimiento de la tanda, para rematar el área si se corta antes
  /** `seguir`: cómo continúa el lanzamiento sin tablero (elegir objetivo de la lista), tras el aviso de «afecta a varios» */
  const apuntarAtaque = (m, seguir = null) => {
    setArea(null)
    tandaRef.current = null   // lanzamiento nuevo: lo que quedara de otro ya no cuenta
    const multi = objetivosDeMovimiento(m)
    const espera = apuntarArea('pokemon', multi, m.move_name)
    if (!espera) {
      // Sin tablero: los objetivos se eligen de la lista, uno tras otro. Antes, el aviso.
      if (!multi || !seguir) return false
      setAvisoVarios({ n: multi.max ?? null, seguir })
      return true
    }
    setApuntando(true)
    espera.then(r => {
      setApuntando(false)
      if (!r) return
      // «Sin mapa» (su Pokémon no está en el tablero): como cuando no hay tablero
      if (r.sinMapa) { if (seguir) setAvisoVarios({ n: multi?.max ?? null, seguir }); return }
      // Cubre a varios: van uno por uno, cada cual con su tirada y su daño
      tandaRef.current = { hechos: 0, cola: r.objetivos.slice(1), usados: [] }
      setArea(r); setObjetivosLanzamiento(null); setObjetivoLanzado(r.objetivos[0] || null)
      if (r.objetivos.length > 1) setAvisoVarios({ n: r.objetivos.length, seguir: () => abrirFormulaAtaque(m) })
      else abrirFormulaAtaque(m)
    })
    return true
  }
  /** Se corta la tanda a medias (cerró la ventana del siguiente objetivo): el ataque ya salió, se cierra como siempre */
  const terminarTanda = () => {
    if (!tandaRef.current?.hechos) { tandaRef.current = null; return }
    const cortada = tandaRef.current
    tandaRef.current = null
    if (area) rematarArea(tipoTanda.current, { move: moveTanda.current, quien: pokeData?.name || null, datos: datosTanda.current })
    else if (cortada.claves?.length && enTablero('pokemon')) rematarVarios('pokemon', cortada.claves, tipoTanda.current)
    setArea(null); setObjetivoLanzado(null); setObjetivosLanzamiento(null)
    enfriar()
    closeControl()
  }
  const enfriar = () => {
    setCastCooldown(true)
    if (castTimerRef.current) clearTimeout(castTimerRef.current)
    castTimerRef.current = setTimeout(() => setCastCooldown(false), 3000)
  }
  // Tabla de efectividades (una consulta por sesión): tipos del objetivo y STAB
  const [efectividades, setEfectividades] = useState(null)
  useEffect(() => { getEffectivenessRows().then(setEfectividades) }, [])
  // Tipos del Pokémon invocado: los del ejemplar si se conocen, si no los de la especie
  const tiposInvocado = (() => {
    if (!pokeData) return []
    const porId = typeNamesByIds(efectividades, pokeData.typeId1, pokeData.typeId2)
    return porId.length ? porId : (pokeData.typeNames || []).filter(Boolean)
  })()
  // Vulnerable / resistente / inmune del objetivo al tipo del movimiento
  const relacionObjetivo = (m, o = objetivoLanzado) => (o?.tipo === 'pokemon' && efectividades)
    ? relacionContra(effectivenessByNames(efectividades, o.type1, o.type2), m?.move_type)
    : 'neutral'
  // Type Master nv 15 (Releasing): sus Pokémon especializados suman el STAB a
  // cualquier movimiento de daño, sea del tipo que sea
  const stabDe = (m) => ((aplicaStab(m?.move_type, tiposInvocado) || pokeData?.stabTodoMovimiento)
    ? (Number(pokeData?.stab) || 0) : 0)

  // Lanzar movimiento del Pokémon invocado → animación de ataque (como el master)
  // Al pulsar la flecha se abre el popup para elegir cuántos PP gastar
  const abrirPP = (m, ataque = null, dificultad = null, critico = false, power = null, pifia = false) => {
    // Struggle y demás movimientos de PP ilimitado no gastan nada: van directo
    // (y del segundo objetivo en adelante, los PP ya se gastaron con el primero)
    if ((Number(m.personaje_pokemon_moves_max_pp) || 0) === 0 || tandaRef.current?.hechos > 0) { trasPP(m, ataque, dificultad, 0, critico, power, pifia); return }
    setPpMove(m); setPpCantidad(1); setPpError('')
  }

  // Al lanzar, primero la fórmula (si el movimiento tiene alguna) y solo después
  // los PP. Un movimiento sin move_attack_scope ni move_save_attribute no tiene
  // nada que calcular, así que se salta la ventana de fórmula por completo.
  const abrirFormulaAtaque = (m) => {
    const tieneFormula = !!String(m?.move_attack_scope || '').trim() || !!String(m?.move_save_attribute || '').trim()
    if (!tieneFormula) {
      // Sin fórmula no hay tirada: que no se arrastre la del movimiento anterior
      setAtaqueLanzado(null); setDificultadLanzada(null); setCriticoLanzado(false); setPowerLanzado(null); setPifiaLanzada(false)
      abrirPP(m); return
    }
    setFormulaMove(m)
  }

  // Gastados los PP: si el movimiento hace daño, primero la ventana de daño
  // Con pifia (1 natural) no hay daño que calcular: se lanza directo
  const trasPP = (m, ataque, dificultad, pp, critico, power, pifia = false) => {
    if (pifia) { lanzar(m, ataque, dificultad, pp, false, null, true); return }
    // Fling: su daño sale del held item del Pokémon, así que se leen antes
    if (esFling(m)) {
      apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}/held-items`)
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
        // La respuesta es { items, maximo }
        .then(r => setDanoPend({ m, ataque, dificultad, pp, critico, power, heldItems: Array.isArray(r?.items) ? r.items : [] }))
      return
    }
    if (tieneDano(m)) { setDanoPend({ m, ataque, dificultad, pp, critico, power }); return }
    lanzar(m, ataque, dificultad, pp, critico)
  }

  // Dispara el ataque y arranca el cooldown. Antes descuenta los PP: si no se
  // pueden gastar, vuelve a la ventana de PP con el aviso y no lanza nada.
  const lanzar = async (m, ataque = null, dificultad = null, pp = 0, critico = false, dano = null, pifia = false) => {
    const errorPP = await gastarPP(m, pp)
    if (errorPP) { setPpMove(m); setPpCantidad(pp); setPpError(errorPP); return }
    const ofrecidos = objetivosLanzamiento
    setObjetivosLanzamiento(null)
    const obj = objetivoRef.current
    const objetivo = obj?.nombreChat || null
    const tanda = tandaRef.current || { hechos: 0, cola: null, usados: [] }
    tipoTanda.current = m.move_type
    moveTanda.current = m
    datosTanda.current = { dc: dificultad, mod: powerLanzado?.mod ?? null, nivel: pokeData?.level ?? pokeData?.nivel ?? null, stab: stabDe(m) }
    // Casilla de acción que gasta (acción, adicional o reacción): se marca sola (una vez, aunque pegue a varios)
    if (!tanda.hechos) partidaApiRef.current?.gastarCasilla?.(casillaDeTiempo(m.move_time), m.move_name)
    // Movimiento con duración: recordatorio con las rondas que le quedan. Si
    // va contra algo del DM lo pone él al resolver (solo si acierta); si no,
    // queda sobre el propio Pokémon.
    const rondasEfecto = rondasDeDuracion(m.move_duration)
    const contraDm = ['pokemon', 'npc'].includes(obj?.tipo)
    // Fuego amigo: alguien de la mesa que quedó en el área. Lo resuelve el DM con su ficha.
    const aliado = obj?.tipo === 'aliado'
    const claveObj = contraDm ? claveCampo(obj.uid) : aliado ? (obj.de === 'pokemon' ? clavePokemon(obj.id_personaje_pokemon) : clavePersonaje(obj.id_personaje)) : null
    // Varios sin área («hasta dos criaturas») con el tablero puesto: tampoco vuela nada hasta el final
    const variosAlFinal = !area && objetivosDeMovimiento(m)?.tipo === 'varios' && enTablero('pokemon')
    const efectoMov = rondasEfecto ? { nombre: m.move_name, descripcion: m.move_description || null, rondas: rondasEfecto } : null
    if (efectoMov && !contraDm && obj?.tipo !== 'aliado') {
      partidaApiRef.current?.ponerEfecto?.({
        ...efectoMov, objetivo_clave: clavePokemon(pokemonInvocado),
        objetivo_nombre: pokeData?.name || null, origen_nombre: pokeData?.name || null,
      })
    }
    partidaApiRef.current?.sendAttack?.({
      // De quién a quién va, para la animación con dirección del escenario
      origenClave: clavePokemon(pokemonInvocado), objetivoClave: claveObj,
      relacion: dano && !dano.curacion && obj ? relacionObjetivo(m, obj) : null,
      pokemonName: pokeData?.name || 'Pokémon', moveName: m.move_name, type: m.move_type, hidden: false, enArea: !!area || variosAlFinal,
      sprite: invocadoSprite, talla: invocadoTalla,
      ataque, dificultad, pp, critico,
      // Daño (o curación) de la ventana de daño; en el crítico es el número que se ve
      dano: dano?.total ?? null, curacion: !!dano?.curacion, pifia,
      objetivo, stab: dano?.stab || 0,
      ataqueDesglose: ataque != null ? desgloseAtaqueRef.current : null, danoDesglose: dano?.desglose || null,
    })
    // Vulnerable / resistente / inmune: el daño que le correspondería, en el chat
    if (dano && !dano.curacion && objetivo) {
      const t = textoRelacion(objetivo, relacionObjetivo(m, obj), m.move_type, dano.total)
      if (t) partidaApiRef.current?.registrar?.(t, 'ataque')
    }
    // Experiencia en mesa: este Pokémon intervino contra el del DM
    const blancos = [obj]
    if (area?.nota && !tanda.hechos) partidaApiRef.current?.registrar?.(area.nota, 'ataque')
    for (const blanco of blancos) {
      if (!aliado) registrarIntervencion(id, blanco, { personajeId, pokemonId: pokemonInvocado, tipo: 'ataque' })
      // Etapa 7: el DM lo resuelve (AC, salvación de su Pokémon, vida)
      partidaApiRef.current?.enviarAtaque?.({
        quien: pokeData?.name || 'Tu Pokémon', move: m.move_name, tipoAtaque: 'move', moveType: m.move_type,
        saveAttr: m.move_save_attribute || null,
        objetivo: aliado ? { tipo: 'aliado', de: blanco.de, id_personaje: blanco.id_personaje, id_personaje_pokemon: blanco.id_personaje_pokemon, nombre: blanco.nombreChat }
          : blanco ? { tipo: blanco.tipo, uid: blanco.uid } : null,
        ataque, dificultad, critico, pifia, dano: dano?.total ?? null, curacion: !!dano?.curacion,
        noLetal: !!dano?.noLetal,
        // Estado que causa el movimiento (y la proficiencia, para la DC de
        // Congelado): el DM lo aplica al resolver, igual que con sus ataques
        estadoMov: estadoDeMovimiento(m), prof: Number(pokeData?.prof) || 2,
        efecto: contraDm ? efectoMov : null,
      })
    }
    // ¿Le queda a quién pegar? Lo apuntado en el mapa va en orden; sin mapa (o «hasta dos criaturas») se elige
    tanda.hechos += 1
    if (obj?.uid != null) tanda.usados.push(String(obj.uid))
    if (claveObj) (tanda.claves ||= []).push(claveObj)
    const multi = objetivosDeMovimiento(m)
    if (tanda.cola?.length) {
      tandaRef.current = tanda
      setObjetivoLanzado(tanda.cola.shift())
      abrirFormulaAtaque(m)
      return
    }
    if (multi && !tanda.cola && contraDm && (multi.tipo === 'area' || tanda.hechos < multi.max)) {
      const lista = (ofrecidos || soloALaVista(partidaApiRef.current?.getObjetivos?.()))
        // Un área no le pega dos veces al mismo; «hasta dos criaturas» sí puede repetir
        .filter(o => multi.tipo !== 'area' || !tanda.usados.includes(String(o.uid)))
      if (lista.length) {
        tandaRef.current = tanda
        setObjetivoLanzado(null)
        setObjetivoMove({ m, objetivos: lista, numero: tanda.hechos + 1 })
        return
      }
    }
    tandaRef.current = null
    // Ya con todo calculado: la ráfaga por toda el área (tras la última tirada, para que se vea)
    if (area) setTimeout(() => rematarArea(m.move_type, { move: m, quien: pokeData?.name || null, datos: datosTanda.current }), 900)
    else if (variosAlFinal && tanda.claves?.length) setTimeout(() => rematarVarios('pokemon', tanda.claves, m.move_type), 900)
    setArea(null)
    setObjetivoLanzado(null)
    enfriar()
    // Se cierra el panel para que se vea la animación del ataque
    closeControl()
  }

  // Gestión manual de PP: se edita en local y solo se persiste al confirmar
  const abrirGestionPP = (m) => {
    setGpMove(m)
    setGpMax(Number(m.personaje_pokemon_moves_max_pp) || 0)
    setGpCur(Number(m.personaje_pokemon_moves_current_pp) || 0)
    setGpError('')
  }

  const confirmarGestionPP = async () => {
    const m = gpMove
    if (!m || gpBusy) return
    setGpBusy(true); setGpError('')
    try {
      const res = await apiFetch(
        `/personaje/${personajeId}/pokemon/${pokemonInvocado}/moves/${m.personaje_pokemon_moves_id}/pp`,
        { method: 'PUT', body: JSON.stringify({ current_pp: gpCur, max_pp: gpMax }) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setGpError(j.error || 'No se pudo guardar'); setGpBusy(false); return
      }
      const j = await res.json()
      setPokeData(prev => prev && ({
        ...prev,
        moves: (prev.moves || []).map(x => x.personaje_pokemon_moves_id === m.personaje_pokemon_moves_id
          ? { ...x, personaje_pokemon_moves_current_pp: j.current_pp, personaje_pokemon_moves_max_pp: j.max_pp } : x),
      }))
      setGpMove(null)
    } catch { setGpError('No se pudo guardar') } finally { setGpBusy(false) }
  }

  // Elige cuántos PP gasta: no se descuentan aquí sino al lanzar (lanzar()),
  // así volver atrás desde el daño no gasta nada
  const confirmarPP = () => {
    const m = ppMove
    if (!m) return
    const maxPP = Number(m.personaje_pokemon_moves_max_pp) || 0
    setPpMove(null)
    trasPP(m, ataqueLanzado, dificultadLanzada, maxPP > 0 ? ppCantidad : 0, criticoLanzado, powerLanzado, pifiaLanzada)
  }
  // Descuenta los PP en la base de datos. Devuelve el error, o null si fue bien
  const gastarPP = async (m, pp) => {
    if (!(pp > 0)) return null
    try {
      const res = await apiFetch(
        `/personaje/${personajeId}/pokemon/${pokemonInvocado}/moves/${m.personaje_pokemon_moves_id}/pp`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: pp }) })
      if (!res.ok) return (await res.json().catch(() => ({}))).error || 'No se pudo gastar los PP'
      const j = await res.json()
      // Refleja el nuevo saldo sin volver a pedir todo el detalle
      setPokeData(prev => prev && ({
        ...prev,
        moves: (prev.moves || []).map(x => x.personaje_pokemon_moves_id === m.personaje_pokemon_moves_id
          ? { ...x, personaje_pokemon_moves_current_pp: j.current_pp } : x),
      }))
      return null
    } catch { return 'No se pudo gastar los PP' }
  }

  // "Atrás" en los pasos del ataque. Cada paso vuelve al anterior que hubo en
  // este lanzamiento: daño → PP (si gasta) → fórmula (si tiene) → objetivo.
  const tieneFormulaMov = (m) => !!String(m?.move_attack_scope || '').trim() || !!String(m?.move_save_attribute || '').trim()
  const gastaPP = (m) => (Number(m?.personaje_pokemon_moves_max_pp) || 0) > 0
  const volverAObjetivo = objetivosLanzamiento
    ? (m) => { setObjetivoLanzado(null); setObjetivoMove({ m, objetivos: objetivosLanzamiento }) }
    : null
  const volverAFormula = (m) => (tieneFormulaMov(m) ? () => setFormulaMove(m) : volverAObjetivo ? () => volverAObjetivo(m) : null)
  const volverAPP = (m, pp) => (gastaPP(m) && !tandaRef.current?.hechos ? () => { setPpMove(m); setPpCantidad(pp || 1); setPpError('') } : volverAFormula(m))

  return {
    abrirFormulaAtaque, abrirGestionPP, abrirPP, apuntando, apuntarAtaque, avisoVarios, setAvisoVarios, castCooldown, confirmarGestionPP, confirmarPP,
    danoPend, efectividades, formulaMove, gpBusy, gpCur, gpError, gpMax, gpMove, guardarDesglose, lanzar,
    objetivoLanzado, objetivoMove, ppCantidad, ppError, ppMove, relacionObjetivo, setAtaqueLanzado,
    setCriticoLanzado, setDanoPend, setDificultadLanzada, setFormulaMove, setGpCur, setGpMax,
    setGpMove, setObjetivoLanzado, setObjetivoMove, setObjetivosLanzamiento, setPifiaLanzada,
    setPowerLanzado, setPpCantidad, setPpMove, stabDe, terminarTanda, tiposInvocado, volverAFormula,
    volverAObjetivo, volverAPP,
  }
}
