// Si es un celular (no tablet), si está en horizontal, y el intento de fijarlo en vertical.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'

export function useDispositivo() {
  // Detecta celular (no tablet) y su orientación
  const detectDevice = () => {
    if (typeof window === 'undefined') return { phone: false, phoneLandscape: false }
    const w = window.innerWidth, h = window.innerHeight
    const phone = Math.min(w, h) < 500
    return { phone, phoneLandscape: phone && w > h }
  }
  const [device, setDevice] = useState(detectDevice)
  const isPhone = device.phone
  const isPhoneLandscape = device.phoneLandscape

  useEffect(() => {
    const onResize = () => setDevice(detectDevice())
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  // La sala se juega en vertical en el celular: se intenta fijar la pantalla
  // (solo lo permiten Android en pantalla completa o la app instalada) y, si
  // aun así se gira, un aviso tapa la sala hasta volver a ponerlo derecho.
  useEffect(() => {
    if (!isPhone) return
    try { window.screen?.orientation?.lock?.('portrait')?.catch?.(() => {}) } catch { /* no se deja */ }
  }, [isPhone])

  return {
    isPhone, isPhoneLandscape,
  }
}
