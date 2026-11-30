// Reparte las tarjetas del DM en una o dos columnas según el alto que haya, y
// dice si aun así hace falta scroll. Mide las tarjetas ya pintadas (elementos
// con data-item dentro de listaRef), contra el alto de zonaRef.
import { useLayoutEffect, useRef, useState } from 'react'
import { repartirColumnas } from '../lib/columnasDm'

export function useColumnasDm({ total, permiteDos, hueco, reservaAbajo }) {
  const zonaRef = useRef(null)
  const listaRef = useRef(null)
  const [reparto, setReparto] = useState({ corte: total, scroll: false, alto: null })

  useLayoutEffect(() => {
    const zona = zonaRef.current, lista = listaRef.current
    if (!zona || !lista) return
    const medir = () => {
      const alto = Math.max(120, zona.clientHeight - reservaAbajo)
      const altos = [...lista.querySelectorAll('[data-item]')]
        .sort((a, b) => Number(a.dataset.item) - Number(b.dataset.item))
        .map(el => el.getBoundingClientRect().height)
      const r = { ...repartirColumnas(altos, alto, hueco, permiteDos), alto }
      setReparto(p => (p.corte === r.corte && p.scroll === r.scroll && p.alto === r.alto ? p : r))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(zona)
    lista.querySelectorAll('[data-item]').forEach(el => ro.observe(el))
    return () => ro.disconnect()
    // corte: al cambiar de columna los elementos se vuelven a montar y hay que observarlos
  }, [total, permiteDos, hueco, reservaAbajo, reparto.corte])

  return { zonaRef, listaRef, ...reparto }
}
