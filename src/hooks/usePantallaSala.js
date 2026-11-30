// La sala fija a la pantalla, el registro que baja solo y el efecto visual de cada ataque.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { sonarPifia } from '../lib/sonidos'

export function usePantallaSala({
  isMaster, lastAttack, log, logEndRef, logOpen, logVisto, setLogOpen, setLogVisto,
}) {
  const [attackFx, setAttackFx] = useState(null)

  // En el celular la barra del navegador y los botones virtuales cambian el
  // alto visible; mientras se ajusta asomaba el fondo claro del body como una
  // franja blanca abajo. Durante la partida el fondo de la página es oscuro y
  // el documento no hace scroll: la sala va fija a la pantalla, y si algo
  // sobresalía el gesto arrastraba la página entera (se perdía la barra del
  // master y la actividad quedaba flotando).
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const prev = [body.style.backgroundColor, html.style.backgroundColor, body.style.overflow, html.style.overflow, body.style.overscrollBehavior]
    body.style.backgroundColor = '#111827'
    html.style.backgroundColor = '#111827'
    body.style.overflow = 'hidden'
    html.style.overflow = 'hidden'
    body.style.overscrollBehavior = 'none'
    return () => {
      [body.style.backgroundColor, html.style.backgroundColor, body.style.overflow, html.style.overflow, body.style.overscrollBehavior] = prev
    }
  }, [])

  useEffect(() => {
    // Solo la lista del registro: scrollIntoView también movía los contenedores
    // de afuera (y en el celular subía la sala entera)
    const lista = logEndRef.current?.parentElement
    if (lista) lista.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' })
  }, [log, logOpen, logEndRef])
  // Con el registro abierto, todo lo que llega ya se está viendo
  const nuevasLog = logOpen ? 0 : Math.max(0, log.length - logVisto)
  const abrirCerrarLog = () => { setLogVisto(log.length); setLogOpen(o => !o) }

  // Efecto visual del ataque: el Pokémon aparece al centro, salta y de ahí sale
  // el estallido del movimiento (1.2 s). Sin sprite queda solo el estallido.
  useEffect(() => {
    if (!lastAttack) return
    setAttackFx(lastAttack)
    // El crítico dura lo que la pantalla rota (PRUEBA): impacto a 0.6 s + 5 s
    const t = setTimeout(() => setAttackFx(null), lastAttack.critico ? 5600 : ((lastAttack.sprite || lastAttack.arma) ? 3000 : 1200))
    // Pifia: el trombón triste al aterrizar el salto, para quien ve el efecto
    const s = lastAttack.pifia && !isMaster ? setTimeout(sonarPifia, 600) : null
    return () => { clearTimeout(t); if (s) clearTimeout(s) }
  }, [lastAttack, isMaster])

  return {
    abrirCerrarLog, attackFx, nuevasLog,
  }
}
