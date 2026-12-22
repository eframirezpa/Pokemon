// Estados alterados de los Pokémon y NPC del campo del DM: guardarlos y difundirlos.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState } from 'react'
import { apiFetch } from '../api'
import { ESTADOS, clavesEstados, cambiarEstados, etiquetaEstado } from '../lib/estados'
import { claveCampo } from '../lib/efectos'

export function useEstadosCampo({
  anotarDeshacer, id, npcsVivos, pokemonsVivos, sendActivity, sendFxMesa, updateNpc,
  updatePokemon, combate, uidActual,
}) {
  const [estadosCampo, setEstadosCampo] = useState(null) // { tipo: 'pokemon'|'npc', uid }
  const entidadCampo = (tipo, uid) => (tipo === 'pokemon' ? pokemonsVivos.current : npcsVivos.current).find(x => x.uid === uid)
  // Guarda un resultado ya calculado ({ texto, meta }); sin registro
  const guardarEstadoCampo = (tipo, uid, { texto, meta }) => {
    const patch = { estados: texto || null, estadosMeta: meta || null }
    if (tipo === 'pokemon') updatePokemon(uid, patch)
    else updateNpc(uid, patch)
    apiFetch(`/partida/${id}/campo/${uid}`, {
      method: 'PATCH', body: JSON.stringify({ estados: texto ? texto.split(',') : [], meta: meta || null }),
    }).catch(() => {})
  }
  // Cambio desde el selector o un efecto: calcula la meta y deja la línea en el registro
  const setEstadoCampo = (tipo, uid, lista, { dc = null, rondas = null } = {}) => {
    const ent = entidadCampo(tipo, uid)
    if (!ent) return
    const antes = clavesEstados(ent.estados)
    const r = cambiarEstados({ claves: antes, meta: ent.estadosMeta }, lista, { dc, combate, rondas })
    const previo = { texto: ent.estados || null, meta: ent.estadosMeta || null }
    guardarEstadoCampo(tipo, uid, r)
    if ((r.texto || null) !== previo.texto) {
      anotarDeshacer({
        clave: `estado-${tipo}-${uid}`, texto: `el cambio de estado de ${ent.hidden ? 'un objetivo oculto' : ent.name}`,
        revertir: () => guardarEstadoCampo(tipo, uidActual(uid), previo),
      })
    }
    if (!ent.hidden) {
      const puestos = r.claves.filter(c => !antes.includes(c)).map(c => ESTADOS.find(e => e.clave === c))
      const quitados = antes.filter(c => !r.claves.includes(c))
      const partes = [
        ...puestos.map(e => `está ${e.label.toLowerCase()} ${e.icono}${e.clave === 'congelado' ? ` (DC ${dc || 12} para liberarse)` : ''}`),
        ...(quitados.length ? [`ya no está ${quitados.map(c => etiquetaEstado(c).toLowerCase()).join(' ni ')}`] : []),
      ]
      if (partes.length) sendActivity(`${ent.name} ${partes.join(' y ')}`, 'master', 'ataque')
      if (puestos.length) sendFxMesa({ tipo: 'estado', clave: claveCampo(uid) })
    }
  }

  return {
    estadosCampo, guardarEstadoCampo, setEstadoCampo, setEstadosCampo,
  }
}
