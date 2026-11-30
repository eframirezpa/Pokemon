// Avisos temporales de la sala: modo lucha, HP del evento, premio, captura y tiradas ajenas.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { apiFetch } from '../api'

export function useAvisosSala({
  captura, fight, healAt, hitAt, id, isMaster, partyVista, personajeId, prize, ultimaTirada, user,
}) {
  const [fightChars, setFightChars] = useState([])
  useEffect(() => {
    if (!fight.active) { setFightChars([]); return }
    apiFetch(`/personaje/party?id_partida=${id}`)
      .then(r => r.json())
      .then(d => setFightChars(Array.isArray(d) ? d : []))
      .catch(() => setFightChars([]))
  }, [fight.active, fight.at, id, partyVista])

  // Mensaje central de lucha durante 10s (solo trainer/espectador)
  const [fightMsg, setFightMsg] = useState(false)
  useEffect(() => {
    if (!fight.active) { setFightMsg(false); return }
    setFightMsg(true)
    const t = setTimeout(() => setFightMsg(false), 10000)
    return () => clearTimeout(t)
  }, [fight.active, fight.at])

  // Aviso "Rave reclamó 1 HP" durante 5s (solo trainers)
  const [showHit, setShowHit] = useState(false)
  useEffect(() => {
    if (!hitAt || isMaster) return
    setShowHit(true)
    const t = setTimeout(() => setShowHit(false), 5000)
    return () => clearTimeout(t)
  }, [hitAt, isMaster])

  // Aviso "Rave otorgó 1 HP" durante 5s (solo trainers)
  const [showHeal, setShowHeal] = useState(false)
  useEffect(() => {
    if (!healAt || isMaster) return
    setShowHeal(true)
    const t = setTimeout(() => setShowHeal(false), 5000)
    return () => clearTimeout(t)
  }, [healAt, isMaster])

  // Aviso de premio (Yoyo Nordico) durante 5s, solo para el personaje premiado
  const [showPrize, setShowPrize] = useState(false)
  useEffect(() => {
    if (!prize.at || personajeId == null || String(prize.personaje_id) !== String(personajeId)) return
    setShowPrize(true)
    const t = setTimeout(() => setShowPrize(false), 5000)
    return () => clearTimeout(t)
  }, [prize.at, prize.personaje_id, personajeId])

  // Aviso del navegador antes de recargar o cerrar. En tablets y móviles el
  // scroll dispara el "pull to refresh" con facilidad, y eso tira la partida:
  // se pierde el estado en memoria y hay que volver a entrar.
  // El texto lo decide el navegador; desde hace años no se puede personalizar.
  useEffect(() => {
    const avisar = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [])

  // Aviso de Pokémon atrapado durante 5s, para todos los de la partida.
  // Se marca cuál ya expiró en vez de encender un flag: así el efecto solo
  // toca el estado dentro del timeout y no de forma síncrona al renderizar.
  const [capturaVistaAt, setCapturaVistaAt] = useState(0)
  useEffect(() => {
    if (!captura.at) return
    const t = setTimeout(() => setCapturaVistaAt(captura.at), 5000)
    return () => clearTimeout(t)
  }, [captura.at])
  const showCaptura = captura.at > 0 && capturaVistaAt !== captura.at

  // Tiradas de dados de los demás: un aviso de unos segundos con el resultado.
  // Las propias ya las muestra el tirador junto a los dados.
  const [tiradaVistaAt, setTiradaVistaAt] = useState(0)
  useEffect(() => {
    if (!ultimaTirada?.at) return
    const t = setTimeout(() => setTiradaVistaAt(ultimaTirada.at), 4500)
    return () => clearTimeout(t)
  }, [ultimaTirada?.at])
  const tiradaAjena = ultimaTirada && ultimaTirada.at !== tiradaVistaAt
    && String(ultimaTirada.user_id) !== String(user?.user_id) ? ultimaTirada : null

  return {
    fightChars, fightMsg, showCaptura, showHeal, showHit, showPrize, tiradaAjena,
  }
}
