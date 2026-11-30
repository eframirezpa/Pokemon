// Transferir un Pokémon del DM a un entrenador conectado.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useMemo } from 'react'
import { apiFetch } from '../api'
import { crearXpPendiente } from '../lib/xpMesa'
import { xpAlAtrapar, textoXpCaptura } from '../lib/xpAtrapar'

export function useTransferencia({
  activePokemons, id, presentes, sendActivity, sendCaptura, sendMasterMessage, sendPartyUpdate,
  sendPokemons, setXpRevisar,
}) {
  // ── Transferencia de un Pokémon del master a un entrenador ──
  const [transferPoke, setTransferPoke]   = useState(null) // Pokémon elegido en el panel
  const [transferDest, setTransferDest]   = useState(null) // trainer seleccionado
  const [transferConfirm, setTransferConfirm] = useState(false)
  const [transferBusy, setTransferBusy]   = useState(false)
  const [transferError, setTransferError] = useState('')

  // Entrenadores conectados que tienen personaje activo en la partida
  const trainersConectados = useMemo(() => {
    const vistos = new Set()
    return (presentes || []).filter(p => {
      if (p.role === 'master' || p.personaje_id == null) return false
      if (vistos.has(p.personaje_id)) return false
      vistos.add(p.personaje_id)
      return true
    })
  }, [presentes])

  // En la presencia solo viaja el nombre de usuario, así que se consulta la
  // party para poder mostrar el nombre del personaje de cada trainer.
  const [nombresPersonaje, setNombresPersonaje] = useState({}) // personaje_id → nombre
  const nombreTrainer = (t) =>
    nombresPersonaje[String(t?.personaje_id)] || t?.user_name || 'Jugador'

  const abrirTransferencia = (pokemon) => {
    setTransferPoke(pokemon); setTransferDest(null)
    setTransferConfirm(false); setTransferError('')
    apiFetch(`/personaje/party?id_partida=${id}`).then(r => r.json())
      .then(d => {
        const m = {}
        for (const c of (Array.isArray(d) ? d : [])) m[String(c.id_personaje)] = c.nombre_personaje
        setNombresPersonaje(m)
      }).catch(() => {})
  }
  const cerrarTransferencia = () => {
    setTransferPoke(null); setTransferDest(null)
    setTransferConfirm(false); setTransferError('')
  }

  const confirmarTransferencia = async () => {
    if (!transferPoke || !transferDest || transferBusy) return
    setTransferBusy(true); setTransferError('')
    try {
      const res = await apiFetch(`/master/pokemon/${transferPoke.master_pokemon_id}/transfer`,
        { method: 'POST', body: JSON.stringify({ id_personaje: transferDest.personaje_id }) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setTransferError(j.error || 'No se pudo transferir'); setTransferBusy(false); return
      }
      const j = await res.json()
      // Atrapado a mano: queda la experiencia (1/5) pendiente de repartir
      crearXpPendiente(id, transferPoke, 'captura').then(() => setXpRevisar(v => v + 1))
      // Desaparece del campo para el master y para todos los jugadores
      sendPokemons(activePokemons.filter(p => p.uid !== transferPoke.uid))
      const nombrePokemon = j.pokemon_apodo || j.pokemon_name || transferPoke.name
      // El nombre del PERSONAJE, no el del usuario. Se toma de la respuesta del
      // backend, que lo lee de la tabla: nombreTrainer() depende de un fetch
      // aparte y, si ese no volvió, caía en el user_name.
      const nombreDest = j.nombre_personaje || nombreTrainer(transferDest)
      // Oculto: la mesa no se entera de qué Pokémon era
      const oculto = !!transferPoke.hidden
      const texto = oculto
        ? `Felicitaciones el trainer ${nombreDest} ha atrapado un pokemon`
        : `Felicitaciones el trainer ${nombreDest} ha atrapado al pokemon ${nombrePokemon}`
      const textoXp = textoXpCaptura(oculto ? null : nombrePokemon, xpAlAtrapar(transferPoke.level, transferPoke.sr))
      sendMasterMessage(`${texto}. ${textoXp}`)
      sendActivity(texto, 'master', 'captura')
      sendActivity(textoXp, 'master', 'experiencia')
      sendCaptura(nombreDest, oculto ? null : nombrePokemon) // aviso central de 5s
      sendPartyUpdate()
      cerrarTransferencia()
    } catch {
      setTransferError('No se pudo transferir')
    } finally { setTransferBusy(false) }
  }

  return {
    abrirTransferencia, cerrarTransferencia, confirmarTransferencia, nombreTrainer,
    nombresPersonaje, setNombresPersonaje, setTransferConfirm, setTransferDest, trainersConectados,
    transferBusy, transferConfirm, transferDest, transferError, transferPoke,
  }
}
