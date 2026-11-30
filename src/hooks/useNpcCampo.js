// NPC del DM en el campo: sacarlos, su vida y ocultarlos o revelarlos.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { MAX_NPC } from '../lib/limitesCampo'
import { apiFetch } from '../api'

export function useNpcCampo({
  activeNpcs, anotarVidaCampo, id, npcsVivos, sendActivity, sendFxMesa, sendNpcs,
  setShowNpcPicker,
}) {
  // ── NPC del máster en el campo ──
  // Salen ocultos, como los Pokémon: los jugadores ven una silueta hasta que el
  // máster los revele.
  const handlePickNpc = async (npc) => {
    setShowNpcPicker(false)
    if (activeNpcs.length >= MAX_NPC) return
    try {
      const res = await apiFetch(`/partida/${id}/campo/npc`, {
        method: 'POST', body: JSON.stringify({ id_master_npc: npc.id_master_npc }),
      })
      if (!res.ok) return
      const campo = await res.json()
      sendNpcs([...activeNpcs, {
        uid:          String(campo.id_campo),
        master_npc_id: npc.id_master_npc,
        name:         npc.master_npc_apodo,
        level:        Number(npc.master_npc_level) || 1,
        hp_max:       Number(npc.master_npc_hp) || 0,
        hp_current:   Number(npc.master_npc_current_hp ?? npc.master_npc_hp) || 0,
        avatar:       npc.master_npc_avatar,
        hidden:       campo.hidden,
      }])
    } catch { /* noop */ }
  }

  const updateNpc = (uid, patch) => {
    const l = npcsVivos.current.map(n => (n.uid === uid ? { ...n, ...patch } : n))
    npcsVivos.current = l
    sendNpcs(l)
  }

  // La vida se guarda además de difundirse: un NPC herido sigue herido al
  // recargar o al volver a invocarlo, igual que un Pokémon del máster.
  const handleNpcHp = (uid, delta) => {
    const n = npcsVivos.current.find(x => x.uid === uid)
    if (!n) return
    const nuevo = Math.max(0, Math.min(n.hp_max, n.hp_current + delta))
    updateNpc(uid, { hp_current: nuevo })
    anotarVidaCampo('npc', uid, n.hidden ? 'alguien' : n.name, nuevo - n.hp_current)
    if (n.hp_current > 0 && nuevo === 0) sendFxMesa({ tipo: 'debilitado', clave: `campo-${uid}` })
    if (n.master_npc_id != null) {
      apiFetch(`/master/npc/${n.master_npc_id}/combate`, {
        method: 'PATCH', body: JSON.stringify({ current_hp: nuevo }),
      }).catch(() => {})
    }
  }

  const handleNpcToggleHidden = (uid) => {
    const n = activeNpcs.find(x => x.uid === uid)
    if (!n) return
    const ahoraOculto = !n.hidden
    updateNpc(uid, { hidden: ahoraOculto })
    apiFetch(`/partida/${id}/campo/${uid}`, { method: 'PATCH', body: JSON.stringify({ hidden: ahoraOculto }) }).catch(() => {})
    if (!ahoraOculto) sendActivity(`${n.name} entró en escena`, 'master', 'aparicion')
  }

  return {
    handleNpcHp, handleNpcToggleHidden, handlePickNpc, updateNpc,
  }
}
