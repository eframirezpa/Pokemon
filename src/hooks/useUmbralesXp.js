import { useEffect, useState } from 'react'
import { apiFetch } from '../api'

// La tabla no cambia durante la partida: se pide una vez y se comparte
let cache = null
let pedido = null
export function useUmbralesXp() {
  const [umbrales, setUmbrales] = useState(cache)
  useEffect(() => {
    if (cache) return
    pedido ||= apiFetch('/pokemon-experience-levels').then(r => r.json())
      .then(d => { cache = new Map((Array.isArray(d) ? d : []).map(r => [Number(r.pokemon_level), Number(r.pokemon_experience_needed)])); return cache })
      .catch(() => { pedido = null; return null })
    let vigente = true
    pedido.then(m => { if (vigente && m) setUmbrales(m) })
    return () => { vigente = false }
  }, [])
  return umbrales
}
