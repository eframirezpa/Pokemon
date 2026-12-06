import i18next from 'i18next'
// Piezas pequeñas de la ficha: filas, cajas de dato, casillas y feats.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.


export function InfoBox({ label, value, danger = false, green = false, red = false }) {
  // Verde y rojo conservan su significado (salvaciones de muerte a favor / en contra)
  const box = green ? 'bg-ok/12' : red ? 'bg-peligro/12' : 'bg-superficie'
  const lbl = green ? 'text-ok' : red ? 'text-peligro' : 'text-texto-2'
  const val = danger ? 'text-peligro' : green ? 'text-ok' : red ? 'text-peligro' : 'text-texto'
  return (
    <div className={`rounded-xl px-2 py-1.5 text-center min-w-[52px] ${box}`}>
      <p className={`text-[10px] font-semibold uppercase leading-tight truncate ${lbl}`}>{label}</p>
      <p className={`text-lg font-bold tracking-[-.02em] tabular-nums leading-tight ${val}`}>{(value ?? '') === '' ? '—' : value}</p>
    </div>
  )
}

export function Row({ label, value, prof = false }) {
  return (
    <div className="flex justify-between gap-3 py-1 border-b border-separador">
      <span className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs font-semibold text-tinte uppercase tracking-wide">{label}</span>
        {prof && <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('ficha:FilasFicha.prof')}</span>}
      </span>
      <span className="text-sm text-texto text-right">{(value ?? '') === '' ? '—' : value}</span>
    </div>
  )
}

/* Fila de rasgo (feat) clickeable → abre el detalle */
export function FeatRow({ label, feat, onClick }) {
  if (!feat) return null
  return (
    <div className="flex justify-between gap-3 py-1 border-b border-separador">
      <span className="text-xs font-semibold text-tinte uppercase tracking-wide shrink-0">{label}</span>
      <button onClick={onClick} title={i18next.t('ficha:FilasFicha.verDetalleDelRasgo')}
        className="text-sm text-right text-texto underline decoration-dotted decoration-texto-2/50 underline-offset-2 hover:text-tinte transition-colors">
        {feat.feat_name}
      </button>
    </div>
  )
}

/* ── Ficha narrativa ────────────────────────────────────────────────────────
   Versión de la hoja para la partida del entrenador. Ahí el panel de combate ya
   muestra HP, AC, atributos, habilidades, saves, items y armas, así que
   repetirlo aquí obligaba a leer dos veces lo mismo y dejaba enterrado lo único
   que SOLO vive en la ficha: de dónde viene el personaje y qué lo mueve.
   La hoja completa se sigue usando donde no hay panel de combate al lado: el
   lobby y la inspección del máster. */
