// Estados alterados al pasar los turnos: daño, tiradas para librarse y limpieza al terminar el combate.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect, useRef } from 'react'
import i18next from 'i18next'
import { apiFetch } from '../api'
import { criaturasJugador, criaturasDm, hayQueMostrar, resolverSinVentana } from '../lib/estadosTurno'
import { enCombate } from '../lib/turno'
import { clavesEstados, cambiarEstados, esVolatil, fueraDeCombate } from '../lib/estados'

export function useEstadosTurno({
  guardarEstadoCampo, handleHpChange, handleNpcHp, id, iniciativa, isMaster, npcsVivos,
  personajeId, pokemonInvocado, pokemonsVivos, procesarClimaFin, sendActivity, sendPartyUpdate,
  sendPartyUpdateTotal, user,
}) {
  // ── Estados por turno (EstadosTurno.jsx) ──
  // Los turnos son por usuario: al terminar el mío se procesan mis criaturas
  // (el DM: sus Pokémon y NPC; el jugador: su entrenador y su invocado). Cada
  // fase se procesa una vez (también con la sala abierta en dos pestañas).
  const [colaEstadosTurno, setColaEstadosTurno] = useState([]) // [{ fase, criaturas, clave }]
  const turnoVisto = useRef(null)
  const claveProcesados = `estados-turno-${id}-${user?.user_id}`
  const yaProcesado = (k) => {
    try {
      const l = JSON.parse(localStorage.getItem(claveProcesados) || '[]')
      if (l.includes(k)) return true
      localStorage.setItem(claveProcesados, JSON.stringify([...l, k].slice(-30)))
    } catch { /* sin almacenamiento: se procesa igual */ }
    return false
  }
  const nombreEnChat = (c) => {
    if (c.tipo === 'campo-pokemon') return pokemonsVivos.current.find(p => p.uid === c.ids.uid)?.hidden ? 'Un Pokémon salvaje' : c.nombre
    if (c.tipo === 'campo-npc') return npcsVivos.current.find(n => n.uid === c.ids.uid)?.hidden ? i18next.t('comun:nombres.alguien') : c.nombre
    return c.nombre
  }
  // Aplica vida y estados ya resueltos; una línea por criatura en el registro
  const aplicarEstadosTurno = async (items, { silencioso = false } = {}) => {
    let tocoParty = false
    for (const { criatura: c, resultado: r } of items) {
      const cambio = (r.texto || null) !== (c.claves.join(',') || null) || JSON.stringify(r.meta || null) !== JSON.stringify(c.meta || null)
      const dano = Math.max(0, Number(r.dano) || 0)
      if (c.tipo === 'campo-pokemon' || c.tipo === 'campo-npc') {
        const tipo = c.tipo === 'campo-pokemon' ? 'pokemon' : 'npc'
        if (dano) (tipo === 'pokemon' ? handleHpChange : handleNpcHp)(c.ids.uid, -dano)
        if (cambio) guardarEstadoCampo(tipo, c.ids.uid, r)
      } else {
        const base = c.tipo === 'trainer' ? `/personaje/${c.ids.personajeId}` : `/personaje/${c.ids.personajeId}/pokemon/${c.ids.idpp}`
        if (dano) {
          await apiFetch(`${base}/combate`, { method: 'PATCH', body: JSON.stringify({ delta_hp: -dano }) }).catch(() => {})
          tocoParty = true
        }
        if (cambio) {
          await apiFetch(`${base}/estados`, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) }).catch(() => {})
          tocoParty = true
        }
      }
      // Sin ventana solo se anuncia lo que termina (se despierta, se le pasa…)
      const textos = silencioso ? r.textos.filter(t => /se le pasa|se despierta|se libera/.test(t)) : r.textos
      if (textos.length) sendActivity(`${nombreEnChat(c)}: ${textos.join(' · ')}`, isMaster ? 'master' : 'trainer', 'ataque')
    }
    if (tocoParty) sendPartyUpdateTotal()
  }
  const procesarFaseEstados = async (fase, k) => {
    if (yaProcesado(k)) return
    const cs = isMaster
      ? await criaturasDm({ pokemons: pokemonsVivos.current, npcs: npcsVivos.current })
      : await criaturasJugador({ personajeId, pokemonInvocado })
    if (!cs.length) return
    const sinVentana = cs.filter(c => !hayQueMostrar(c, fase))
    if (sinVentana.length) await aplicarEstadosTurno(sinVentana.map(c => ({ criatura: c, resultado: resolverSinVentana(c, fase) })), { silencioso: true })
    const conVentana = cs.filter(c => hayQueMostrar(c, fase))
    if (conVentana.length) setColaEstadosTurno(q => [...q, { fase, criaturas: conVentana, clave: k }])
  }
  // Fuera de combate o al guardar al Pokémon: sin volátiles; al cerrar la
  // iniciativa además se olvida el periodo de gracia (ya no hay turnos)
  const quitarVolatilesCampo = (tipo, ent, { combate = false } = {}) => {
    const cs = clavesEstados(ent.estados)
    // Al cerrar la iniciativa: también gracia e incapacidad de un turno
    const r = combate ? fueraDeCombate({ claves: cs, meta: ent.estadosMeta })
      : (cs.some(esVolatil) ? cambiarEstados({ claves: cs, meta: ent.estadosMeta }, cs.filter(c => !esVolatil(c)), { combate: enCombate(iniciativa) }) : null)
    if (r) guardarEstadoCampo(tipo, ent.uid, r)
  }
  const limpiarFinDeCombate = async () => {
    if (isMaster) {
      for (const p of pokemonsVivos.current) quitarVolatilesCampo('pokemon', p, { combate: true })
      for (const n of npcsVivos.current) quitarVolatilesCampo('npc', n, { combate: true })
      return
    }
    const cs = await criaturasJugador({ personajeId, pokemonInvocado })
    let toco = false
    for (const c of cs) {
      const r = fueraDeCombate({ claves: c.claves, meta: c.meta })
      if (!r) continue
      const base = c.tipo === 'trainer' ? `/personaje/${c.ids.personajeId}` : `/personaje/${c.ids.personajeId}/pokemon/${c.ids.idpp}`
      await apiFetch(`${base}/estados`, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) }).catch(() => {})
      toco = true
    }
    if (toco) sendPartyUpdateTotal()
  }
  useEffect(() => {
    const prev = turnoVisto.current
    const cur = iniciativa ? {
      ronda: Number(iniciativa.ronda) || 1, turno: Number(iniciativa.turno) || 0,
      estado: iniciativa.estado, participantes: iniciativa.participantes || [],
    } : null
    turnoVisto.current = cur
    if (!user?.user_id) return
    // Combate nuevo (vuelve a la ronda 1): lo procesado del anterior ya no cuenta
    if (cur?.estado === 'pidiendo' || (prev?.estado === 'activa' && cur?.estado !== 'activa')) {
      try { localStorage.removeItem(claveProcesados) } catch { /* sin almacenamiento */ }
    }
    if (!prev) return
    if (prev.estado === 'activa' && cur?.estado !== 'activa') { limpiarFinDeCombate(); return }
    if (cur?.estado !== 'activa') return
    const yo = String(user.user_id)
    const tareas = []
    if (prev.estado === 'activa') {
      // Solo hacia adelante: "turno anterior" no repite nada
      if (cur.ronda * 1000 + cur.turno <= prev.ronda * 1000 + prev.turno) return
      const termino = prev.participantes[prev.turno]
      if (termino && String(termino.user_id) === yo) tareas.push(['fin', `fin-${prev.ronda}.${prev.turno}`])
    }
    const empieza = cur.participantes[cur.turno]
    if (empieza && String(empieza.user_id) === yo) tareas.push(['inicio', `inicio-${cur.ronda}.${cur.turno}`])
    ;(async () => { for (const [f, k] of tareas) { await procesarFaseEstados(f, k); if (f === 'fin') await procesarClimaFin(k) } })()
  // Solo importa el cambio de la iniciativa; lo demás se lee al momento
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iniciativa])

  // El jugador cambia de Pokémon: al que vuelve se le van los volátiles
  const iniciativaViva = useRef(iniciativa)
  useEffect(() => { iniciativaViva.current = iniciativa }, [iniciativa])
  const invocadoAntes = useRef(pokemonInvocado)
  useEffect(() => {
    const antes = invocadoAntes.current
    invocadoAntes.current = pokemonInvocado
    if (isMaster || personajeId == null || antes == null || String(antes) === String(pokemonInvocado)) return
    apiFetch(`/personaje/${personajeId}/pokemon/${antes}`).then(r => (r.ok ? r.json() : null)).then(d => {
      const cs = clavesEstados(d?.personaje_pokemon_estados)
      if (!d || !cs.some(esVolatil)) return
      const r = cambiarEstados({ claves: cs, meta: d.personaje_pokemon_estados_meta }, cs.filter(c => !esVolatil(c)), { combate: enCombate(iniciativaViva.current) })
      return apiFetch(`/personaje/${personajeId}/pokemon/${antes}/estados`, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) })
        .then(() => sendPartyUpdate())
    }).catch(() => {})
  }, [pokemonInvocado, personajeId, isMaster, sendPartyUpdate])

  return {
    aplicarEstadosTurno, colaEstadosTurno, quitarVolatilesCampo, setColaEstadosTurno, yaProcesado,
  }
}
