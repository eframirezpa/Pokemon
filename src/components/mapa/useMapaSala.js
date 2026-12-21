// El mapa puesto en la mesa y sus tokens: se guarda en la BD y el canal de la
// partida adelanta cada cambio a quien ya está dentro (el mismo patrón que la
// iniciativa o el clima). Al entrar o reconectar se relee.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../../api'
import { conToken, sinToken } from '../../lib/mapa'
import { tm } from './textos'

export function useMapaSala({ id, resync, onMapa, sendMapa }) {
  const [estado, setEstado] = useState({ mapa: null, tokens: [], listo: false })
  const [aviso, setAviso] = useState(null)   // { texto, at }
  const mapaId = estado.mapa?.id ?? null
  const mapaIdRef = useRef(null)
  useEffect(() => { mapaIdRef.current = mapaId }, [mapaId])

  const cargar = useCallback(async () => {
    try {
      const res = await apiFetch(`/partida/${id}/mapa`)
      if (!res.ok) return
      const d = await res.json()
      setEstado({ mapa: d.mapa ?? null, tokens: d.tokens || [], listo: true })
    } catch { /* sin red: se relee al volver (resync) */ }
  }, [id])

  useEffect(() => { cargar() }, [cargar, resync])

  // Lo que hacen los demás. Un movimiento de otro mapa (alguien que aún no se
  // enteró del cambio) no se aplica.
  useEffect(() => onMapa((p) => {
    if (p?.t === 'recargar') { cargar(); return }
    if (p?.mapa == null || p.mapa !== mapaIdRef.current) return
    if (p.t === 'token' && p.token) setEstado(e => ({ ...e, tokens: conToken(e.tokens, p.token) }))
    else if (p.t === 'quita') setEstado(e => ({ ...e, tokens: sinToken(e.tokens, p.tipo, p.ref) }))
  }), [onMapa, cargar])

  const fallo = async (res) => {
    const d = await res.json().catch(() => null)
    setAviso({ texto: d?.error || tm('noSePudo'), at: Date.now() })
    await cargar()   // lo que se adelantó en pantalla vuelve a lo guardado
  }

  /** Coloca o mueve: se ve de inmediato y se confirma con el servidor */
  const mover = useCallback(async (tipo, ref, col, fila, lado = 1) => {
    const m = mapaIdRef.current
    if (m == null) return
    setEstado(e => ({ ...e, tokens: conToken(e.tokens, { tipo, ref, col, fila, lado }) }))
    try {
      const res = await apiFetch(`/partida/${id}/mapa/token`, { method: 'PUT', body: JSON.stringify({ tipo, ref, col, fila }) })
      if (!res.ok) return fallo(res)
      const token = await res.json()
      setEstado(e => ({ ...e, tokens: conToken(e.tokens, token) }))
      sendMapa({ t: 'token', mapa: m, token })
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  const quitar = useCallback(async (tipo, ref) => {
    const m = mapaIdRef.current
    if (m == null) return
    setEstado(e => ({ ...e, tokens: sinToken(e.tokens, tipo, ref) }))
    try {
      const res = await apiFetch(`/partida/${id}/mapa/token`, { method: 'DELETE', body: JSON.stringify({ tipo, ref }) })
      if (!res.ok) return fallo(res)
      sendMapa({ t: 'quita', mapa: m, tipo, ref })
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  /** DM: pone un mapa en la mesa (null lo quita) y avisa a todos */
  const poner = useCallback(async (id_mapa) => {
    try {
      const res = await apiFetch(`/partida/${id}/mapa/activo`, { method: 'PATCH', body: JSON.stringify({ id_mapa }) })
      if (!res.ok) return false
      const d = await res.json()
      setEstado({ mapa: d.mapa ?? null, tokens: d.tokens || [], listo: true })
      sendMapa({ t: 'recargar' })
      return true
    } catch { return false }
  }, [id, sendMapa])

  /** DM: cambió algo del mapa puesto (cuadrícula, borrado): todos lo releen */
  const avisarCambio = useCallback(() => { sendMapa({ t: 'recargar' }); return cargar() }, [sendMapa, cargar])

  return { ...estado, aviso, mover, quitar, poner, avisarCambio }
}

/** Nombres, caras, vida y estados de la party, que la sala ya sabe pedir. Se relee cuando alguien avisa de un cambio. */
export function usePartyMapa({ id, activo, resync, partyUpdatedAt, partyLocalAt = 0, presentes }) {
  const [party, setParty] = useState([])
  const presentesClave = (presentes || []).map(p => p.personaje_id).filter(v => v != null).sort().join(',')
  useEffect(() => {
    if (!id || !activo) return
    let vigente = true
    apiFetch(`/personaje/party?id_partida=${id}`).then(r => (r.ok ? r.json() : []))
      .then(d => { if (vigente) setParty(Array.isArray(d) ? d : []) }).catch(() => {})
    return () => { vigente = false }
  }, [id, activo, resync, partyUpdatedAt, partyLocalAt, presentesClave])
  return party
}
