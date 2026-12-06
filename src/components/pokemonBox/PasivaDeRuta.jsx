import { useState } from 'react'
import i18next from 'i18next'
import { apiFetch } from '../../api'

// Guru nv 9 (Body): el Pokémon puede tener dos de las habilidades no ocultas
// de su especie. El back dice si queda hueco y cuáles se pueden sumar
// (d.pasiva_ruta → { disponible, opciones: [{ ability_id, ability_name }] }).
export default function PasivaDeRuta({ personajeId, idpp, pasivaRuta, onCambio }) {
  const [elegida, setElegida] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!pasivaRuta?.disponible || !(pasivaRuta.opciones || []).length) return null

  const agregar = async () => {
    if (!elegida) return
    setBusy(true); setError('')
    try {
      const r = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/pasiva-ruta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ability_id: Number(elegida) }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || i18next.t('ficha:PasivaDeRuta.noSePudoAgregar'))
      setElegida('')
      onCambio?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="mt-2 flex items-center gap-2 flex-wrap text-[12px]">
      <span className="font-bold text-violet-200 bg-violet-500/15 border border-violet-500/40 rounded px-1.5 py-0.5"
        title={i18next.t('ficha:PasivaDeRuta.guruNv9Sus')}>
        {i18next.t('ficha:PasivaDeRuta.body')}
      </span>
      <select value={elegida} disabled={busy} onChange={e => setElegida(e.target.value)}
        className="bg-superficie border border-separador rounded-lg px-2 py-1 text-texto focus:outline-none focus:ring-2 focus:ring-violet-400/60">
        <option value="">{i18next.t('ficha:PasivaDeRuta.segundaPasiva')}</option>
        {pasivaRuta.opciones.map(o => <option key={o.ability_id} value={o.ability_id}>{o.ability_name}</option>)}
      </select>
      <button type="button" onClick={agregar} disabled={busy || !elegida}
        className="px-2 py-1 rounded-lg bg-violet-500/80 hover:bg-violet-500 text-white font-semibold disabled:opacity-40">
        {i18next.t('ficha:PasivaDeRuta.agregar')}
      </button>
      {error && <span className="text-peligro">{error}</span>}
    </div>
  )
}
