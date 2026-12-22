// Detalle de la ruta del entrenador. Marca cada rasgo según el nivel:
// adquirido (ya se alcanzó) o pendiente (falta llegar).
import { useState } from 'react'
import { txt } from '../lib/txt'
import i18next from 'i18next'
import { X, Check, Lock } from 'lucide-react'
import { describirPathBonus, TARGET_BONO } from '../lib/pathBonus'
import { apiFetch } from '../api'

const NIVELES = [2, 5, 9, 15]

// Elección de la ruta que se hace aquí y no al subir de nivel (Type Master nv 9,
// Storing): una vez hecha no se puede cambiar, así que pide confirmación.
function EleccionRuta({ e, personajeId, onElegido }) {
  const [valor, setValor] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (e.elegido) {
    return (
      <p className="mt-1.5 text-[12px] font-bold text-ok">
        {i18next.t('modales:PathInfoModal.resistenciaElegida', { elegido: e.elegido })}
        <span className="font-normal text-texto-2"> {' '}{i18next.t('modales:PathInfoModal.paraTusPokemonDe')}</span>
      </p>
    )
  }
  if (!e.opciones.length) {
    return <p className="mt-1.5 text-[12px] text-tinte">{i18next.t('modales:PathInfoModal.necesitasUnaEspecializacionPara')}</p>
  }
  const elegir = async () => {
    if (!valor || busy || !personajeId) return
    if (!window.confirm(i18next.t('modales:PathInfoModal.resistenciaANoSe', { valor }))) return
    setBusy(true); setError('')
    try {
      const r = await apiFetch(`/personaje/${personajeId}/path-eleccion/${e.bonus_id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || i18next.t('modales:PathInfoModal.noSePudoGuardar'))
      onElegido?.()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <div className="mt-1.5 flex items-center gap-2 flex-wrap">
      <span className="text-[12px] font-bold text-tinte">{i18next.t('modales:PathInfoModal.eligeLaResistencia')}</span>
      <select value={valor} onChange={ev => setValor(ev.target.value)} disabled={busy || !personajeId}
        className="bg-superficie border border-separador rounded-lg px-2 py-1 text-[12px] text-texto">
        <option value="">—</option>
        {e.opciones.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <button onClick={elegir} disabled={!valor || busy || !personajeId}
        className="text-[12px] font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 rounded-lg px-2.5 py-1">
        {i18next.t('modales:PathInfoModal.elegir')}
      </button>
      {error && <span className="text-[12px] text-peligro">{error}</span>}
    </div>
  )
}

// elecciones: data.path_elecciones (lo que se elige fuera de la subida de nivel)
export default function PathInfoModal({ path, nivel = 1, otorgados = [], elecciones = [], personajeId = null, onElegido, onClose }) {
  if (!path) return null
  const bonos = path.bonos || []
  // Lo que el personaje ya tiene registrado, por nivel: sirve para mostrar la
  // skill concreta que eligió, que el catálogo no puede saber.
  const porNivel = new Map()
  for (const b of otorgados) {
    // La resistencia elegida ya la muestra EleccionRuta
    if ((b.type || '').toLowerCase() === 'type_resistance') continue
    const n = Number(b.level)
    if (!porNivel.has(n)) porNivel.set(n, [])
    porNivel.get(n).push(b)
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="animate-hoja bg-fondo text-texto rounded-t-hoja sm:rounded-hoja w-full max-w-lg max-h-[88dvh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-texto-2">{i18next.t('modales:PathInfoModal.trainerPath')}</p>
            <h3 className="font-bold text-texto truncate">{path.path_name}</h3>
          </div>
          <button onClick={onClose} aria-label={i18next.t('modales:PathInfoModal.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 shrink-0"><X size={16} strokeWidth={2.4} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {path.path_full_description && (
            <p className="text-xs text-texto-2 leading-relaxed">{txt(path, 'path_full_description')}</p>
          )}

          {NIVELES.map(n => {
            const nombre = path[`path_level_${n}_feature_name`]
            const descr  = txt(path, `path_level_${n}_description`)
            if (!nombre && !descr) return null
            const adquirido = nivel >= n
            const mios = porNivel.get(n) || []
            return (
              <div key={n} className={`border rounded-xl px-3 py-2.5 ${
                adquirido ? 'border-ok/30 bg-ok/10' : 'border-separador bg-superficie'}`}>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0 ${
                    adquirido ? 'bg-ok' : 'bg-texto-2'}`}>{i18next.t('modales:PathInfoModal.nivel', { n })}</span>
                  <span className={`text-xs font-bold ${adquirido ? 'text-texto' : 'text-texto-2'}`}>{nombre}</span>
                  {adquirido
                    ? <span className="flex items-center gap-0.5 text-[12px] font-bold text-ok"><Check size={11} /> {' '}{i18next.t('modales:PathInfoModal.adquirido')}</span>
                    : <span className="flex items-center gap-0.5 text-[12px] font-bold text-texto-2"><Lock size={10} /> {' '}{i18next.t('modales:PathInfoModal.pendiente')}</span>}
                </div>
                {descr && (
                  <p className={`text-xs leading-relaxed ${adquirido ? 'text-texto-2' : 'text-texto-2'}`}>{descr}</p>
                )}

                {/* Lo que el personaje tiene registrado de este nivel */}
                {mios.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {mios.map(b => (
                      <span key={b.id}
                        className={`text-[12px] font-bold rounded px-1.5 py-0.5 border ${
                          (b.value || '').toLowerCase() === 'expert'
                            ? 'text-blue-700 bg-blue-50 border-blue-200'
                            : 'text-ok bg-ok/10 border-ok/30'}`}>
                        {b.llave}{(b.value || '').toLowerCase() === 'expert' ? i18next.t('modales:PathInfoModal.exp') : ''}
                        {(b.target || '') === 'all_pokemon' && <span className="font-normal"> {' '}{i18next.t('modales:PathInfoModal.pokemon')}</span>}
                      </span>
                    ))}
                  </div>
                )}

                {adquirido && elecciones.filter(e => e.nivel === n).map(e => (
                  <EleccionRuta key={e.bonus_id} e={e} personajeId={personajeId} onElegido={onElegido} />
                ))}

                {/* Lo que el catálogo define para ese nivel */}
                {bonos.filter(b => Number(b.level) === n).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {bonos.filter(b => Number(b.level) === n).map(b => {
                      const d = describirPathBonus(b)
                      return (
                        <span key={b.id} title={d.detalle || b.notes || undefined}
                          className={`text-[12px] font-semibold rounded-md px-1.5 py-0.5 border ${
                            adquirido ? 'text-texto bg-superficie border-separador' : 'text-texto-2 bg-superficie border-separador'}`}>
                          {d.texto}
                          {d.target && d.target !== 'trainer' && (
                            <span className="font-normal text-texto-2"> · {TARGET_BONO[d.target] || d.target}</span>
                          )}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {path.path_notes && (
            <p className="text-xs text-texto-2 italic">
              <span className="font-semibold not-italic text-texto">{i18next.t('modales:PathInfoModal.notas')}{' '} </span>{path.path_notes}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
