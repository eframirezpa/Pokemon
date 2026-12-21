// Lo que la partida guarda y se relee al entrar o reconectar: pin del mapa, clima, captura automática, iniciativa y registro; y terminar el turno propio.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useEffect, useCallback } from 'react'
import { apiFetch } from '../api'

export function useDatosGuardadosSala({
  id, resync, sendIniciativa, setCapturaAuto, setClima, setClimaMeta, setIniciativaLocal,
  setLogLocal, setMapaPin, setTurnoBusy, setConMapas,
}) {
  // ── Pin de la party en el mapa ──
  // El broadcast solo alcanza a quien ya está conectado, así que al entrar se
  // consulta el guardado: es lo que hace que siga ahí tras recargar la página.
  useEffect(() => {
    if (!id) return
    apiFetch(`/partida/${id}/mapa-pin`).then(r => r.json())
      // De paso dice si la partida tiene mapas de combate (plan-mapas-combate.md)
      .then(d => { setMapaPin(d?.pin ?? null); setConMapas(d?.mapas === true) })
      .catch(() => {})
  }, [id, resync, setMapaPin, setConMapas])

  // El clima de combate, igual que el pin: guardado en la partida
  useEffect(() => {
    if (!id) return
    apiFetch(`/partida/${id}/clima`).then(r => r.json())
      .then(d => { setClima(d?.clima ?? null); setClimaMeta(d?.meta ?? null) })
      .catch(() => {})
  }, [id, resync, setClima, setClimaMeta])

  // La captura automática, igual que el clima: guardada en la partida
  useEffect(() => {
    if (!id) return
    apiFetch(`/partida/${id}/captura-auto`).then(r => r.json())
      .then(d => setCapturaAuto(!!d?.activa))
      .catch(() => {})
  }, [id, resync, setCapturaAuto])

  // El orden de turno se consulta al entrar por lo mismo que el pin: el
  // broadcast solo alcanza a quien ya estaba conectado. setIniciativaLocal
  // (y no el setIniciativa a secas) porque también tiene que dejar bien
  // iniciativaRef: si no, el master que recarga reenvía un "vacío" viejo en
  // cuanto otro se conecta, y le borra la barra de turno a los entrenadores.
  useEffect(() => {
    if (!id) return
    apiFetch(`/partida/${id}/iniciativa`).then(r => r.json())
      .then(d => setIniciativaLocal(d?.iniciativa ?? null))
      .catch(() => {})
  }, [id, resync, setIniciativaLocal])

  // Historial de actividad: se persiste desde 2026-09-28, así que se trae al
  // conectarse (server ya lo devuelve masajeado según el rol de quien pide).
  // Sin ref que reenviar a quien se una después: cada cliente lo consulta
  // solo, no hace falta que nadie se lo reenvíe por broadcast.
  useEffect(() => {
    if (!id) return
    apiFetch(`/partida/${id}/log`).then(r => r.json())
      .then(d => setLogLocal(Array.isArray(d) ? d.map(e => ({ text: e.texto, role: e.role, time: e.time, tipo: e.tipo ?? null })) : []))
      .catch(() => {})
  }, [id, resync, setLogLocal])

  // Terminar el turno propio. La regla de quién puede la aplica el servidor;
  // aquí solo se difunde lo que respondió.
  const terminarTurno = useCallback(async () => {
    setTurnoBusy(true)
    try {
      const res = await apiFetch(`/partida/${id}/iniciativa/turno`, {
        method: 'PATCH', body: JSON.stringify({ direccion: 'siguiente' }),
      })
      if (res.ok) sendIniciativa((await res.json())?.iniciativa ?? null)
    } catch { /* si falla, el turno sigue donde estaba */ }
    finally { setTurnoBusy(false) }
  }, [id, sendIniciativa, setTurnoBusy])

  return {
    terminarTurno,
  }
}
