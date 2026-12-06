// La ficha de un NPC del DM, de solo lectura y por pestañas, con la misma
// estructura que el panel de combate: Resumen, Acciones, Habilidades y Rasgos.
//
// Sirve en tres sitios: el paso de confirmación al crear o editar, el enlace
// "Ver ficha" de la lista del DM y la ficha del NPC invocado en la partida
// (ahí cada acción que la app sabe tirar trae su botón: `onAccion`).
//
//   monster — la plantilla (npc_monster): de ella se leen acciones, rasgos,
//             equipo, sentidos e idiomas, que son informativos
//   ficha   — la forma común de lib/npcFicha.js (lo editable del NPC)
import { useState } from 'react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import { Swords, ShieldAlert } from 'lucide-react'
import Segmentado from '../ui/Segmentado'
import Ficha from '../ui/Ficha'
import { CasillaProficiencia } from '../ui/CasillaLectura'
import { ResolvedBonusBadges } from '../featBonoBadges'
import { STATS, fichaEfectiva, signo } from '../../lib/npcFicha'
import { accionesDe, calcularAtaque, listaDe, leerAccion, textoDeDano } from '../../lib/npcAcciones'

// Etiquetas en wizard:npc.ficha.pestanas.<valor>
const PESTANAS = ['resumen', 'acciones', 'habilidades', 'rasgos']

const Titulo = ({ children }) => (
  <h4 className="text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 mb-1.5">{children}</h4>
)

// "Nombre. Texto…" con el nombre en negrita
function Parrafo({ texto }) {
  const a = leerAccion(texto)
  return (
    <p className="text-[13px] leading-snug">
      <b>{a.titulo}.</b> <span className="text-texto-2">{a.descripcion}</span>
    </p>
  )
}

function Accion({ accion, monster, efectiva, onAccion, bloqueo }) {
  const { t } = useTranslation('wizard')
  const c = calcularAtaque(accion, monster, efectiva)
  const sv = accion.salvacion
  return (
    <div className="bg-superficie rounded-xl px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold leading-tight">
            {accion.nombre}
            {accion.arma && <span className="font-normal text-texto-2"> · {accion.arma}</span>}
            {accion.uso && <span className="ml-1.5 text-[11px] font-semibold text-tinte bg-tinte/10 rounded px-1.5 py-0.5 align-middle">{accion.uso}</span>}
          </p>
          {c && (
            <p className="text-[13px] mt-0.5 tabular-nums">
              <span className="font-bold text-tinte">{signo(c.bono)}</span> {t('npc.ficha.alAtaque')}
              <span className="text-texto-2"> {' '}{i18next.t('modales:FichaNpcVista.prof', { v: c.stat.toUpperCase() })}</span>
              {accion.ataque.dano && <> · <span className="font-semibold">{textoDeDano(accion.ataque, c.modDano)}</span></>}
            </p>
          )}
          {sv && (
            <p className="text-[13px] mt-0.5 tabular-nums">
              <Trans t={t} i18nKey="npc.ficha.salvacionDe" values={{ atributo: sv.atributo, dc: sv.dc }} components={{ 1: <b />, 3: <b /> }} />
              {sv.dano && <> · <span className="font-semibold">{textoDeDano({ dano: sv.dano })}</span>{sv.mitad && <span className="text-texto-2">{t('npc.ficha.mitad')}</span>}</>}
            </p>
          )}
        </div>
        {onAccion && accion.automatica && (
          <button type="button" onClick={() => onAccion(accion)} disabled={!!bloqueo} title={bloqueo || t('npc.ficha.usarNombre', { nombre: accion.nombre })}
            className="shrink-0 inline-flex items-center gap-1 h-[30px] px-3 rounded-full bg-acento hover:bg-acento-hover text-white text-[13px] font-semibold
                       disabled:opacity-40 disabled:cursor-not-allowed">
            {sv ? <ShieldAlert size={14} /> : <Swords size={14} />} {t('npc.ficha.usar')}
          </button>
        )}
      </div>
      <p className="text-[12px] text-texto-2 leading-snug mt-1.5">{accion.descripcion}</p>
    </div>
  )
}

export default function FichaNpcVista({ nombre, avatar, monster, ficha, hpActual = null, notas = '', onAccion = null, bloqueo = null, pestanaInicial = 'resumen' }) {
  const { t } = useTranslation('wizard')
  const [tab, setTab] = useState(pestanaInicial)
  const ef = fichaEfectiva(ficha)
  const acciones = accionesDe(monster)
  const adicionales = listaDe(monster, 'bonus_action', 5)
  const reacciones = listaDe(monster, 'reaction', 5)
  const rasgos = listaDe(monster, 'trait', 5)
  const equipo = listaDe(monster, 'gear', 10)
  const sentidos = listaDe(monster, 'sense', 5)
  const idiomas = listaDe(monster, 'language', 5)
  const conAlgo = ef.skills.filter(s => s.pref || s.expert || Number(s.bonus))

  return (
    <div>
      {/* Cabecera: quién es */}
      <div className="flex items-center gap-3">
        {avatar && (
          <img src={`/avatars/${avatar}`} alt="" className="w-16 h-16 rounded-2xl object-cover bg-relleno shrink-0"
            onError={e => { e.currentTarget.style.opacity = '0.2' }} />
        )}
        <div className="min-w-0">
          <p className="text-[17px] font-bold tracking-[-.02em] truncate">{nombre}</p>
          <p className="text-[13px] text-texto-2 truncate">
            {t('npc.ficha.nivel', { tipo: monster?.npc_monster_name, n: ef.nivel })}
          </p>
          <p className="text-[12px] text-texto-2 truncate">
            {[monster?.npc_monster_creature_type, monster?.npc_monster_size, monster?.npc_monster_sr != null ? `SR ${monster.npc_monster_sr}` : null].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-3">
        <Ficha etiqueta="HP" valor={hpActual != null ? `${hpActual}/${ef.hp}` : ef.hp} className={hpActual != null ? '[&_b]:text-base [&_b]:leading-7' : ''} />
        <Ficha etiqueta="AC" valor={ef.ac} />
        <Ficha etiqueta={t('npc.ficha.prof')} valor={signo(ef.prof)} />
        <Ficha etiqueta={t('npc.ficha.iniciativa')} valor={signo(ef.initiative)} />
        <Ficha etiqueta={t('npc.ficha.velocidad')} valor={ef.speed} unidad="ft" />
        <Ficha etiqueta={t('npc.ficha.percepcion')} valor={ef.pasiva} />
      </div>

      <Segmentado opciones={PESTANAS.map(valor => ({ valor, etiqueta: t(`npc.ficha.pestanas.${valor}`) }))} valor={tab} onChange={setTab} envolver className="mt-3" etiqueta={t('npc.ficha.secciones')} />

      <div className="mt-3 space-y-4">
        {tab === 'resumen' && (
          <>
            <div>
              <Titulo>{t('npc.ficha.caracteristicas')}</Titulo>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {STATS.map(k => (
                  <Ficha key={k} etiqueta={k.toUpperCase()} valor={ef.stats[k].score} sub={signo(ef.stats[k].mod)} />
                ))}
              </div>
            </div>
            <div>
              <Titulo>{t('npc.ficha.salvaciones')}</Titulo>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {STATS.map(k => (
                  <div key={k} className="bg-superficie rounded-xl px-2 py-1.5 flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5 text-[12px] font-semibold text-texto-2">
                      <CasillaProficiencia pref={ef.stats[k].saveProf} expert={false} /> {k.toUpperCase()}
                    </span>
                    <b className="text-[14px] tabular-nums">{signo(ef.stats[k].save)}</b>
                  </div>
                ))}
              </div>
            </div>
            {(sentidos.length > 0 || idiomas.length > 0) && (
              <div className="text-[13px] space-y-0.5">
                {sentidos.length > 0 && <p><b>{t('npc.ficha.sentidos')}</b> <span className="text-texto-2">{sentidos.join(', ')}</span></p>}
                {idiomas.length > 0 && <p><b>{t('npc.ficha.idiomas')}</b> <span className="text-texto-2">{idiomas.join(', ')}</span></p>}
              </div>
            )}
            {notas && (
              <div>
                <Titulo>{t('npc.ficha.notasDm')}</Titulo>
                <p className="text-[13px] whitespace-pre-wrap">{notas}</p>
              </div>
            )}
          </>
        )}

        {tab === 'acciones' && (
          <>
            {bloqueo && <p className="text-[13px] font-semibold text-aviso">⛔ {bloqueo}</p>}
            <div>
              <Titulo>{t('npc.ficha.acciones')}</Titulo>
              {acciones.length === 0
                ? <p className="text-[13px] text-texto-2">{t('npc.ficha.sinAcciones')}</p>
                : <div className="space-y-1.5">{acciones.map((a, i) => <Accion key={i} accion={a} monster={monster} efectiva={ef} onAccion={onAccion} bloqueo={bloqueo} />)}</div>}
            </div>
            {adicionales.length > 0 && (
              <div>
                <Titulo>{t('npc.ficha.adicionales')}</Titulo>
                <div className="space-y-1.5">{adicionales.map((tx, i) => <div key={i} className="bg-superficie rounded-xl px-3 py-2.5"><Parrafo texto={tx} /></div>)}</div>
              </div>
            )}
            {reacciones.length > 0 && (
              <div>
                <Titulo>{t('npc.ficha.reacciones')}</Titulo>
                <div className="space-y-1.5">{reacciones.map((tx, i) => <div key={i} className="bg-superficie rounded-xl px-3 py-2.5"><Parrafo texto={tx} /></div>)}</div>
              </div>
            )}
          </>
        )}

        {tab === 'habilidades' && (
          <>
            <div>
              <Titulo>{t('npc.ficha.habilidades')}</Titulo>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {ef.skills.map(s => (
                  <div key={s.id_skill} className="flex items-center gap-2 min-w-0">
                    <CasillaProficiencia pref={s.pref} expert={s.expert} />
                    <span className={`w-8 shrink-0 text-right text-[13px] font-bold tabular-nums ${s.mod < 0 ? 'text-peligro' : ''}`}>{signo(s.mod)}</span>
                    <span className="text-[13px] truncate">{s.skill_name} <span className="text-texto-2">({s.related})</span></span>
                  </div>
                ))}
              </div>
              {conAlgo.length === 0 && <p className="text-[12px] text-texto-2 mt-1.5">{t('npc.ficha.sinCompetencias')}</p>}
            </div>
            <div>
              <Titulo>{i18next.t('modales:FichaNpcVista.feats')}</Titulo>
              {(ficha.feats || []).length === 0
                ? <p className="text-[13px] text-texto-2">{t('npc.ficha.sinFeats')}</p>
                : <div className="space-y-1.5">
                    {ficha.feats.map((f, i) => (
                      <div key={f.key ?? i} className="bg-superficie rounded-xl px-3 py-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <b className="text-[14px]">{f.feat_name}</b>
                          <ResolvedBonusBadges bonos={(f.bonos || []).map(b => {
                            const porNivel = /(\d+)\s*per\s*l/i.exec(String(b.value || ''))
                            return String(b.type || '').toLowerCase() === 'healing' && porNivel ? { ...b, value: String(Number(porNivel[1]) * ef.nivel) } : b
                          })} />
                        </div>
                        {f.feat_benefits && <p className="text-[12px] text-texto-2 leading-snug mt-1">{txt(f, 'feat_benefits')}</p>}
                      </div>
                    ))}
                  </div>}
            </div>
          </>
        )}

        {tab === 'rasgos' && (
          <>
            <div>
              <Titulo>{t('npc.ficha.rasgos')}</Titulo>
              {rasgos.length === 0
                ? <p className="text-[13px] text-texto-2">{t('npc.ficha.sinRasgos')}</p>
                : <div className="space-y-1.5">{rasgos.map((tx, i) => <div key={i} className="bg-superficie rounded-xl px-3 py-2.5"><Parrafo texto={tx} /></div>)}</div>}
            </div>
            {equipo.length > 0 && (
              <div>
                <Titulo>{t('npc.ficha.equipo')}</Titulo>
                <div className="flex flex-wrap gap-1.5">
                  {equipo.map((tx, i) => <span key={i} className="text-[13px] bg-superficie rounded-full px-3 py-1">{tx}</span>)}
                </div>
              </div>
            )}
            {monster?.npc_monster_notes && (
              <div>
                <Titulo>{t('npc.ficha.notasPlantilla')}</Titulo>
                <p className="text-[13px] text-texto-2">{monster.npc_monster_notes}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
