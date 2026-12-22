// Cuándo toca la revelación del mapa (Revelacion.jsx): cada vez que el DM lo
// muestra a los entrenadores (pasa de oculto a visible mientras se está dentro
// de la sala), y cuando la repite con su botón.
import { useCallback, useEffect, useRef, useState } from 'react'

/** `senal` → contador que sube cuando el DM la repite para todos. */
export function useRevelacion({ partida, mapa, visible, listo, senal = 0 }) {
  const [tanda, setTanda] = useState(null)      // null: nada en pantalla
  const [estallo, setEstallo] = useState(false) // ya se abrió: el mapa entra con su empujón
  const cuenta = useRef(0)
  const clave = mapa && visible ? `${partida}:${mapa.id}` : null
  const lanzar = useCallback(() => { cuenta.current += 1; setEstallo(false); setTanda(cuenta.current) }, [])

  // Solo cuenta el paso de oculto a visible estando dentro: un mapa que ya estaba a la vista al entrar no se anuncia
  const antes = useRef(undefined)
  useEffect(() => {
    if (!listo) return
    const previa = antes.current
    antes.current = clave
    if (clave && previa !== undefined && previa !== clave) lanzar()
  }, [listo, clave, lanzar])

  const senalVista = useRef(senal)
  useEffect(() => {
    if (senal === senalVista.current) return
    senalVista.current = senal
    if (clave) lanzar()
  }, [senal, clave, lanzar])

  const alEstallar = useCallback(() => setEstallo(true), [])
  const terminar = useCallback(() => { setTanda(null); setEstallo(false) }, [])
  return { tanda: clave ? tanda : null, estallo: !!clave && estallo, alEstallar, terminar }
}
