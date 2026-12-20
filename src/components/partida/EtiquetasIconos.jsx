import { useEffect, useRef, useState } from 'react'

const MARGEN = 8
// Dónde va la etiqueta de un elemento: a su derecha, o a su izquierda si no cabe
const colocar = (el) => {
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return null
  const texto = el.getAttribute('data-etiqueta')
  if (!texto) return null
  const aLaIzquierda = r.left > window.innerWidth / 2
  return {
    texto, y: r.top + r.height / 2,
    x: aLaIzquierda ? r.left - MARGEN : r.right + MARGEN,
    lado: aLaIzquierda ? 'izq' : 'der', encima: el.hasAttribute('data-etiqueta-encima'),
  }
}

/**
 * Nombres de los iconos de la sala (todo lo que lleve `data-etiqueta`).
 *
 *   - Ratón: al pasar por encima.
 *   - Teclado: al enfocar.
 *   - Celular: al mantener pulsado medio segundo (y ese toque ya no abre nada).
 *   - `todas`: se muestran todas a la vez (botón "?" de la sala).
 *
 * Son cápsulas `fixed` medidas en pantalla: así no las recorta la columna de
 * iconos, que tiene su propio scroll.
 */
export default function EtiquetasIconos({ todas = false }) {
  const [una, setUna] = useState(null)
  const [lista, setLista] = useState([])
  const pulsacion = useRef(null)
  const tragarClic = useRef(false)
  const tocando = useRef(false)   // el último toque fue con el dedo, no con el ratón

  useEffect(() => {
    const deEvento = (e) => e.target?.closest?.('[data-etiqueta]')
    const entrar = (e) => { if (e.pointerType === 'mouse') { const el = deEvento(e); if (el) setUna(colocar(el)) } }
    const salir = (e) => { if (e.pointerType === 'mouse' && deEvento(e)) setUna(null) }
    const enfocar = (e) => { const el = deEvento(e); if (el && el.matches(':focus-visible')) setUna(colocar(el)) }
    const desenfocar = () => setUna(null)
    const bajar = (e) => {
      tocando.current = e.pointerType !== 'mouse'
      if (e.pointerType === 'mouse') return
      const el = deEvento(e)
      if (!el) return
      clearTimeout(pulsacion.current)
      pulsacion.current = setTimeout(() => { setUna(colocar(el)); tragarClic.current = true }, 450)
    }
    const soltar = () => {
      clearTimeout(pulsacion.current)
      if (tragarClic.current) setTimeout(() => { setUna(null); tragarClic.current = false }, 900)
    }
    // Tras una pulsación larga, ese toque era para leer el nombre: no abre nada
    const alClic = (e) => {
      // Ya se pulsó: el nombre estorba a lo que se abre al lado
      if (!tragarClic.current) { setUna(null); return }
      e.preventDefault(); e.stopPropagation()
    }
    // El menú del navegador (guardar imagen…) sale al mantener pulsado y taparía el nombre
    const alMenu = (e) => { if (tocando.current && deEvento(e)) e.preventDefault() }
    document.addEventListener('contextmenu', alMenu)
    document.addEventListener('pointerover', entrar)
    document.addEventListener('pointerout', salir)
    document.addEventListener('focusin', enfocar)
    document.addEventListener('focusout', desenfocar)
    document.addEventListener('pointerdown', bajar)
    document.addEventListener('pointerup', soltar)
    document.addEventListener('pointercancel', soltar)
    document.addEventListener('click', alClic, true)
    return () => {
      clearTimeout(pulsacion.current)
      document.removeEventListener('contextmenu', alMenu)
      document.removeEventListener('pointerover', entrar)
      document.removeEventListener('pointerout', salir)
      document.removeEventListener('focusin', enfocar)
      document.removeEventListener('focusout', desenfocar)
      document.removeEventListener('pointerdown', bajar)
      document.removeEventListener('pointerup', soltar)
      document.removeEventListener('pointercancel', soltar)
      document.removeEventListener('click', alClic, true)
    }
  }, [])

  // Todas a la vez: se vuelven a medir cada poco (la columna puede moverse)
  useEffect(() => {
    if (!todas) { setLista([]); return }
    // `data-solo-al-pasar`: botones pegados a otro, cuya etiqueta fija lo taparía
    const medir = () => setLista([...document.querySelectorAll('[data-etiqueta]:not([data-solo-al-pasar])')].map(colocar).filter(Boolean)
      .filter(e => e.y > 0 && e.y < window.innerHeight))
    medir()
    const t = setInterval(medir, 400)
    window.addEventListener('resize', medir)
    return () => { clearInterval(t); window.removeEventListener('resize', medir) }
  }, [todas])

  const visibles = todas ? lista : (una ? [una] : [])
  return visibles.map((e, i) => (
    <span key={`${e.texto}-${i}`} role="tooltip" className="etiqueta-flotante" data-lado={e.lado}
      style={{ left: e.x, top: e.y, zIndex: e.encima ? 210 : undefined }}>{e.texto}</span>
  ))
}
