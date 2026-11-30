import { useState } from 'react'
import { apiFetch } from '../../api'
import { CLIMAS, climaConCausante } from '../../lib/clima'
import { TYPE_COLORS } from '../../lib/partidaShared'

const TIPOS = Object.keys(TYPE_COLORS)

/* Clima de combate (solo el máster). Se guarda en la partida y se avisa a la
   mesa; los jugadores lo ven como efecto en pantalla con sus reglas.

   Arena y granizo: si los provocó un Pokémon hacen daño al final de cada
   turno (la mitad de su nivel) a los Pokémon que no comparten tipo con él.
   El DM indica aquí quién fue: uno de los suyos en el campo, o a mano.

   onCambio(clima, meta, soloMeta): soloMeta = cambió el causante, no el clima. */
export function ClimaPanel({ partidaId, clima, meta = null, pokemons = [], onCambio }) {
  const [busy, setBusy] = useState(false)
  const [manual, setManual] = useState(false)
  const [nombre, setNombre] = useState('')
  const [nivel, setNivel] = useState('')
  const [tipo1, setTipo1] = useState('')
  const [tipo2, setTipo2] = useState('')

  const guardar = async (nuevoClima, nuevaMeta, soloMeta = false) => {
    setBusy(true)
    try {
      const res = await apiFetch(`/partida/${partidaId}/clima`, { method: 'PATCH', body: JSON.stringify({ clima: nuevoClima, meta: nuevaMeta }) })
      if (res.ok) { const d = await res.json(); onCambio?.(d.clima ?? null, d.meta ?? null, soloMeta) }
    } finally { setBusy(false) }
  }
  // Cambiar de clima borra al causante: era de la tormenta anterior
  const poner = (clave) => { setManual(false); guardar(clave === clima ? null : clave, null) }

  const causante = meta?.causante || null
  const admite = climaConCausante(clima)
  const candidatos = pokemons.filter(p => !p.inBall)
  const nivelN = Math.floor(Number(nivel))
  const manualValido = Number.isFinite(nivelN) && nivelN >= 1 && nivelN <= 20

  return (
    <div className="shrink-0 px-4 pt-3">
      <div className="bg-superficie border border-separador rounded-xl px-3 py-2.5">
        <p className="text-[11px] font-black uppercase tracking-widest text-texto-2 mb-2">Clima de combate</p>
        <div className="flex flex-wrap gap-1.5">
          {CLIMAS.map(c => {
            const activo = clima === c.clave
            return (
              <button key={c.clave} onClick={() => poner(c.clave)} disabled={busy}
                title={activo ? 'Quitar el clima' : c.reglas.join(' ')}
                className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg border transition-colors disabled:opacity-40 ${
                  activo ? 'text-texto border-transparent' : 'text-texto border-separador bg-elevada hover:bg-relleno-2'}`}
                style={activo ? { backgroundColor: c.color } : undefined}>
                <span aria-hidden>{c.icono}</span> {c.nombre}
              </button>
            )
          })}
        </div>
        {clima && <p className="text-[12px] text-texto-2 mt-1.5">Pulsa el clima activo para quitarlo.</p>}

        {admite && (
          <div className="mt-2.5 pt-2.5 border-t border-separador">
            <p className="text-[12px] font-semibold text-texto">¿Lo provocó un Pokémon?</p>
            <p className="text-[12px] text-texto-2 mb-2">
              Si fue así, hace daño al final de cada turno (la mitad de su nivel) a los Pokémon que no comparten tipo con él.
            </p>
            {causante ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-texto">
                  <b>{causante.nombre || 'Un Pokémon'}</b> · nivel {causante.nivel}
                  {causante.tipos?.length ? ` · ${causante.tipos.join(' / ')}` : ''} ·{' '}
                  <b className="text-peligro">{Math.max(1, Math.floor(causante.nivel / 2))} de daño por turno</b>
                </span>
                <button disabled={busy} onClick={() => guardar(clima, null, true)}
                  className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-separador bg-elevada hover:bg-relleno-2 disabled:opacity-40">
                  Quitar causante
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {candidatos.map(p => (
                    <button key={p.uid} disabled={busy}
                      onClick={() => guardar(clima, { causante: { nombre: p.name, nivel: p.level, tipos: [p.type1, p.type2].filter(Boolean) } }, true)}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-separador bg-elevada hover:bg-relleno-2 disabled:opacity-40">
                      {p.name} <span className="text-texto-2 font-semibold">Lv.{p.level}</span>
                    </button>
                  ))}
                  <button onClick={() => setManual(m => !m)}
                    className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-separador bg-elevada hover:bg-relleno-2">
                    {manual ? 'Cancelar' : 'Otro (de un jugador)…'}
                  </button>
                </div>
                {manual && (
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="text-[12px] text-texto-2">Nombre
                      <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={60} placeholder="Tyranitar"
                        className="block mt-0.5 w-32 h-8 px-2 rounded-lg bg-relleno text-[13px] text-texto focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                    </label>
                    <label className="text-[12px] text-texto-2">Nivel
                      <input type="number" min={1} max={20} inputMode="numeric" value={nivel} onChange={e => setNivel(e.target.value)}
                        className="block mt-0.5 w-16 h-8 px-2 rounded-lg bg-relleno text-[13px] text-texto tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                    </label>
                    {[[tipo1, setTipo1, 'Tipo 1'], [tipo2, setTipo2, 'Tipo 2']].map(([v, set, etiqueta]) => (
                      <label key={etiqueta} className="text-[12px] text-texto-2">{etiqueta}
                        <select value={v} onChange={e => set(e.target.value)}
                          className="block mt-0.5 h-8 px-2 rounded-lg bg-relleno text-[13px] text-texto focus:outline-none focus:ring-2 focus:ring-tinte/50">
                          <option value="">—</option>
                          {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </label>
                    ))}
                    <button disabled={busy || !manualValido}
                      onClick={() => { setManual(false); guardar(clima, { causante: { nombre, nivel: nivelN, tipos: [tipo1, tipo2].filter(Boolean) } }, true) }}
                      className="h-8 text-xs font-bold px-3 rounded-lg bg-acento text-white hover:bg-acento-hover disabled:opacity-40">
                      Guardar
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
