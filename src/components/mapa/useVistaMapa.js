// Zoom y arrastre de un mapa dentro de su recuadro: rueda, arrastrar con un
// dedo o el ratón, y pellizcar con dos dedos. Un toque sin arrastre se entrega
// a `onToque` con el punto en píxeles de la imagen.
//
// Lo usan la vista del mapa y el editor de cuadrícula.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { acotar, aImagen, encajar, escalaDeEncaje, vistaInicial, zoomEn } from '../../lib/mapa'

// Menos que esto no es arrastrar: es un toque con el pulso normal de la mano
const UMBRAL = 6

// En pantallas angostas las casillas no arrancan más chicas que esto
const CELDA_MIN_CELULAR = 26

export function useVistaMapa({ clave, ancho, alto, celda = 0, foco = null, onToque = null }) {
  const ref = useRef(null)
  const [tam, setTam] = useState({ ancho: 0, alto: 0 })
  const [v, setV] = useState(null)   // { x, y, k }; null hasta medir el recuadro
  const punteros = useRef(new Map())
  const gesto = useRef(null)
  const encajado = useRef(null)
  const mapa = { ancho, alto }
  const focoRef = useRef(foco)
  // ¿Ya se abrió sobre lo propio? ¿Ya movió la vista el usuario?
  const enfocado = useRef(false)
  const tocado = useRef(false)
  useLayoutEffect(() => { focoRef.current = foco })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => setTam(p => (p.ancho === el.clientWidth && p.alto === el.clientHeight ? p : { ancho: el.clientWidth, alto: el.clientHeight }))
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Mapa nuevo: entero y centrado. Si solo cambió el recuadro, se conserva lo
  // que se estaba mirando, sin dejar que el mapa se salga.
  useLayoutEffect(() => {
    if (!tam.ancho || !tam.alto || !ancho || !alto) return
    const id = `${clave}:${ancho}x${alto}`
    if (encajado.current !== id) {
      encajado.current = id
      enfocado.current = !!focoRef.current
      tocado.current = false
      setV(vistaInicial(tam, { ancho, alto, celda }, { celdaMinPx: celda && tam.ancho < 600 ? CELDA_MIN_CELULAR : 0, foco: focoRef.current }))
    } else {
      setV(p => (p ? acotar({ ...p, k: Math.max(p.k, Math.min(1, escalaDeEncaje(tam, { ancho, alto }))) }, tam, { ancho, alto }) : p))
    }
  }, [tam, clave, ancho, alto, celda])

  // El token propio puede llegar después que el mapa (sale de la party, que
  // se pide aparte): la primera vez que aparece, y si nadie movió la vista,
  // se abre sobre él.
  const hayFoco = !!foco
  useLayoutEffect(() => {
    if (!hayFoco || enfocado.current || tocado.current || !tam.ancho || !tam.alto || !celda) return
    enfocado.current = true
    if (tam.ancho < 600) setV(vistaInicial(tam, { ancho, alto, celda }, { celdaMinPx: CELDA_MIN_CELULAR, foco: focoRef.current }))
  }, [hayFoco, tam, ancho, alto, celda])

  const rel = (e) => {
    const r = ref.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const dosDedos = () => {
    const [a, b] = [...punteros.current.values()]
    return { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, centro: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    tocado.current = true
    const p = rel(e)
    punteros.current.set(e.pointerId, p)
    try { ref.current.setPointerCapture(e.pointerId) } catch { /* puntero ya soltado */ }
    if (punteros.current.size === 1) gesto.current = { tipo: 'pan', inicio: p, ultimo: p, movido: false }
    else if (punteros.current.size === 2) gesto.current = { tipo: 'pellizco', ...dosDedos() }
  }

  const onPointerMove = (e) => {
    if (!punteros.current.has(e.pointerId) || !gesto.current) return
    const p = rel(e)
    punteros.current.set(e.pointerId, p)
    const g = gesto.current
    if (g.tipo === 'pan') {
      if (!g.movido && Math.hypot(p.x - g.inicio.x, p.y - g.inicio.y) < UMBRAL) return
      const dx = p.x - g.ultimo.x, dy = p.y - g.ultimo.y
      g.movido = true
      g.ultimo = p
      setV(a => (a ? acotar({ ...a, x: a.x + dx, y: a.y + dy }, tam, mapa) : a))
    } else if (g.tipo === 'pellizco' && punteros.current.size >= 2) {
      const n = dosDedos()
      const factor = n.dist / g.dist
      const dx = n.centro.x - g.centro.x, dy = n.centro.y - g.centro.y
      gesto.current = { tipo: 'pellizco', ...n }
      setV(a => {
        if (!a) return a
        const z = zoomEn(a, n.centro, factor, tam, mapa)
        return acotar({ ...z, x: z.x + dx, y: z.y + dy }, tam, mapa)
      })
    }
  }

  const soltar = (e, cuenta) => {
    if (!punteros.current.has(e.pointerId)) return
    const g = gesto.current
    const p = rel(e)
    punteros.current.delete(e.pointerId)
    if (cuenta && g?.tipo === 'pan' && !g.movido && v && onToque) onToque(aImagen(v, p), e)
    if (punteros.current.size === 1) {
      // Quedó un dedo tras pellizcar: sigue arrastrando, pero ya no cuenta como toque
      const q = [...punteros.current.values()][0]
      gesto.current = { tipo: 'pan', inicio: q, ultimo: q, movido: true }
    } else if (punteros.current.size === 0) gesto.current = null
  }
  const onPointerUp = (e) => soltar(e, true)
  const onPointerCancel = (e) => soltar(e, false)

  // La rueda necesita un listener no pasivo para poder frenar el scroll de la página
  const estado = useRef({ tam, mapa })
  useLayoutEffect(() => { estado.current = { tam, mapa } })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const alRodar = (e) => {
      e.preventDefault()
      tocado.current = true
      const r = el.getBoundingClientRect()
      const punto = { x: e.clientX - r.left, y: e.clientY - r.top }
      const { tam: t, mapa: m } = estado.current
      setV(a => (a ? zoomEn(a, punto, Math.exp(-e.deltaY * 0.0015), t, m) : a))
    }
    el.addEventListener('wheel', alRodar, { passive: false })
    return () => el.removeEventListener('wheel', alRodar)
  }, [])

  const zoom = (factor) => { tocado.current = true; setV(a => (a ? zoomEn(a, { x: tam.ancho / 2, y: tam.alto / 2 }, factor, tam, mapa) : a)) }
  const verTodo = () => { if (tam.ancho && tam.alto) setV(encajar(tam, mapa)) }
  /** De un evento de puntero a píxeles de la imagen (para lo que se arrastra encima del mapa) */
  const puntoDe = (e) => (v ? aImagen(v, rel(e)) : null)

  return { ref, v, zoom, verTodo, puntoDe, gestos: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } }
}
