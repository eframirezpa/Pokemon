import { useState, useEffect, useRef, useCallback } from 'react'
import { sonar } from '../lib/sonidos'
import { sinMovimiento } from '../lib/preferencias'
import { TYPE_COLORS as COLORES_TIPO } from '../lib/partidaShared'
import { marcarMapa, MARCA_DE_TIPO } from '../lib/marcasMapa'

// Ataques con animación propia en vez de la bola de color (components/partida/FuegoFx.jsx)
// Tipos con animación propia (FuegoFx, TipoFx) en vez de la bola de color. La lista de TipoFx se repite aquí
// para no traer el componente al hook.
const CON_FX = ['Fire', 'Water', 'Ice', 'Electric', 'Grass', 'Poison', 'Ground', 'Rock']
// (los de área no vuelan objetivo por objetivo: se rematan al final con la ráfaga del mapa)
const esDeFuego = (a) => CON_FX.includes(a?.type) && !a.enArea && !a.curacion && !a.pifia && !!a.objetivoClave
const centroDe = (clave) => {
  const el = clave ? document.querySelector(`[data-fig="${clave}"]`) : null
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.4 }
}

/**
 * Animaciones y sonidos de la mesa que no cambian nada del juego: el ataque
 * con dirección, el golpe sobre el objetivo, los rótulos de ronda, turno y
 * subida de nivel, y los sonidos de lo que va llegando.
 *
 * Vivía dentro de PartidaRoom; salió aquí para que la sala se quede con la
 * lógica del juego. Devuelve lo que hay que pintar (lo pinta <CapasFx>).
 *
 *   lastAttack      — el último ataque difundido (trae origenClave/objetivoClave)
 *   iniciativa      — para anunciar rondas y turnos
 *   log             — el registro: de ahí salen subidas de nivel y evoluciones
 *   masterMessage   — el mensaje del DM (suena cuando cambia)
 *   fxMesa          — animaciones cortas que llegan por el canal
 *   resultadoAtaque — al jugador que atacó: si falló, suena
 */
export function useFxSala({ lastAttack, isMaster, iniciativa, user, log, masterMessage, fxMesa, onFxMesa, resultadoAtaque, sendActivity }) {
  // Ataque con dirección: una bola del color del tipo vuela del atacante al
  // objetivo (se miden en pantalla por su `data-fig`), y el objetivo se sacude.
  const [proyectil, setProyectil] = useState(null)   // { x, y, dx, dy, color, fase, id }
  const [golpeados, setGolpeados] = useState(() => new Set())
  const [rotuloGolpe, setRotuloGolpe] = useState(null) // { x, y, texto, tono, id }
  const [temblor, setTemblor] = useState(0)
  useEffect(() => {
    if (!lastAttack || isMaster) return
    const a = lastAttack
    const ts = []
    const centro = (clave) => {
      const el = clave ? document.querySelector(`[data-fig="${clave}"]`) : null
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height * 0.4 }
    }
    // Sonido al impactar (la pifia ya tiene el suyo)
    ts.push(setTimeout(() => {
      if (a.pifia) return
      sonar(a.curacion ? 'curacion' : a.critico ? 'critico' : 'golpe')
      if (a.relacion === 'vulnerable') setTimeout(() => sonar('eficaz'), 220)
    }, 600))
    if (a.objetivoClave && !a.pifia) {
      // A los 600 ms: es cuando el sprite del centro termina su salto
      ts.push(setTimeout(() => {
        const desde = centro(a.origenClave) || { x: window.innerWidth / 2, y: window.innerHeight / 2 }
        const hasta = centro(a.objetivoClave)
        if (!hasta) return
        const color = COLORES_TIPO[a.type]?.bg || '#E2D8E4'
        const idFx = Date.now()
        if (!sinMovimiento() && !a.curacion && !a.enArea && !esDeFuego(a)) setProyectil({ ...desde, dx: hasta.x - desde.x, dy: hasta.y - desde.y, color, fase: 'vuelo', id: idFx })
        ts.push(setTimeout(() => {
          setProyectil(pr => (pr && pr.id === idFx ? { ...pr, x: hasta.x, y: hasta.y, dx: 0, dy: 0, fase: 'impacto' } : pr))
          setGolpeados(g => new Set(g).add(a.objetivoClave))
          const texto = a.critico ? '¡Crítico!' : a.relacion === 'vulnerable' ? '¡Muy eficaz!' : a.relacion === 'resistente' ? 'Poco eficaz' : a.relacion === 'inmune' ? 'No le afecta' : null
          if (texto) setRotuloGolpe({ x: hasta.x, y: hasta.y - 46, texto, tono: a.critico || a.relacion === 'vulnerable' ? 'fuerte' : 'flojo', id: idFx })
          if (a.critico) setTemblor(idFx)
        }, sinMovimiento() ? 0 : 460))
        ts.push(setTimeout(() => {
          setProyectil(pr => (pr && pr.id === idFx ? null : pr))
          setGolpeados(g => { const n = new Set(g); n.delete(a.objetivoClave); return n })
        }, 950))
        ts.push(setTimeout(() => setRotuloGolpe(r => (r && r.id === idFx ? null : r)), 2000))
      }, 600))
    }
    return () => ts.forEach(clearTimeout)
  }, [lastAttack, isMaster])

  // Fuego: llamas de verdad del atacante al objetivo, y la marca quemada en el terreno del mapa.
  // También en la pantalla del DM (que no ve la bola de los demás ataques).
  const [fuego, setFuego] = useState(null)   // { x, y, dx, dy, id, tipo }: la animación propia del tipo (no solo Fire)
  useEffect(() => {
    const a = lastAttack
    if (!esDeFuego(a) || sinMovimiento()) return
    const ts = [setTimeout(() => {
      const hasta = centroDe(a.objetivoClave)
      if (!hasta) return
      const desde = centroDe(a.origenClave) || { x: window.innerWidth / 2, y: window.innerHeight / 2 }
      setFuego({ ...desde, dx: hasta.x - desde.x, dy: hasta.y - desde.y, id: Date.now(), tipo: a.type })
      if (a.type === 'Fire') sonar('fuego')
    }, 600)]
    return () => ts.forEach(clearTimeout)
  }, [lastAttack])
  const apagarFuego = useCallback(() => setFuego(null), [])

  // Lo que el ataque deja en el terreno del mapa, según su tipo (quemadura, hielo, charco, maticas…): al impactar.
  // En todas las pantallas, también la del DM.
  useEffect(() => {
    const a = lastAttack, tipo = MARCA_DE_TIPO[a?.type]
    if (!tipo || !a.objetivoClave || a.curacion || a.pifia || a.enArea) return
    const t = setTimeout(() => marcarMapa({ clave: a.objetivoClave, tipo }), 1060)
    return () => clearTimeout(t)
  }, [lastAttack])

  // Sacudida de la sala al entrar un crítico: la clase se quita sola
  useEffect(() => {
    if (!temblor) return
    const t = setTimeout(() => setTemblor(0), 500)
    return () => clearTimeout(t)
  }, [temblor])

  // Rótulo que cruza la pantalla: cambio de ronda, turno propio de otro, nivel
  const [rotulo, setRotulo] = useState(null) // { texto, sub, tono, id }
  const mostrarRotulo = useCallback((r) => { setRotulo({ ...r, id: Date.now() + Math.random() }) }, [])
  useEffect(() => {
    if (!rotulo) return
    const t = setTimeout(() => setRotulo(null), rotulo.largo ? 5000 : 2000)
    return () => clearTimeout(t)
  }, [rotulo])
  const rondaVista = useRef(null)
  const turnoRotulo = useRef(null)
  useEffect(() => {
    if (iniciativa?.estado !== 'activa') { rondaVista.current = null; turnoRotulo.current = null; return }
    const r = Number(iniciativa.ronda) || 1
    const t = Number(iniciativa.turno) || 0
    const antesR = rondaVista.current, antesT = turnoRotulo.current
    rondaVista.current = r; turnoRotulo.current = `${r}.${t}`
    // Al entrar o recargar no se anuncia nada: solo los cambios en vivo
    if (antesR == null) return
    if (r > antesR) {
      mostrarRotulo({ texto: `Ronda ${r}`, sub: 'Empieza una ronda nueva', tono: 'ronda' }); sonar('ronda')
      // Queda como separador en el registro; lo escribe solo el DM
      if (isMaster) sendActivity(`Ronda ${r}`, 'master', 'ronda')
      return
    }
    if (antesT !== `${r}.${t}`) {
      const quien = (iniciativa.participantes || [])[t]
      // El turno propio ya tiene su aviso (barra que late y sonido)
      if (quien && String(quien.user_id) !== String(user?.user_id)) {
        mostrarRotulo({ texto: quien.es_master ? 'Turno del DM' : `Turno de ${quien.nombre}`, tono: 'turno', largo: true })
      }
    }
  }, [iniciativa, user?.user_id, mostrarRotulo, isMaster, sendActivity])

  // Lo que llega por el registro y merece sonido o rótulo
  const logVistoFx = useRef(null)
  useEffect(() => {
    const n = log.length
    const antes = logVistoFx.current
    logVistoFx.current = n
    // La primera carga (el historial) no suena
    if (antes == null || n <= antes || n - antes > 3) return
    for (const e of log.slice(antes)) {
      if (e.tipo === 'nivel') { mostrarRotulo({ texto: '¡Sube de nivel!', sub: e.text, tono: 'nivel' }); sonar('nivel') }
      else if (e.tipo === 'evolucion') sonar('evolucion')
    }
  }, [log, mostrarRotulo])

  // Mensaje nuevo del DM (no el de bienvenida ni el propio)
  const mensajeVisto = useRef(null)
  useEffect(() => {
    const antes = mensajeVisto.current
    mensajeVisto.current = masterMessage
    if (antes != null && antes !== masterMessage && !isMaster) sonar('mensaje')
  }, [masterMessage, isMaster])

  // Animaciones cortas de la mesa que llegan por el canal
  useEffect(() => {
    if (!fxMesa) return
    if (fxMesa.tipo === 'debilitado') sonar('debilitado')
    else if (fxMesa.tipo === 'estado') sonar('estado')
    onFxMesa?.(fxMesa)
  }, [fxMesa, onFxMesa])

  // Al jugador que atacó: si falló, el silbido
  useEffect(() => {
    if (resultadoAtaque && resultadoAtaque.acierto === false && !isMaster) sonar('fallo')
  }, [resultadoAtaque, isMaster])

  return { proyectil, golpeados, rotuloGolpe, temblor, rotulo, fuego, apagarFuego }
}
