// Llamadas al servidor de los efectos con duración y las casillas de acción.
// Las reglas puras están en efectos.js.
import { apiFetch } from '../api'

export const listarEfectos = (partidaId) =>
  apiFetch(`/partida/${partidaId}/efectos`).then(r => (r.ok ? r.json() : [])).then(d => (Array.isArray(d) ? d : [])).catch(() => [])

export const crearEfecto = (partidaId, datos) =>
  apiFetch(`/partida/${partidaId}/efectos`, { method: 'POST', body: JSON.stringify(datos) })
    .then(r => (r.ok ? r.json() : null)).catch(() => null)

export const quitarEfecto = (partidaId, idEfecto) =>
  apiFetch(`/partida/${partidaId}/efectos/${idEfecto}`, { method: 'DELETE' }).then(r => r.ok).catch(() => false)

export const marcarCasillas = (partidaId, patch) =>
  apiFetch(`/partida/${partidaId}/iniciativa/acciones`, { method: 'PATCH', body: JSON.stringify(patch) })
    .then(r => (r.ok ? r.json() : null)).catch(() => null)
