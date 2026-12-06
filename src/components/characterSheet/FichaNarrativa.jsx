// Parte narrativa de la ficha del entrenador: origen, background, camino e historia.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState } from 'react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { Check, Clock } from 'lucide-react'
import { ResolvedBonusBadges } from '../featBonoBadges'

function SeccionNarrativa({ titulo, children }) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-2">
        <h4 className="text-[11px] font-black uppercase tracking-widest text-texto-2 shrink-0">{titulo}</h4>
        <span className="flex-1 h-px bg-relleno-2" />
      </div>
      {children}
    </section>
  )
}

/* Texto de historia: la etiqueta encima y el texto debajo. La fila clásica lo
   alinea a la derecha en un renglón, que para un párrafo no se lee. */
function Parrafo({ label, children }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-wide text-tinte mb-0.5">{label}</p>
      <p className="text-sm text-texto leading-relaxed whitespace-pre-line break-words">{children}</p>
    </div>
  )
}

/* Nombre que abre su propio detalle (rasgo, ruta, especialidad) */
function Enlace({ children, onClick, title }) {
  return (
    <button onClick={onClick} title={title}
      className="text-left text-sm font-bold text-texto underline decoration-dotted decoration-texto-2/50
                 underline-offset-2 hover:text-tinte transition-colors">
      {children}
    </button>
  )
}

function Tarjeta({ etiqueta, children }) {
  return (
    <div className="rounded-xl border border-separador bg-fondo px-3 py-2.5">
      <p className="text-[10px] font-black uppercase tracking-widest text-texto-2 mb-0.5">{etiqueta}</p>
      {children}
    </div>
  )
}

function TarjetaCuna({ etiqueta, nombre, descripcion, feat, onFeat }) {
  // La descripción es un párrafo largo de lectura única: sale recortada a dos
  // líneas para que lo que se consulta en juego (rasgo, camino, herramientas)
  // quede a la vista sin desplazarse.
  const [abierta, setAbierta] = useState(false)
  const larga = String(descripcion || '').length > 110
  return (
    <Tarjeta etiqueta={etiqueta}>
      <p className="text-sm font-bold text-texto leading-tight">{nombre || '—'}</p>
      {descripcion && (
        <>
          <p className={`mt-1 text-[12.5px] text-texto-2 leading-relaxed ${larga && !abierta ? 'line-clamp-2' : ''}`}>{descripcion}</p>
          {larga && (
            <button type="button" onClick={() => setAbierta(a => !a)} aria-expanded={abierta}
              className="mt-0.5 text-[12px] font-semibold text-tinte hover:opacity-75">
              {abierta ? i18next.t('ficha:FichaNarrativa.verMenos') : i18next.t('ficha:FichaNarrativa.verMas')}
            </button>
          )}
        </>
      )}
      {feat && (
        <p className="mt-1.5 text-xs text-texto-2">
          {i18next.t('ficha:FichaNarrativa.rasgo', { v: ' ' })}
          <button onClick={() => onFeat(feat)} title={i18next.t('ficha:FichaNarrativa.verDetalleDelRasgo')}
            className="font-bold text-texto underline decoration-dotted decoration-texto-2/50 underline-offset-2 hover:text-tinte transition-colors">
            {feat.feat_name}
          </button>
        </p>
      )}
    </Tarjeta>
  )
}

export function FichaNarrativa({ data, profs, feats, featMet, onFeat, onPath, onSpec, onToggleFeat }) {
  const specs = data.specializations || []
  // Ideales, falencias, conexiones y los detalles libres del personaje son todos
  // lo mismo -una etiqueta y un texto-, así que se pintan de una sola forma.
  const historia = [
    [i18next.t('ficha:FichaNarrativa.ideales'), data.personaje_ideales],
    [i18next.t('ficha:FichaNarrativa.falencias'), data.personaje_falencias],
    [i18next.t('ficha:FichaNarrativa.conexiones'), data.personaje_conexiones],
    ...(data.details || []).map(d => [d.nombre_personaje_detail, d.descripcion_personaje_detail]),
  ].filter(([, texto]) => String(texto ?? '').trim())

  return (
    <>
      <SeccionNarrativa titulo={i18next.t('ficha:FichaNarrativa.origenYTrasfondo')}>
        <div className="grid gap-2 sm:grid-cols-2">
          <TarjetaCuna etiqueta={i18next.t('ficha:FichaNarrativa.origen')} nombre={data.origin_name}
            descripcion={txt(data, 'origin_description')} feat={data.origin_feat} onFeat={onFeat} />
          <TarjetaCuna etiqueta={i18next.t('ficha:FichaNarrativa.background')} nombre={data.background_name}
            descripcion={txt(data, 'background_description')} feat={data.background_feat} onFeat={onFeat} />
        </div>
      </SeccionNarrativa>

      {(data.path || specs.length > 0) && (
        <SeccionNarrativa titulo={i18next.t('ficha:FichaNarrativa.camino')}>
          <div className="space-y-2">
            {data.path && (
              <Tarjeta etiqueta={i18next.t('ficha:FichaNarrativa.trainerPath')}>
                <Enlace onClick={() => onPath(data.path)} title={i18next.t('ficha:FichaNarrativa.verDetalleDeLa')}>
                  {data.path.path_name}
                </Enlace>
                {data.path.path_full_description && (
                  <p className="mt-1 text-[12px] text-texto-2 leading-relaxed line-clamp-3">
                    {txt(data.path, 'path_full_description')}
                  </p>
                )}
                {(data.path_bonos || []).length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {data.path_bonos.map(b => (
                      <span key={b.id}
                        className={`text-[12px] font-bold rounded px-1.5 py-0.5 border ${
                          (b.value || '').toLowerCase() === 'expert'
                            ? 'text-blue-700 bg-blue-50 border-blue-200'
                            : 'text-ok bg-ok/10 border-ok/30'}`}
                        title={`Nivel ${b.level}${(b.target || '') !== 'trainer' ? ` · ${b.target}` : ''}`}>
                        {b.llave}{(b.value || '').toLowerCase() === 'expert' ? i18next.t('ficha:FichaNarrativa.exp') : ''}
                        {(b.target || '') === 'all_pokemon' && <span className="font-normal"> {' '}{i18next.t('ficha:FichaNarrativa.pkmn')}</span>}
                      </span>
                    ))}
                  </div>
                )}
              </Tarjeta>
            )}
            {specs.map(s => (
              <Tarjeta key={s.specialization_id} etiqueta={i18next.t('ficha:FichaNarrativa.especialidad')}>
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <Enlace onClick={() => onSpec(s)} title={i18next.t('ficha:FichaNarrativa.verDetalleDeLa2')}>
                    {s.specialization_name}
                  </Enlace>
                  {s.specialization_pokemon_type_name && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-texto-2 shrink-0">
                      {s.specialization_pokemon_type_name}
                    </span>
                  )}
                </div>
                {s.specialization_description && (
                  <p className="mt-1 text-[12px] text-texto-2 leading-relaxed">{txt(s, 'specialization_description')}</p>
                )}
                {(s.bonos || []).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1"><ResolvedBonusBadges bonos={s.bonos} /></div>
                )}
              </Tarjeta>
            ))}
          </div>
        </SeccionNarrativa>
      )}

      {feats.length > 0 && (
        <SeccionNarrativa titulo={i18next.t('ficha:FichaNarrativa.rasgos')}>
          <div className="space-y-1.5">
            {feats.map(f => {
              const met = featMet(f)
              return (
                <div key={f.personaje_feat_id}
                  className={`flex items-center justify-between gap-2 rounded-xl border border-separador px-3 py-2 ${met ? '' : 'opacity-60'}`}>
                  <div className="min-w-0">
                    <Enlace onClick={() => onFeat(f)} title={i18next.t('ficha:FichaNarrativa.verDetalleDelRasgo')}>{f.feat_name}</Enlace>
                    {!met && (
                      <p className="text-[12px] font-bold text-aviso mt-0.5">{i18next.t('ficha:FichaNarrativa.noCumplePrerequisitos')}</p>
                    )}
                  </div>
                  {/* El interruptor es la única función que solo vive aquí: un
                      rasgo gastado se apaga y sus bonos dejan de contar. */}
                  <button onClick={() => onToggleFeat(f)}
                    title={f.personaje_feat_is_available ? i18next.t('ficha:FichaNarrativa.marcarComoNoDisponible') : i18next.t('ficha:FichaNarrativa.marcarComoDisponible')}
                    className={`shrink-0 flex items-center gap-1.5 text-[12px] font-bold rounded-full border px-2 py-1 transition-colors ${
                      f.personaje_feat_is_available
                        ? 'text-ok bg-ok/10 border-ok/40 hover:bg-ok/15'
                        : 'text-aviso bg-aviso/10 border-aviso/30 hover:bg-aviso/15'}`}>
                    {f.personaje_feat_is_available
                      ? <><Check size={11} strokeWidth={3} /> {' '}{i18next.t('ficha:FichaNarrativa.activado')}</>
                      : <><Clock size={11} /> {' '}{i18next.t('ficha:FichaNarrativa.noDisponible')}</>}
                  </button>
                </div>
              )
            })}
          </div>
        </SeccionNarrativa>
      )}

      {profs.tools.length > 0 && (
        <SeccionNarrativa titulo={i18next.t('ficha:FichaNarrativa.herramientas')}>
          <div className="flex flex-wrap gap-1.5">
            {profs.tools.map(t => (
              <span key={t.name}
                className="text-xs font-semibold text-texto bg-relleno border border-separador rounded-lg px-2 py-1">
                {t.name}
              </span>
            ))}
          </div>
        </SeccionNarrativa>
      )}

      <SeccionNarrativa titulo={i18next.t('ficha:FichaNarrativa.historia')}>
        {historia.length === 0 ? (
          <p className="text-xs text-texto-2 italic">{i18next.t('ficha:FichaNarrativa.sinNotasNarrativasTodavia')}</p>
        ) : (
          <div className="space-y-2.5">
            {historia.map(([label, texto], i) => <Parrafo key={i} label={label}>{texto}</Parrafo>)}
          </div>
        )}
      </SeccionNarrativa>
    </>
  )
}
