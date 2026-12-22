import { useEffect, useRef } from 'react'

/**
 * Mientras una ventana pregunta «¿a quién?», tocar una ficha del mapa (fuera de la ventana, sobre el velo)
 * la elige. `alTocar({ tipo: 'campo' | 'personaje' | 'pokemon', ref })` devuelve true si se hizo cargo del
 * toque: así el velo no cierra la ventana. Tocar el velo donde no hay ficha sigue cerrando como siempre.
 */
export function useTocarFicha(alTocar, activo = true) {
  const fn = useRef(alTocar)
  useEffect(() => { fn.current = alTocar })
  useEffect(() => {
    if (!activo) return
    const alClic = (e) => {
      if (e.target?.closest?.('[role="dialog"], [data-hoja]')) return
      const bajo = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('[data-token]')).find(Boolean)
      if (!bajo) return
      const [tipo, ref] = String(bajo.dataset.token || '').split(':')
      if (fn.current?.({ tipo, ref })) { e.stopPropagation(); e.preventDefault() }
    }
    // en captura y desde el documento: llega antes que el clic del velo
    document.addEventListener('click', alClic, true)
    return () => document.removeEventListener('click', alClic, true)
  }, [activo])
}
