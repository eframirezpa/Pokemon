// Acordeones del panel de combate: especialidades, recursos y rasgos de ruta.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState } from 'react'
import { txt } from '../../../lib/txt'
import i18next from 'i18next'
import { ChevronDown, Pencil } from 'lucide-react'
import { colorDeTipoPokemon } from '../../../lib/combatePanel'

// Especialidades del entrenador, en un acordeón como el de Trainer Path: cada
// una aplica a un tipo de Pokémon (la insignia de color) y trae su propio
// bono, ya sea de característica o de proficiencia en una skill.
export function AcordeonEspecialidades({ especialidades, className = '' }) {
  const [abierto, setAbierto] = useState(null)
  if (!especialidades.length) return null
  return (
    <div className={className}>
      <p className="text-[12px] font-black text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:Acordeones.especialidades')}</p>
      <div className="space-y-1">
        {especialidades.map(sp => {
          const id = sp.specialization_id
          const open = abierto === id
          const tipo = sp.specialization_pokemon_type_name
          const colorTipo = colorDeTipoPokemon(tipo)
          const tieneStat = !!sp.specialization_ability_score_increase
          const tieneSkill = !!sp.specialization_skill_proficiency
          return (
            <div key={id} className="bg-superficie rounded-lg overflow-hidden">
              <button onClick={() => setAbierto(open ? null : id)}
                className="w-full flex items-center gap-1.5 px-2 min-h-9 py-1.5 text-left hover:bg-relleno-2 transition-colors">
                <ChevronDown size={13}
                  className={`shrink-0 text-texto-2 transition-transform ${open ? '' : '-rotate-90'}`} />
                {tipo && (
                  <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0"
                    style={{ backgroundColor: colorTipo }}>
                    {tipo}
                  </span>
                )}
                <span className="text-xs font-bold text-white truncate min-w-0">{sp.specialization_name}</span>
              </button>
              {open && (
                <div className="px-2 pb-2 pl-[1.9rem]">
                  {sp.specialization_description && (
                    <p className="text-[12px] text-texto-2 leading-relaxed">{txt(sp, 'specialization_description')}</p>
                  )}
                  {(tieneStat || tieneSkill) && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {tieneStat && (
                        <span className="text-[12px] font-bold text-texto bg-superficie border border-separador rounded px-1.5 py-0.5">
                          {String(sp.specialization_ability_score_increase).toUpperCase()}{' '}
                          <span className="text-green-300">+{sp.specialization_ability_score_increase_value ?? 1}</span>
                        </span>
                      )}
                      {tieneSkill && (
                        <span className="text-[12px] font-bold text-texto bg-superficie border border-separador rounded px-1.5 py-0.5">
                          {sp.specialization_skill_proficiency}
                          {Number(sp.specialization_grants_expertise_if_proficient) === 1 && (
                            <span className="text-blue-300"> {' '}{i18next.t('sala:Acordeones.expSiYaEres')}</span>
                          )}
                        </span>
                      )}
                    </div>
                  )}
                  {!sp.specialization_description && !tieneStat && !tieneSkill && (
                    <p className="text-[12px] text-texto-2 italic">{i18next.t('sala:Acordeones.sinDetalle')}</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Panel de control (HP + exhaust/dsts/dstf + movimientos). Persiste cada cambio vía onPersist.
// Un recurso gastable: lápiz para ajustar lo que queda y flecha roja para
// gastar de a uno. El máximo se deriva del personaje y no se edita a mano.
//
// Lo usan los Extra Points de la ruta, los del Pokémon (bond) y los que dan los
// feats ("Lucky Points"): son la misma fila con distinto origen, así que vive
// aquí en vez de repetida en cada pestaña.
export function FilaRecurso({ r, onManage, onSpend, onFeat, bloqueado = false }) {
  const vacio = r.actual <= 0
  // Los de un feat llevan su ficha detrás del nombre; los de ruta no tienen
  // nada que abrir y se quedan como texto.
  const deFeat = !!r.feat
  return (
    <div className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1.5">
      {deFeat ? (
        <button onClick={() => onFeat?.(r.feat)} title={i18next.t('sala:Acordeones.ver', { feat_name: r.feat.feat_name })}
          className="min-w-0 text-left text-white text-xs font-medium truncate hover:text-tinte transition-colors">
          {r.nombre}
        </button>
      ) : (
        <span className="text-white text-xs font-medium truncate">{r.nombre}</span>
      )}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button onClick={() => onManage?.(r)} title={i18next.t('sala:Acordeones.ajustarPuntos')} aria-label={i18next.t('sala:Acordeones.ajustarPuntos')}
            className="toque shrink-0 text-texto-2 hover:text-tinte transition-colors">
            <Pencil size={13} />
          </button>
          {/* Los de terreno se identifican por el terreno elegido, no por su
              nombre repetido: el nombre del feat ya va a la izquierda. */}
          <span className={`text-[12px] font-black tabular-nums ${vacio ? 'text-tinte' : 'text-texto'}`}>
            {(r.etiqueta || r.nombre).toUpperCase()} {r.actual}/{r.maximo}
          </span>
        </div>
        <button onClick={() => onSpend?.(r)} disabled={vacio || bloqueado} title={bloqueado ? i18next.t('sala:Acordeones.noPuedeActuar') : i18next.t('sala:Acordeones.gastarUnPunto')}
          className="shrink-0 flex items-center justify-center text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed toque h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors">
          {i18next.t('sala:Acordeones.usar')}
        </button>
      </div>
    </div>
  )
}

// Rasgos de la ruta, plegados en un acordeón.
//
// Antes iban todos desplegados y en un entrenador de nivel alto la pestaña se
// volvía un muro de texto. Cada solapa dice de un vistazo qué se ganó y cuándo
// ("Nv 2 · Hobbyist"), y el detalle solo aparece si se pide.
//
// La lista llega ya filtrada por el backend: solo los niveles alcanzados, así
// que aquí no hay nada que decidir sobre eso.
export function AcordeonPath({ rasgos, className = '' }) {
  const [abierto, setAbierto] = useState(null)
  if (!rasgos.length) return null
  return (
    <div className={className}>
      <p className="text-[12px] font-black text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:Acordeones.trainerPath')}</p>
      <div className="space-y-1">
        {rasgos.map(f => {
          const open = abierto === f.nivel
          return (
            <div key={f.nivel} className="bg-superficie rounded-lg overflow-hidden">
              <button onClick={() => setAbierto(open ? null : f.nivel)}
                className="w-full flex items-center gap-1.5 px-2 min-h-9 py-1.5 text-left hover:bg-relleno-2 transition-colors">
                <ChevronDown size={13}
                  className={`shrink-0 text-texto-2 transition-transform ${open ? '' : '-rotate-90'}`} />
                <span className="text-[12px] font-bold text-white bg-relleno-2 rounded px-1.5 py-0.5 shrink-0">
                  Nv {f.nivel}
                </span>
                <span className="text-xs font-bold text-white truncate min-w-0">{f.nombre}</span>
              </button>
              {open && (
                <div className="px-2 pb-2 pl-[1.9rem]">
                  {f.descripcion && (
                    <p className="text-[12px] text-texto-2 leading-relaxed">{f.descripcion}</p>
                  )}
                  {/* Bonos del catálogo de ese nivel: "key : value", o solo la
                      llave cuando el valor viene vacío. Attack +N es la
                      excepción: el daño no tiene dónde sumarse solo, así que
                      se muestra aparte como recordatorio, aunque solo el
                      ataque se aplique de verdad. */}
                  {(f.bonos || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {f.bonos.map(b => (
                        String(b.type || '').toLowerCase() === 'attack_bonus'
                          ? (
                            <span key={b.id} className="contents">
                              <span className="text-[12px] font-bold text-texto bg-superficie border border-separador rounded px-1.5 py-0.5">
                                {i18next.t('sala:Acordeones.attack')}{' '} <span className="text-green-300">{b.value}</span>
                              </span>
                              <span className="text-[12px] font-bold text-texto bg-superficie border border-separador rounded px-1.5 py-0.5">
                                {i18next.t('sala:Acordeones.damage')}{' '} <span className="text-green-300">{b.value}</span>
                              </span>
                            </span>
                          )
                          : (
                            <span key={b.id}
                              className="text-[12px] font-bold text-texto bg-superficie border border-separador rounded px-1.5 py-0.5">
                              {b.key}{b.value ? <> : <span className="text-green-300">{b.value}</span></> : null}
                            </span>
                          )
                      ))}
                    </div>
                  )}
                  {!f.descripcion && (f.bonos || []).length === 0 && (
                    <p className="text-[12px] text-texto-2 italic">{i18next.t('sala:Acordeones.sinDetalle')}</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
