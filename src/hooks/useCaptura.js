// Atrapar Pokémon: panel de lanzamiento, tirada de captura automática y su animación.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api'
import { registrarIntervencion } from '../lib/xpMesa'
import { xpAlAtrapar, textoXpCaptura } from '../lib/xpAtrapar'

export function useCaptura({
  activePokemons, bloqueoEntrenador, capturaAuto, capturaFx, gastarCasilla, id, isMaster,
  personajeId, removePokemonLocal, sendActivity, sendCaptura, sendCapturaFx, sendMasterMessage,
  sendPartyUpdateTotal, setCapturaFx,
}) {
  // ── Atrapar Pokémon: pokébolas del trainer, panel de lanzamiento y animación ──
  const [pokeballs, setPokeballs]   = useState([])   // items tipo pokeball con cantidad > 0
  const [throwTarget, setThrowTarget] = useState(null) // Pokémon del master al que se apunta
  const [throwFx, setThrowFx]       = useState(null) // animación en curso
  const [throwing, setThrowing]     = useState(false)
  // Captura automática: pokébola elegida esperando la tirada, y el resultado
  // propio pendiente de anunciar cuando termine la animación
  const [capturaPrep, setCapturaPrep] = useState(null) // { target, ball }
  const capturaPropiaRef = useRef(null)

  const loadPokeballs = useCallback(() => {
    if (isMaster || personajeId == null) return
    apiFetch(`/personaje/${personajeId}/equipo`).then(r => r.json())
      .then(d => setPokeballs((Array.isArray(d) ? d : [])
        .filter(it => it.item_type === 'pokeball' && Number(it.cantidad) > 0)))
      .catch(() => setPokeballs([]))
  }, [isMaster, personajeId])
  useEffect(() => { loadPokeballs() }, [loadPokeballs])

  const hasPokeballs = !isMaster && personajeId != null && pokeballs.length > 0

  // Al abrir el panel se recarga la mochila: las cantidades pudieron cambiar
  // Lanzar una pokébola es una acción: incapacitado (Dormido, Congelado,
  // Paralizado con 1) no puede, y se le dice por qué
  const [avisoBloqueo, setAvisoBloqueo] = useState(null)
  const openThrowPanel = (p) => {
    if (bloqueoEntrenador) { setAvisoBloqueo(bloqueoEntrenador); return }
    loadPokeballs(); setThrowTarget(p)
  }

  // El panel se cierra solo si el master guarda al Pokémon o lo quita del campo
  const liveThrowTarget = throwTarget && activePokemons.some(p => p.uid === throwTarget.uid && !p.inBall)
    ? throwTarget : null
  // Sprite del icono junto al Pokémon: el de la pokébola más común que lleve encima
  const ballIcon = pokeballs[0]?.item_media_sprite || null

  // Lanza la pokébola elegida: cierra el panel, descuenta 1 y dispara la animación
  const throwBall = async (ball) => {
    if (throwing || !throwTarget) return
    // Con la captura automática no se lanza todavía: primero la tirada. La
    // pokébola la descuenta el servidor al resolver, no aquí.
    // Lanzar la pokébola gasta la acción del turno
    gastarCasilla('accion', 'lanzar la pokébola')
    if (capturaAuto) {
      setCapturaPrep({ target: throwTarget, ball })
      setThrowTarget(null)
      return
    }
    setThrowing(true)
    const target = throwTarget
    setThrowTarget(null)
    // Experiencia en mesa: la Poké Ball cuenta como intervención. Con la
    // captura automática la anota el servidor al resolver.
    registrarIntervencion(id, { tipo: 'pokemon', uid: target.uid }, { personajeId, tipo: 'pokebola' })

    // Mide origen (icono del jugador) y destino (tarjeta del Pokémon) en pantalla
    const origin = document.querySelector('[data-throw-origin]')?.getBoundingClientRect()
    const dest   = document.querySelector(`[data-throw-target="${target.uid}"]`)?.getBoundingClientRect()
    if (origin && dest) {
      const from = { x: origin.left + origin.width / 2, y: origin.top + origin.height / 2 }
      const to   = { x: dest.left + dest.width / 2,     y: dest.top + dest.height / 2 }
      setThrowFx({ sprite: ball.item_media_sprite, from, dx: to.x - from.x, dy: to.y - from.y })
      setTimeout(() => setThrowFx(null), 950)
    }

    // Descuenta una unidad del item lanzado
    const restante = Math.max(0, Number(ball.cantidad) - 1)
    setPokeballs(prev => prev.map(b => b.id_personaje_equipo === ball.id_personaje_equipo
      ? { ...b, cantidad: restante } : b).filter(b => Number(b.cantidad) > 0))
    try {
      await apiFetch(`/personaje/${personajeId}/equipo/${ball.id_personaje_equipo}`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: restante }) })
    } catch { loadPokeballs() }
    setThrowing(false)
  }

  // El servidor ya resolvió: se ajusta la mochila y arranca la animación para
  // toda la mesa. El anuncio espera a que termine, para no adelantar el final.
  const onCapturaResuelta = (r, target) => {
    setCapturaPrep(null)
    setPokeballs(prev => prev.map(b => b.id_personaje_equipo === capturaPrep?.ball?.id_personaje_equipo
      ? { ...b, cantidad: r.bola.restante } : b).filter(b => Number(b.cantidad) > 0))
    capturaPropiaRef.current = r
    sendCapturaFx({
      uid: r.uid, exito: r.exito,
      bola: r.bola.sprite, nombreBola: r.bola.nombre,
      sprite: target.sprite, talla: target.talla, oculto: r.oculto,
      trainer: r.nombre_personaje,
      // Oculto: la mesa no se entera de qué era, ni aunque lo atrape
      pokemon: r.oculto ? null : r.pokemon,
    })
  }

  // Fin de la animación, en cada pantalla: si lo atrapó, sale del campo. Solo
  // quien lanzó anuncia; la línea del historial ya la guardó el servidor.
  const onCapturaFxFin = () => {
    const fx = capturaFx
    setCapturaFx(null)
    if (!fx) return
    // El Pokémon antes de que salga del campo: su nivel y SR dan la experiencia
    const capturado = fx.exito ? activePokemons.find(p => p.uid === fx.uid) : null
    if (fx.exito) removePokemonLocal(fx.uid)
    const propia = capturaPropiaRef.current
    if (!propia || propia.uid !== fx.uid) return
    capturaPropiaRef.current = null
    sendActivity(propia.texto, 'trainer', 'captura', false)
    if (propia.exito) {
      if (capturado) {
        const texto = textoXpCaptura(propia.oculto ? null : propia.pokemon, xpAlAtrapar(capturado.level, capturado.sr))
        sendMasterMessage(texto)
        sendActivity(texto, 'master', 'experiencia')
      }
      sendCaptura(propia.nombre_personaje, propia.oculto ? null : propia.pokemon)
      sendPartyUpdateTotal()
    }
  }

  return {
    avisoBloqueo, ballIcon, capturaPrep, hasPokeballs, liveThrowTarget, loadPokeballs,
    onCapturaFxFin, onCapturaResuelta, openThrowPanel, pokeballs, setAvisoBloqueo, setCapturaPrep,
    setThrowTarget, throwBall, throwFx, throwing,
  }
}
