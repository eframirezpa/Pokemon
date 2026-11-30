// Preferencias del dispositivo (no de la cuenta): sonido y animaciones.
// Se guardan en localStorage y avisan a quien esté escuchando.
import { useEffect, useState } from 'react'

const CLAVE = 'preferencias-sala'
const POR_DEFECTO = { volumen: 0.6, silencio: false, menosAnimaciones: false }

let actual = (() => {
  try { return { ...POR_DEFECTO, ...(JSON.parse(localStorage.getItem(CLAVE)) || {}) } } catch { return { ...POR_DEFECTO } }
})()
const oyentes = new Set()

const aplicar = () => {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('menos-animaciones', !!actual.menosAnimaciones)
}
aplicar()

export const leerPreferencias = () => actual

export const cambiarPreferencias = (patch) => {
  actual = { ...actual, ...patch }
  try { localStorage.setItem(CLAVE, JSON.stringify(actual)) } catch { /* sin almacenamiento */ }
  aplicar()
  oyentes.forEach(f => f(actual))
}

/** Volumen efectivo de 0 a 1 (0 si está en silencio). */
export const volumenActual = () => (actual.silencio ? 0 : Math.max(0, Math.min(1, Number(actual.volumen) || 0)))

/** ¿Hay que evitar el movimiento? Por la preferencia de la app o la del sistema. */
export const sinMovimiento = () => !!actual.menosAnimaciones
  || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

export function usePreferencias() {
  const [p, setP] = useState(actual)
  useEffect(() => { oyentes.add(setP); return () => { oyentes.delete(setP) } }, [])
  return [p, cambiarPreferencias]
}
