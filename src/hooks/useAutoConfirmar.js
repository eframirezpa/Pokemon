import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * Seguir solo después de tirar con el dado de la app, sin pulsar "confirmar".
 *
 * La ventana "arma" el paso cuando el resultado llega del dado de la app
 * (no cuando se escribe a mano: ahí se puede estar corrigiendo) y, en cuanto
 * todo lo demás está completo (`listo`), se confirma sola tras una pausa
 * corta para que se alcance a leer el total. Escribir a mano la desarma.
 *
 *   listo      — si ya se puede confirmar
 *   confirmar  — lo que haría el botón
 *   → { armar, desarmar, armado }
 */
export function useAutoConfirmar(listo, confirmar, ms = 700) {
  const [armado, setArmado] = useState(false)
  const fn = useRef(confirmar)
  useEffect(() => { fn.current = confirmar })
  useEffect(() => {
    if (!armado || !listo) return
    const t = setTimeout(() => { setArmado(false); fn.current?.() }, ms)
    return () => clearTimeout(t)
  }, [armado, listo, ms])
  const armar = useCallback(() => setArmado(true), [])
  const desarmar = useCallback(() => setArmado(false), [])
  return { armar, desarmar, armado }
}
