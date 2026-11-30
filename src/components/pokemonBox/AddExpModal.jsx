// Ventana para agregar experiencia a un Pokémon.
// Salió de PokemonBox.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { X, ArrowUp } from 'lucide-react'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'

/* Popup para subir experiencia a un Pokémon del entrenador */
export function AddExpModal({ personajeId, pokemon, onClose, onDone }) {
  const [thresholds, setThresholds] = useState(null) // Map nivel → exp requerida
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    apiFetch('/pokemon-experience-levels').then(r => r.json())
      .then(d => setThresholds(new Map((Array.isArray(d) ? d : []).map(r => [Number(r.pokemon_level), Number(r.pokemon_experience_needed)]))))
      .catch(() => setThresholds(new Map()))
  }, [])

  const level = Number(pokemon.pokemon_level) || 1
  const curExp = Number(pokemon.pokemon_experiencia) || 0
  // Tope: 1 menos del umbral de 2 niveles arriba, para no subir 2 niveles de una vez.
  // Desde nivel 19 ese umbral ya es el del 20 y no hay un 21 al que saltarse,
  // así que se permite alcanzarlo exacto (espejo de back/src/services/personaje.service.js).
  const capLevel = Math.min(level + 2, 20)
  const capT = thresholds ? thresholds.get(capLevel) : null
  const maxAdd = capT != null ? Math.max(0, capT - curExp - (level + 2 > 20 ? 0 : 1)) : null
  const nextT = thresholds ? thresholds.get(level + 1) : null

  const submit = async () => {
    const n = Math.floor(Number(amount))
    if (!Number.isFinite(n) || n < 1) { setError('Ingresa una cantidad válida (mínimo 1)'); return }
    if (maxAdd != null && n > maxAdd) { setError(`El máximo a agregar es ${maxAdd.toLocaleString()}`); return }
    setBusy(true); setError('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokemon/${pokemon.id_personaje_pokemon}/experiencia`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: n }) })
      if (!res.ok) { const j = await res.json().catch(() => ({})); setError(j.error || 'No se pudo agregar'); return }
      onDone(await res.json().catch(() => null))
    } catch { setError('No se pudo agregar') } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between">
          <h3 className="font-bold text-texto">Agregar experiencia</h3>
          <button onClick={onClose} disabled={busy} aria-label="Cerrar" className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
        </div>
        <div className="px-5 py-4 space-y-2">
          <p className="text-xs text-texto-2">{pokemon.pokemon_apodo} · Nv {level} · EXP actual {curExp.toLocaleString()}
            {nextT != null && <> · falta {(Math.max(0, nextT - curExp)).toLocaleString()} para subir</>}</p>
          <input type="number" min={1} max={maxAdd ?? undefined} value={amount} autoFocus
            onChange={e => { setAmount(e.target.value); setError('') }}
            onKeyDown={e => { if (e.key === 'Enter' && !busy) submit() }}
            placeholder="Cantidad de experiencia"
            className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
          <p className="text-[12px] text-texto-2">Máximo a agregar: {maxAdd != null ? maxAdd.toLocaleString() : '…'}</p>
          {error && <p className="text-xs text-peligro font-medium">{error}</p>}
        </div>
        <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2">
          <button onClick={onClose} disabled={busy} className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">Cancelar</button>
          <button onClick={submit} disabled={busy || !amount}
            className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
            {busy ? <PokeballSpinner size={15} /> : <ArrowUp size={15} />} Agregar
          </button>
        </div>
      </div>
    </div>
  )
}
