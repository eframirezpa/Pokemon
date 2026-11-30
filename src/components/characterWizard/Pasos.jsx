// Demás pasos del asistente del entrenador: nombre, stats, especialidad, iniciales, equipo y detalles.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { X, Check, Plus, Minus } from 'lucide-react'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'
import { ResolvedBonusBadges } from '../featBonoBadges'
import { specPreviewBonos } from '../../lib/specBonus'
import SpecializationInfoModal from '../SpecializationInfoModal'
import { DETALLE_OPCIONES, EMPTY_STATS, MIN_DETALLES, PACK_IDS, STANDARD_ARRAY, STAT_FIELDS, fmtMod } from '../../lib/characterWizard'

/* ── Paso 2: nombre ── */
export function NameStep({ nombre, setNombre }) {
  return (
    <div className="py-6 max-w-md mx-auto">
      <label className="block text-sm font-semibold text-texto mb-2">Nombre del personaje</label>
      <input
        value={nombre}
        onChange={e => setNombre(e.target.value)}
        placeholder="Ej. Ash, Misty..."
        autoFocus
        className="w-full px-4 py-2.5 text-sm text-texto border border-separador rounded-xl bg-superficie
                   focus:outline-none focus:ring-2 focus:ring-tinte/50"
      />
    </div>
  )
}

export function StatsStep({ mode, setMode, stats, setStats, modifiers }) {
  const inc = (k) => setStats(s => ({ ...s, [k]: s[k] + 1 }))
  const dec = (k) => setStats(s => ({ ...s, [k]: Math.max(0, s[k] - 1) }))
  const chooseMode = (m) => { setMode(m); setStats(EMPTY_STATS) }
  const setStd = (k, value) => setStats(s => ({ ...s, [k]: value }))

  return (
    <div className="max-w-md mx-auto py-2">
      {/* Selector de método */}
      <div className="flex gap-2 justify-center mb-4">
        {[['azar', 'Azar'], ['predeterminados', 'Predeterminados']].map(([m, label]) => (
          <button key={m} onClick={() => chooseMode(m)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
              mode === m ? 'bg-acento border-acento text-white' : 'border-separador text-texto-2 hover:border-separador bg-superficie'}`}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'azar' && (
        <p className="text-xs text-aviso bg-aviso/10 border border-aviso/30 rounded-xl p-3 mb-4 leading-relaxed">
          El jugador elige un Ability Score, tira 4d6, descarta el dado más bajo y suma los 3 dados más altos.
        </p>
      )}

      {!mode ? (
        <p className="text-center text-sm text-texto-2 mt-8">Elige un método para asignar tus stats.</p>
      ) : (
        <div className="space-y-2">
          {STAT_FIELDS.map(f => (
            <div key={f.key} className="flex items-center justify-between gap-3 bg-superficie border border-separador rounded-xl px-4 py-2.5">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-bold text-texto">{f.label}</span>
                  <span className="text-sm font-semibold text-texto-2">{f.name}</span>
                  <span className={`text-xs font-bold ${(modifiers[f.key] ?? 0) < 0 ? 'text-tinte' : 'text-ok'}`}>
                    modifier {fmtMod(modifiers[f.key] ?? 0)}
                  </span>
                </div>
                <p className="text-[12px] text-texto-2 leading-snug mt-0.5">{f.desc}</p>
              </div>

              {mode === 'azar' ? (
                <div className="flex items-center gap-3 shrink-0">
                  <button onClick={() => dec(f.key)} disabled={stats[f.key] === 0}
                    className="w-8 h-8 rounded-lg bg-superficie border border-separador text-texto hover:bg-relleno
                               disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors">
                    <Minus size={15} />
                  </button>
                  <span className="w-8 text-center font-bold text-lg text-texto tabular-nums">{stats[f.key]}</span>
                  <button onClick={() => inc(f.key)}
                    className="w-8 h-8 rounded-lg bg-superficie border border-separador text-texto hover:bg-relleno
                               flex items-center justify-center transition-colors">
                    <Plus size={15} />
                  </button>
                </div>
              ) : (
                <select
                  value={stats[f.key] || ''}
                  onChange={e => setStd(f.key, Number(e.target.value))}
                  className="shrink-0 w-20 px-2 py-1.5 text-sm font-bold text-texto border border-separador rounded-lg bg-superficie
                             focus:outline-none focus:ring-2 focus:ring-tinte/50"
                >
                  <option value="">—</option>
                  {STANDARD_ARRAY.map(v => {
                    const usedElsewhere = stats[f.key] !== v && STAT_FIELDS.some(o => o.key !== f.key && stats[o.key] === v)
                    return <option key={v} value={v} disabled={usedElsewhere}>{v}</option>
                  })}
                </select>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Popup genérico: distribución de 3 puntos entre abilities ──
   options: [{ key: 'personaje_str', label: 'STR' }]
   requireTwo: si true, exige exactamente 2 abilities con puntos (p.ej. [2,1]) */
function IniRow({ label, value }) {
  return (
    <div className="flex items-center justify-between bg-superficie border border-separador rounded-xl px-4 py-2.5">
      <span className="text-xs font-bold text-tinte uppercase tracking-wide">{label}</span>
      <span className="text-sm font-semibold text-texto text-right">{value}</span>
    </div>
  )
}

/* ── Paso 6: especialidad (a nivel 1 se elige una; mismos bonos que en el lápiz) ── */
export function SpecStep({ specs, loading, valor, onPick }) {
  const [busca, setBusca] = useState('')
  const [specInfo, setSpecInfo] = useState(null) // especialidad cuyo detalle se muestra
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-texto-2">
        <PokeballSpinner size={18} className="mr-2" /> Cargando especialidades...
      </div>
    )
  }
  const lista = specs.filter(s => !busca || s.specialization_name?.toLowerCase().includes(busca.toLowerCase()))
  return (
    <div className="max-w-md mx-auto py-2">
      <p className="text-xs font-bold text-texto uppercase tracking-wide mb-1">Especialidad</p>
      <p className="text-[12px] text-texto-2 mb-2">Elige 1 especialidad. Da un bono de atributo y expertise en una habilidad, y potencia a tus Pokémon de su tipo.</p>
      <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar especialidad..."
        className="w-full mb-2 px-3 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
      <div className="border border-separador rounded-xl divide-y divide-separador">
        {lista.length === 0 ? (
          <p className="text-xs text-texto-2 italic px-3 py-3">Sin especialidades disponibles.</p>
        ) : lista.map(s => {
          const sel = String(valor) === String(s.specialization_id)
          return (
            <div key={s.specialization_id}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 transition-colors ${sel ? 'bg-tinte/10' : 'hover:bg-superficie'}`}>
              <button onClick={() => onPick(sel ? null : s)} className="min-w-0 flex-1 text-left flex items-center gap-1.5 flex-wrap">
                <span onClick={e => { e.stopPropagation(); setSpecInfo(s) }} title="Ver detalle"
                  className={`text-sm font-medium underline decoration-dotted underline-offset-2 ${sel ? 'text-tinte decoration-tinte/40' : 'text-texto decoration-texto-2/40'} hover:text-tinte`}>
                  {s.specialization_name}
                </span>
                {s.specialization_pokemon_type_name && (
                  <span className="text-[12px] font-bold text-tinte bg-tinte/10 border border-tinte/30 rounded px-1 shrink-0">
                    {s.specialization_pokemon_type_name}
                  </span>
                )}
                <ResolvedBonusBadges bonos={specPreviewBonos(s)} />
              </button>
              <button onClick={() => onPick(sel ? null : s)}
                className={`shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center ${sel ? 'border-acento bg-acento' : 'border-separador'}`}>
                {sel && <span className="w-1.5 h-1.5 rounded-full bg-superficie" />}
              </button>
            </div>
          )
        })}
      </div>
      {specInfo && (
        <SpecializationInfoModal spec={specInfo} bonos={specPreviewBonos(specInfo)} onClose={() => setSpecInfo(null)} />
      )}
    </div>
  )
}

/* ── Paso 5: valores iniciales ── */
export function IniciativesStep({ hpBonus = 0, conMod = 0, skills, iniSkills, setIniSkills, previas, onMount }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  useEffect(() => { onMount() }, []) // al entrar: suma Animal Handling a las proficiencias iniciales

  // Lo que se persiste es la base (6 + healing horneado), pero lo que se muestra
  // es el total con el que nace el personaje, que le suma el modificador de CON.
  const hp = 6 + hpBonus + conMod
  const opciones = skills.filter(s => s.skill_name !== 'Animal Handling')
  const yaTiene = (name) => previas.has((name || '').toLowerCase())
  const toggle = (name) => setIniSkills(cur =>
    cur.includes(name) ? cur.filter(x => x !== name) : (cur.length < 2 && !yaTiene(name) ? [...cur, name] : cur)
  )

  return (
    <div className="max-w-md mx-auto py-2 space-y-2">
      <IniRow label="Nivel inicial" value="1" />
      <IniRow label="Hit Dice" value="1d6 por nivel" />
      <IniRow label="Hit Points" value={`${hp}`} />
      <IniRow label="Saving Throw Proficiency" value="CHA (Charisma)" />

      <div className="pt-2">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold text-texto uppercase tracking-wide">Skill Proficiencies adicionales</p>
          <span className={`text-xs font-bold ${iniSkills.length === 2 ? 'text-ok' : 'text-texto-2'}`}>{iniSkills.length}/2</span>
        </div>
        <p className="text-[12px] text-texto-2 mb-2">
          Elige 2 habilidades. En verde claro, las que ya tienes; en verde, las que vas a elegir.
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {opciones.map(s => {
            const sel = iniSkills.includes(s.skill_name)
            const previa = yaTiene(s.skill_name)
            return (
              <button key={s.skill_id} onClick={() => toggle(s.skill_name)} disabled={previa}
                title={previa ? 'Ya tienes esta proficiencia' : undefined}
                className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  previa ? 'bg-ok/15 border-ok/30 text-ok cursor-not-allowed'
                  : sel ? 'bg-ok border-ok text-white'
                  : 'border-separador text-texto hover:border-separador bg-superficie'}`}>
                <span className="truncate">{s.skill_name}</span>
                {(sel || previa) && <Check size={12} className="shrink-0" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function EquipoStep({ choice, setChoice, roll, setRoll }) {
  const [items, setItems]     = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const ids = [1, 25, 322, 323, ...PACK_IDS]
    Promise.all(ids.map(id => apiFetch(`/items/${id}`).then(r => r.json())))
      .then(arr => {
        const map = {}
        arr.forEach(it => { if (it && it.item_id) map[it.item_id] = it })
        setItems(map)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-texto-2">
        <PokeballSpinner size={18} className="mr-2" /> Cargando equipo...
      </div>
    )
  }

  const ItemCard = ({ id, cantidad }) => {
    const it = items[id]
    if (!it) return null
    return (
      <div className="bg-superficie border border-separador rounded-xl px-4 py-2.5">
        <p className="font-bold text-texto">{it.item_name}</p>
        <p className="text-xs text-texto-2 leading-snug mt-0.5">{it.item_description}</p>
        <p className="text-xs font-semibold text-tinte mt-1">Cantidad: {cantidad}</p>
      </div>
    )
  }

  const pokedollars = (roll === '' || isNaN(Number(roll))) ? null : 1000 + 100 * Number(roll)

  return (
    <div className="max-w-md mx-auto py-2 space-y-2">
      {ItemCard({ id: 1, cantidad: 5 })}
      {ItemCard({ id: 25, cantidad: 1 })}

      {/* Select de paquete (361 / 362 / 363) */}
      <div className="bg-superficie border border-separador rounded-xl px-4 py-2.5">
        <select
          value={choice ?? ''}
          onChange={e => setChoice(e.target.value ? Number(e.target.value) : null)}
          className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie
                     focus:outline-none focus:ring-2 focus:ring-tinte/50"
        >
          <option value="">Selecciona un paquete...</option>
          {PACK_IDS.map(id => <option key={id} value={id}>{items[id]?.item_name}</option>)}
        </select>
        {choice && items[choice] && (
          <>
            <p className="text-xs text-texto-2 leading-snug mt-2">{items[choice].item_description}</p>
            <p className="text-xs font-semibold text-tinte mt-1">Cantidad: 1</p>
          </>
        )}
      </div>

      {ItemCard({ id: 322, cantidad: 1 })}
      {ItemCard({ id: 323, cantidad: 1 })}

      {/* Pokédollars */}
      <div className="bg-superficie border border-separador rounded-xl px-4 py-2.5">
        <p className="font-bold text-texto">Pokédollars</p>
        <div className="flex items-center gap-2 mt-1.5">
          <input
            type="number"
            value={roll}
            onChange={e => setRoll(e.target.value)}
            placeholder="4d4"
            className="w-24 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie
                       focus:outline-none focus:ring-2 focus:ring-tinte/50"
          />
          {pokedollars !== null && (
            <span className="text-sm font-bold text-ok">= {pokedollars.toLocaleString()} ₽</span>
          )}
        </div>
      </div>
    </div>
  )
}

/* ── Paso 7: detalles narrativos (asociado a personaje_details) ── */
export function DetallesStep({ detalles, setDetalles, narrativa, setNarrativa }) {
  const [tipo,  setTipo]  = useState('')
  const [texto, setTexto] = useState('')

  const usados       = detalles.map(d => d.tipo)
  const disponibles  = DETALLE_OPCIONES.filter(o => !usados.includes(o))

  const agregar = () => {
    if (!tipo || !texto.trim()) return
    setDetalles([...detalles, { tipo, texto: texto.trim() }])
    setTipo(''); setTexto('')
  }
  const quitar = (i) => setDetalles(detalles.filter((_, j) => j !== i))

  return (
    <div className="max-w-md mx-auto py-2">
      {/* Campos narrativos */}
      <div className="space-y-3 mb-5">
        {[['ideales', 'Ideales'], ['falencias', 'Falencias'], ['conexiones', 'Conexiones']].map(([key, label]) => (
          <div key={key}>
            <label className="block text-xs font-bold text-tinte uppercase tracking-wide mb-1">{label}</label>
            <textarea
              value={narrativa[key]}
              onChange={e => setNarrativa({ ...narrativa, [key]: e.target.value })}
              rows={2}
              placeholder={`Describe los ${label.toLowerCase()} de tu personaje...`}
              className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie
                         focus:outline-none focus:ring-2 focus:ring-tinte/50 resize-none"
            />
          </div>
        ))}
      </div>

      <h3 className="text-sm font-semibold text-texto text-center mb-1">
        Define algunos detalles narrativos para enriquecer la historia
      </h3>
      <p className="text-xs text-texto-2 text-center mb-4">(Al menos {MIN_DETALLES})</p>

      {/* Detalles agregados — parte superior */}
      {detalles.length > 0 && (
        <div className="space-y-2 mb-4">
          {detalles.map((d, i) => (
            <div key={i} className="flex items-start justify-between gap-3 bg-superficie border border-separador rounded-xl px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-tinte uppercase tracking-wide">{d.tipo}</p>
                <p className="text-sm text-texto leading-snug">{d.texto}</p>
              </div>
              <button onClick={() => quitar(i)} className="text-texto-2 hover:text-tinte shrink-0" title="Quitar">
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Selector + campo de texto */}
      {disponibles.length > 0 ? (
        <div className="bg-superficie border border-separador rounded-xl p-3">
          <select
            value={tipo}
            onChange={e => { setTipo(e.target.value); setTexto('') }}
            className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie
                       focus:outline-none focus:ring-2 focus:ring-tinte/50"
          >
            <option value="">Selecciona un detalle...</option>
            {disponibles.map(o => <option key={o} value={o}>{o}</option>)}
          </select>

          {tipo && (
            <div className="flex gap-2 mt-2">
              <input
                value={texto}
                onChange={e => setTexto(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') agregar() }}
                placeholder={`Describe: ${tipo.toLowerCase()}...`}
                autoFocus
                className="flex-1 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie
                           focus:outline-none focus:ring-2 focus:ring-tinte/50"
              />
              <button
                onClick={agregar}
                disabled={!texto.trim()}
                className="shrink-0 bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed
                           text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                Agregar
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-center text-sm text-texto-2">Has agregado todos los detalles disponibles.</p>
      )}

      <p className={`text-xs text-center mt-3 font-medium ${detalles.length >= MIN_DETALLES ? 'text-ok' : 'text-texto-2'}`}>
        {detalles.length}/{MIN_DETALLES} mínimo
      </p>
    </div>
  )
}
