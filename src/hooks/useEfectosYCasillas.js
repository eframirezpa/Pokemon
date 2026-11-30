// Efectos con duración (recordatorios) y casillas de acción del turno.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect, useRef, useCallback } from 'react'
import { casillasDe, CASILLAS } from '../lib/efectos'
import { listarEfectos, crearEfecto, quitarEfecto, marcarCasillas } from '../lib/efectosApi'

export function useEfectosYCasillas({
  efectosAt, id, iniciativa, onEfectos, resync, sendEfectos, sendIniciativa, user,
}) {
  // ── Efectos con duración (recordatorios; lib/efectos.js) ──
  // Están en la BD: se releen al entrar, al reconectar, cuando alguien avisa
  // de un cambio y al pasar de turno (el servidor quita los que caducan).
  const [efectos, setEfectos] = useState([])
  const turnoClave = iniciativa ? `${iniciativa.estado}-${iniciativa.ronda}-${iniciativa.turno}` : 'sin'
  useEffect(() => {
    if (!id) return
    let vigente = true
    listarEfectos(id).then(l => { if (vigente) setEfectos(l) })
    return () => { vigente = false }
  }, [id, resync, efectosAt, turnoClave])
  useEffect(() => { onEfectos?.(efectos) }, [efectos, onEfectos])
  const ponerEfecto = useCallback(async (datos) => {
    const e = await crearEfecto(id, datos)
    if (e) sendEfectos()
    return e
  }, [id, sendEfectos])
  const sacarEfecto = useCallback(async (idEfecto) => {
    if (await quitarEfecto(id, idEfecto)) sendEfectos()
  }, [id, sendEfectos])

  // ── Casillas de acción (acción, adicional, reacción, movimiento) ──
  // Van dentro de la iniciativa. Cada quien marca las suyas; al lanzar algo se
  // marcan solas y, si ya estaban gastadas, solo se avisa: el DM a veces
  // concede una acción de más.
  const miClaveTurno = `u${user?.user_id}`
  const iniciativaViva = useRef(iniciativa)
  useEffect(() => { iniciativaViva.current = iniciativa }, [iniciativa])
  const [avisoCasilla, setAvisoCasilla] = useState(null)
  useEffect(() => {
    if (!avisoCasilla) return
    const t = setTimeout(() => setAvisoCasilla(null), 4500)
    return () => clearTimeout(t)
  }, [avisoCasilla])
  const cambiarCasillas = useCallback(async (patch) => {
    const r = await marcarCasillas(id, patch)
    if (r?.iniciativa) sendIniciativa(r.iniciativa)
  }, [id, sendIniciativa])
  const gastarCasilla = useCallback((casilla, que = '') => {
    const ini = iniciativaViva.current
    if (!casilla || ini?.estado !== 'activa') return
    if (!(ini.participantes || []).some(p => p.clave === miClaveTurno)) return
    const def = CASILLAS.find(c => c.clave === casilla)
    if (!def) return
    if (casillasDe(ini, miClaveTurno)[casilla]) {
      setAvisoCasilla({ texto: `Ya habías gastado tu ${def.largo.toLowerCase()} este turno${que ? ` (${que})` : ''}`, at: Date.now() })
      return
    }
    cambiarCasillas({ [casilla]: true })
  }, [miClaveTurno, cambiarCasillas])

  return {
    avisoCasilla, cambiarCasillas, efectos, gastarCasilla, miClaveTurno, ponerEfecto, sacarEfecto,
    turnoClave,
  }
}
