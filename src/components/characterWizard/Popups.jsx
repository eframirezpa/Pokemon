// Ventanas de elección del asistente del entrenador: habilidades y puntos de característica.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Check, Plus, Minus } from 'lucide-react'
import { BG_POINTS } from '../../lib/characterWizard'

/* Popup: elegir N skills distintas del catálogo */
export function SkillSelectPopup({ skills, count = 1, onCancel, onConfirm }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [chosen, setChosen] = useState([])
  const toggle = (name) => setChosen(c =>
    c.includes(name) ? c.filter(x => x !== name) : (c.length < count ? [...c, name] : c)
  )
  const canConfirm = chosen.length === count

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 animate-velo">
      <div className="bg-fondo text-texto rounded-hoja w-full max-w-sm max-h-[80vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-3 border-b border-separador flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-texto">{count === 1 ? t('personaje.popups.unaHabilidad') : t('personaje.popups.habilidades', { count })}</h3>
            <p className="text-[12px] text-texto-2">{t('personaje.popups.elegidas', { n: chosen.length, total: count })}</p>
          </div>
          <button onClick={onCancel} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto p-3 space-y-1">
          {skills.map(s => {
            const sel = chosen.includes(s.skill_name)
            return (
              <button key={s.skill_id} onClick={() => toggle(s.skill_name)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors border ${
                  sel ? 'bg-tinte/10 border-tinte/40' : 'border-transparent hover:bg-superficie'}`}>
                <span className="flex items-center gap-2">
                  {sel && <Check size={14} className="text-tinte" />}
                  <span className="text-sm font-medium text-texto">{s.skill_name}</span>
                </span>
                <span className="text-[12px] font-bold text-texto-2">{s.skill_related_ability}</span>
              </button>
            )
          })}
        </div>
        <div className="px-5 py-3 border-t border-separador flex items-center justify-between shrink-0">
          <button onClick={onCancel} className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{t('comun:acciones.cancelar')}</button>
          <button onClick={() => onConfirm(chosen)} disabled={!canConfirm}
            className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                       text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors">
            {t('confirmar')}
          </button>
        </div>
      </div>
    </div>
  )
}

export function AbilityPointsPopup({ title, hint, options, requireTwo, onCancel, onAccept }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [points, setPoints] = useState(() => Object.fromEntries(options.map(o => [o.key, 0])))
  const total     = Object.values(points).reduce((a, b) => a + b, 0)
  const remaining = BG_POINTS - total
  const nonZero   = Object.values(points).filter(v => v > 0).length
  const canAccept = total === BG_POINTS && (!requireTwo || nonZero === 2)

  const inc = (k) => { if (remaining > 0 && points[k] < 2) setPoints(p => ({ ...p, [k]: p[k] + 1 })) }
  const dec = (k) => setPoints(p => ({ ...p, [k]: Math.max(0, p[k] - 1) }))

  const handleAccept = () => {
    const dist = {}
    for (const k of Object.keys(points)) if (points[k] > 0) dist[k] = points[k]
    onAccept(dist)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 animate-velo">
      <div className="bg-fondo text-texto rounded-hoja w-full max-w-sm max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto">{title}</h3>
          <button onClick={onCancel} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>

        <div className="px-5 py-4 overflow-y-auto">
          <div className="text-center mb-4">
            <p className="text-xs text-texto-2 uppercase tracking-wide font-semibold">{t('personaje.popups.puntos')}</p>
            <p className={`text-4xl font-black ${remaining === 0 ? 'text-texto-2' : 'text-tinte'}`}>{remaining}</p>
            <p className="text-[12px] text-texto-2 mt-0.5">{hint || t('personaje.popups.max2')}</p>
          </div>

          <div className="space-y-2">
            {options.map(o => (
              <div key={o.key} className="flex items-center justify-between bg-superficie border border-separador rounded-xl px-4 py-2">
                <span className="font-bold text-texto">{o.label}</span>
                <div className="flex items-center gap-3">
                  <button onClick={() => dec(o.key)} disabled={points[o.key] === 0}
                    className="w-8 h-8 rounded-lg bg-superficie border border-separador text-texto hover:bg-relleno
                               disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors">
                    <Minus size={15} />
                  </button>
                  <span className="w-8 text-center font-bold text-lg text-texto tabular-nums">{points[o.key]}</span>
                  <button onClick={() => inc(o.key)} disabled={remaining === 0 || points[o.key] >= 2}
                    className="w-8 h-8 rounded-lg bg-superficie border border-separador text-texto hover:bg-relleno
                               disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors">
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-separador flex items-center justify-between shrink-0">
          <button onClick={onCancel} className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{t('comun:acciones.cancelar')}</button>
          <button onClick={handleAccept} disabled={!canAccept}
            className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                       text-white text-[15px] font-semibold px-5 h-10 rounded-full transition-colors">
            {t('aceptar')}
          </button>
        </div>
      </div>
    </div>
  )
}
