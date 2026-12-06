import { useState } from 'react'
import i18next from 'i18next'
import { apiFetch } from '../../api'

// Ranger nv 9 (Partners): tras cada descanso largo el entrenador elige un
// Pokémon como compañero del día. Suma la WIS del entrenador a sus skills (ya
// va en la tabla de skills) y a sus ataques contra Pokémon salvajes (eso lo
// suma el jugador: la app no sabe si el rival es salvaje).
//
// companero: d.companero_ruta → null | { nombre, bono, es, libre }
export default function CompaneroRuta({ personajeId, idpp, companero, editable = true, onCambio }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!companero || (!companero.es && !(companero.libre && editable))) return null
  const bono = `${companero.bono >= 0 ? '+' : ''}${companero.bono}`

  const elegir = async () => {
    setBusy(true); setError('')
    try {
      const r = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/companero-ruta`, { method: 'POST' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || i18next.t('ficha:CompaneroRuta.noSePudoElegir'))
      onCambio?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="mt-2 flex items-center gap-2 flex-wrap text-[12px]">
      <span className="font-bold text-violet-200 bg-violet-500/15 border border-violet-500/40 rounded px-1.5 py-0.5"
        title={i18next.t('ficha:CompaneroRuta.rangerNv9Tras')}>
        {companero.nombre}
      </span>
      {companero.es ? (
        <span className="text-texto">{i18next.t('ficha:CompaneroRuta.companeroDelDiaA', { bono })}</span>
      ) : (
        <button type="button" onClick={elegir} disabled={busy}
          className="px-2 py-1 rounded-lg bg-violet-500/80 hover:bg-violet-500 text-white font-semibold disabled:opacity-40">
          {i18next.t('ficha:CompaneroRuta.elegirComoCompaneroDel')}
        </button>
      )}
      {error && <span className="text-peligro">{error}</span>}
    </div>
  )
}
