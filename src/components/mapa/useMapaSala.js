// El mapa puesto en la mesa y sus tokens: se guarda en la BD y el canal de la
// partida adelanta cada cambio a quien ya está dentro (el mismo patrón que la
// iniciativa o el clima). Al entrar o reconectar se relee.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../../api'
import { capaEntera, conToken, dimensiones, escribirCapa, huellaEnCapa, leerCapa, pintarCapa, sinToken } from '../../lib/mapa'
import { tm } from './textos'

export function useMapaSala({ id, resync, onMapa, sendMapa, onOportunidad = null, onPeligro = null }) {
  // (token movido, [{ tipo, ref }] a quién le da un ataque de oportunidad): lo mueva quien lo mueva
  const oportunidadRef = useRef(onOportunidad)
  useEffect(() => { oportunidadRef.current = onOportunidad })
  // (token): acaba de entrar en terreno peligroso, lo mueva quien lo mueva (al DM le toca decidir el daño)
  const peligroRef = useRef(onPeligro)
  useEffect(() => { peligroRef.current = onPeligro })
  // niebla y zonas van como llegan (base64 o null); zonas solo le llega al DM
  const [estado, setEstado] = useState({ mapa: null, tokens: [], niebla: null, zonas: null, dificil: null, muro: null, agua: null, peligro: null, cobertura: null, abismo: null, figuras: [], visible: true, listo: false })
  // La medida que el DM está tomando: { a, b } casillas. No se guarda: pasa y se va
  const [regla, setRegla] = useState(null)
  // El área de un ataque que alguien está apuntando: { forma, casillas, origen, dir }. Tampoco se guarda
  const [areaAjena, setAreaAjena] = useState(null)
  const [areaFx, setAreaFx] = useState(null)   // { area, tipo, id }: el remate de un ataque de área
  const [aviso, setAviso] = useState(null)   // { texto, at }
  // Sube cada vez que el DM repite la revelación del mapa para todos (Revelacion.jsx)
  const [revelacion, setRevelacion] = useState(0)
  const mapaId = estado.mapa?.id ?? null
  const mapaIdRef = useRef(null)
  useEffect(() => { mapaIdRef.current = mapaId }, [mapaId])

  const cargar = useCallback(async () => {
    try {
      const res = await apiFetch(`/partida/${id}/mapa`)
      if (!res.ok) return
      const d = await res.json()
      setEstado({ mapa: d.mapa ?? null, tokens: d.tokens || [], niebla: d.niebla ?? null, zonas: d.zonas ?? null, dificil: d.dificil ?? null, muro: d.muro ?? null, agua: d.agua ?? null, peligro: d.peligro ?? null, cobertura: d.cobertura ?? null, abismo: d.abismo ?? null, figuras: d.figuras || [], visible: d.visible !== false, listo: true })
    } catch { /* sin red: se relee al volver (resync) */ }
  }, [id])

  useEffect(() => { cargar() }, [cargar, resync])

  // Lo que hacen los demás. Un movimiento de otro mapa (alguien que aún no se
  // enteró del cambio) no se aplica.
  // Cada brochazo del DM avisa a todos: se juntan los seguidos en una sola relectura del mapa
  const relojCarga = useRef(null)
  const cargarLuego = useCallback(() => {
    clearTimeout(relojCarga.current)
    relojCarga.current = setTimeout(() => cargar(), 350 + Math.random() * 250)
  }, [cargar])
  useEffect(() => () => clearTimeout(relojCarga.current), [])
  useEffect(() => onMapa((p) => {
    if (p?.t === 'recargar') { cargar(); return }
    if (p?.mapa == null || p.mapa !== mapaIdRef.current) return
    if (p.t === 'token' && p.token) {
      setEstado(e => ({ ...e, tokens: conToken(e.tokens, p.token) }))
      if (p.oportunidad?.length) oportunidadRef.current?.(p.token, p.oportunidad)
      if (p.peligro) peligroRef.current?.(p.token)
    }
    else if (p.t === 'quita') setEstado(e => ({ ...e, tokens: sinToken(e.tokens, p.tipo, p.ref) }))
    // Solo la niebla viaja por el canal: las zonas prohibidas no salen de la pantalla del DM
    // La niebla se pone al instante y además se relee: lo que deja a la vista (criaturas, terreno)
    // no viaja por el canal, lo entrega el servidor a cada uno según lo que puede ver
    else if (p.t === 'capa' && p.capa === 'niebla') { setEstado(e => ({ ...e, niebla: p.datos ?? null })); cargarLuego() }
    else if (p.t === 'capa') cargarLuego()   // terreno difícil y muros: cada pantalla relee lo suyo
    else if (p.t === 'regla') setRegla(p.a && p.b ? { a: p.a, b: p.b } : null)
    else if (p.t === 'area') setAreaAjena(p.area || null)
    else if (p.t === 'revelacion') setRevelacion(n => n + 1)
    else if (p.t === 'areafx' && p.area) setAreaFx({ area: p.area, tipo: p.tipo || null, id: Date.now() })
  }), [onMapa, cargar, cargarLuego])

  // Lo del DM que queda bajo la niebla no se difunde: a los demás se les dice
  // solo que ese token ya no está a la vista (etapa 7)
  const estadoRef = useRef(estado)
  useEffect(() => { estadoRef.current = estado })
  const difundirToken = (m, token, extra = {}) => {
    const e = estadoRef.current
    const { cols, filas } = e.mapa ? dimensiones(e.mapa) : { cols: 0, filas: 0 }
    const tapado = token.tipo === 'campo' && !huellaEnCapa(leerCapa(e.niebla, cols, filas), cols, token.col, token.fila, token.lado || 1, false)
    sendMapa(tapado ? { t: 'quita', mapa: m, tipo: token.tipo, ref: token.ref } : { t: 'token', mapa: m, token, ...extra })
  }

  const fallo = async (res) => {
    const d = await res.json().catch(() => null)
    setAviso({ texto: d?.error || tm('noSePudo'), at: Date.now() })
    await cargar()   // lo que se adelantó en pantalla vuelve a lo guardado
  }

  /** Coloca o mueve: se ve de inmediato y se confirma con el servidor */
  const mover = useCallback(async (tipo, ref, col, fila, lado = 1, modo = null) => {
    const m = mapaIdRef.current
    if (m == null) return
    // Se adelanta en pantalla conservando lo demás del token (velocidad, gasto): lo corrige la respuesta
    setEstado(e => ({ ...e, tokens: conToken(e.tokens, { ...e.tokens.find(t => t.tipo === tipo && t.ref === ref), tipo, ref, col, fila, lado }) }))
    try {
      const res = await apiFetch(`/partida/${id}/mapa/token`, { method: 'PUT', body: JSON.stringify({ tipo, ref, col, fila, ...(modo ? { modo } : {}) }) })
      if (!res.ok) return fallo(res)
      const { oportunidad = [], peligro = false, ...token } = await res.json()
      setEstado(e => ({ ...e, tokens: conToken(e.tokens, token) }))
      difundirToken(m, token, { ...(oportunidad.length ? { oportunidad } : {}), ...(peligro ? { peligro: true } : {}) })
      if (oportunidad.length) oportunidadRef.current?.(token, oportunidad)
      if (peligro) peligroRef.current?.(token)
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  /**
   * Algo que hace un token en su turno: 'correr' (Dash: se mueve el doble), 'retirarse' (Disengage: no provoca),
   * 'levantarse' (de Derribado: media velocidad) o 'reaccion' (lo del DM gasta la suya). Devuelve si se pudo.
   */
  const accionToken = useCallback(async (que, tipo, ref) => {
    const m = mapaIdRef.current
    if (m == null) return false
    try {
      const res = await apiFetch(`/partida/${id}/mapa/token/${que}`, { method: 'POST', body: JSON.stringify({ tipo, ref }) })
      if (!res.ok) { fallo(res); return false }
      const token = await res.json()
      setEstado(e => ({ ...e, tokens: conToken(e.tokens, token) }))
      difundirToken(m, token)
      return true
    } catch { cargar(); return false }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])
  const correr = useCallback((tipo, ref) => accionToken('correr', tipo, ref), [accionToken])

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

  /** Un Pokémon volvió a su pokébola: el servidor ya borró su ficha; aquí se quita de la vista de todos */
  const soltar = useCallback((tipo, ref) => {
    const m = mapaIdRef.current
    if (m == null) return
    setEstado(e => ({ ...e, tokens: sinToken(e.tokens, tipo, ref) }))
    sendMapa({ t: 'quita', mapa: m, tipo, ref })
  }, [sendMapa])

  /** DM: deshace el último movimiento de un token (vuelve a donde estaba y recupera lo gastado) */
  const deshacer = useCallback(async (tipo, ref) => {
    const m = mapaIdRef.current
    if (m == null) return
    try {
      const res = await apiFetch(`/partida/${id}/mapa/token/deshacer`, { method: 'POST', body: JSON.stringify({ tipo, ref }) })
      if (!res.ok) return fallo(res)
      const token = await res.json()
      setEstado(e => ({ ...e, tokens: conToken(e.tokens, token) }))
      difundirToken(m, token)
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  /** DM: pone un mapa en la mesa (null lo quita) y avisa a todos */
  const poner = useCallback(async (id_mapa) => {
    try {
      const res = await apiFetch(`/partida/${id}/mapa/activo`, { method: 'PATCH', body: JSON.stringify({ id_mapa }) })
      if (!res.ok) return false
      const d = await res.json()
      setEstado({ mapa: d.mapa ?? null, tokens: d.tokens || [], niebla: d.niebla ?? null, zonas: d.zonas ?? null, dificil: d.dificil ?? null, muro: d.muro ?? null, agua: d.agua ?? null, peligro: d.peligro ?? null, cobertura: d.cobertura ?? null, abismo: d.abismo ?? null, figuras: d.figuras || [], visible: d.visible !== false, listo: true })
      sendMapa({ t: 'recargar' })
      return true
    } catch { return false }
  }, [id, sendMapa])

  /** DM: cambió algo del mapa puesto (cuadrícula, borrado): todos lo releen */
  /** DM: muestra u oculta a la mesa el mapa que tiene puesto, y avisa para que todos relean */
  const mostrar = useCallback(async (visible) => {
    try {
      const res = await apiFetch(`/partida/${id}/mapa/visible`, { method: 'PUT', body: JSON.stringify({ visible }) })
      if (!res.ok) return
      setEstado(e => ({ ...e, visible }))
      sendMapa({ t: 'recargar' })
    } catch { /* sin red: el botón queda como estaba */ }
  }, [id, sendMapa])

  const avisarCambio = useCallback(() => { sendMapa({ t: 'recargar' }); return cargar() }, [sendMapa, cargar])

  // Si el DM se desconecta a media medida, la regla no se queda colgada en las demás pantallas
  useEffect(() => {
    if (!regla) return
    const t = setTimeout(() => setRegla(null), 20000)
    return () => clearTimeout(t)
  }, [regla])
  useEffect(() => { setRegla(null) }, [mapaId])

  /**
   * DM: pinta una capa. `capa` 'niebla' (valor true = revelar) o 'zonas' (true = prohibir);
   * `rect` { col, fila, ancho, alto }, o sin él la capa entera. Se ve de inmediato y lo confirma el servidor.
   */
  const pintar = useCallback(async (capa, valor, rect = null) => {
    const m = mapaIdRef.current
    if (m == null) return
    setEstado(e => {
      if (!e.mapa) return e
      const { cols, filas } = dimensiones(e.mapa)
      const bits = rect ? pintarCapa(leerCapa(e[capa], cols, filas), cols, filas, rect, valor) : capaEntera(cols, filas, valor)
      return { ...e, [capa]: escribirCapa(bits) }
    })
    try {
      const res = await apiFetch(`/partida/${id}/mapa/capa`, { method: 'PUT', body: JSON.stringify(rect ? { capa, valor, rect } : { capa, valor, todo: true }) })
      if (!res.ok) return fallo(res)
      const d = await res.json()
      if (d.mapa !== mapaIdRef.current) return
      setEstado(e => ({ ...e, [capa]: d.datos ?? null }))
      // El terreno difícil no viaja: cada pantalla relee el suyo (el de lo que tiene revelado)
      if (capa !== 'zonas') sendMapa(capa === 'niebla' ? { t: 'capa', mapa: m, capa, datos: d.datos ?? null } : { t: 'capa', mapa: m, capa })
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  /** DM: deja las figuras pintadas sobre el mapa (la lista entera). Se ve de inmediato y lo confirma el servidor. */
  const dibujar = useCallback(async (figuras) => {
    const m = mapaIdRef.current
    if (m == null) return
    setEstado(e => ({ ...e, figuras }))
    try {
      const res = await apiFetch(`/partida/${id}/mapa/figuras`, { method: 'PUT', body: JSON.stringify({ figuras }) })
      if (!res.ok) return fallo(res)
      const d = await res.json()
      if (d.mapa !== mapaIdRef.current) return
      setEstado(e => ({ ...e, figuras: d.figuras || [] }))
      sendMapa({ t: 'capa', mapa: m, capa: 'figuras' })   // cada pantalla relee las que puede ver
    } catch { cargar() }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fallo solo usa cargar y setAviso
  }, [id, sendMapa, cargar])

  /** DM: lo que va midiendo ({ a, b } casillas, o null al soltar) se ve en todas las pantallas */
  const medir = useCallback((r) => {
    const m = mapaIdRef.current
    if (m != null) sendMapa(r ? { t: 'regla', mapa: m, a: r.a, b: r.b } : { t: 'regla', mapa: m })
  }, [sendMapa])

  /** DM: la revelación del mapa, otra vez y en todas las pantallas (también en la suya) */
  const revelar = useCallback(() => {
    const m = mapaIdRef.current
    if (m == null) return
    sendMapa({ t: 'revelacion', mapa: m })
    setRevelacion(n => n + 1)
  }, [sendMapa])

  /** Remate de un ataque de área: la ráfaga de animaciones y la marca, en todas las pantallas (también en esta) */
  const rematarArea = useCallback((area, tipo) => {
    const m = mapaIdRef.current
    if (m == null || !area) return
    sendMapa({ t: 'areafx', mapa: m, area, tipo: tipo || null })
    setAreaFx({ area, tipo: tipo || null, id: Date.now() })
  }, [sendMapa])

  /** El área que se está apuntando (o null al terminar) se ve en todas las pantallas */
  const mostrarArea = useCallback((area) => {
    const m = mapaIdRef.current
    if (m != null) sendMapa(area ? { t: 'area', mapa: m, area } : { t: 'area', mapa: m })
  }, [sendMapa])
  // Un área ajena que nadie cierra (se le cayó la conexión apuntando) no se queda para siempre
  useEffect(() => {
    if (!areaAjena) return
    const t = setTimeout(() => setAreaAjena(null), 60000)
    return () => clearTimeout(t)
  }, [areaAjena])

  return { ...estado, regla, areaAjena, areaFx, rematarArea, revelacion, revelar, mostrarArea, aviso, mover, correr, accionToken, quitar, soltar, deshacer, poner, mostrar, avisarCambio, pintar, dibujar, medir }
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
