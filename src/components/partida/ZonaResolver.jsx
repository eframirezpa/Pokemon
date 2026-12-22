import { useEffect, useState } from 'react'
import i18next from 'i18next'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import LoteArea from './LoteArea'
import DanoMoveModal from '../DanoMoveModal'
import { useObjetivosDm } from '../../hooks/useObjetivosDm'
import { loteDeZona, desventajaPorLluvia } from '../../lib/zonasMapa'
import { ponerEstadoAParty, ponerEstadoACampo } from '../../lib/estadoAObjetivo'
import { apiFetch } from '../../api'
import { ajusteDanoClima } from '../../lib/clima'

const t = (k, o) => i18next.t(`sala:ZonaResolver.${k}`, o)
const numero = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Math.trunc(Number(v)))

/**
 * Lo que hace una zona que dura (Springtide Storm, Smog, Hail…) a quien entra en ella, empieza o termina su turno dentro.
 * El aviso del mapa (MapaSala) lo abre con «Resolver»: pide la salvación al dueño (o la tira la app si es del DM),
 * trae el daño tirado con lo que guardó la zona al lanzarse (DC, «Move», nivel, STAB) y lo aplica.
 *
 *   pedido: { zona: { nombre, tipo, datos }, move (entero), regla (lib/zonasMapa.js › reglaDeZona), ficha: { tipo, ref, nombre }, motivo }
 */
export default function ZonaResolver({ partidaId, pedido, presentes = [], invocados = {}, clima = null, pokemonsCampo = [], npcsCampo = [],
  sendSalvacionPedida = null, salvacionesRecibidas = null, onHpPokemon = null, onHpNpc = null, restarVida = true,
  setEstadoCampo = null, ponerEfecto = null, combate = true,
  onAnunciar, onAplicado = null, onDeshacer = null, onCerrar }) {
  const { zona, move, regla, ficha, motivo } = pedido
  const r = regla.resolver
  const { listo, efectividades, cargarObjetivo, buscar } = useObjetivosDm({ partidaId, presentes, invocados, clima })
  // Lo que la zona no guardó (la lanzó un jugador, o es de antes) lo completa el DM
  const conDados = (r.dano && !r.mitadNivel) || (r.cura && !r.prof)
  const pide = { dc: !!r.salvacion, mod: conDados && /^MOVE/i.test(String(move.move_damage_modifier || '').trim()), nivel: !!r.dano || (r.cura && !r.prof) }
  const [datos, setDatos] = useState(() => ({ dc: zona.datos?.dc ?? null, mod: zona.datos?.mod ?? null, nivel: zona.datos?.nivel ?? null }))
  const falta = (d) => Object.keys(pide).some(k => pide[k] && d[k] == null)
  const [confirmado, setConfirmado] = useState(() => !falta(datos))

  const esCampo = ficha.tipo === 'campo'
  const ent = esCampo ? pokemonsCampo.find(x => String(x.uid) === String(ficha.ref)) : null
  const npc = esCampo && !ent ? npcsCampo.find(x => String(x.uid) === String(ficha.ref)) : null
  // De la party se resuelve esté o no conectado su dueño: sin él, el resultado lo marca el DM
  const hallado = esCampo ? null : buscar(ficha.tipo, ficha.ref)
  const o = hallado?.o || null

  if (!esCampo && !listo) return null
  if (esCampo ? !(ent || npc) : !o) {
    return (
      <Hoja z="z-[126]" ancho="sm:max-w-sm" titulo={t('titulo', { nombre: zona.nombre })} onClose={onCerrar}>
        <p className="text-[14px] text-texto-2">{t('noEsta', { nombre: ficha.nombre })}</p>
        <div className="mt-4 flex justify-end"><Boton onClick={onCerrar}>{t('cerrar')}</Boton></div>
      </Hoja>
    )
  }

  if (!confirmado) {
    const campo = (k, etiqueta) => pide[k] && (
      <label key={k} className="flex items-center justify-between gap-3 text-[14px]">{etiqueta}
        <input type="number" value={datos[k] ?? ''} aria-label={etiqueta} onChange={e => setDatos(d => ({ ...d, [k]: numero(e.target.value) }))}
          className="w-20 h-9 rounded-lg bg-relleno text-center font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
      </label>
    )
    return (
      <Hoja z="z-[126]" ancho="sm:max-w-sm" titulo={t('titulo', { nombre: zona.nombre })} onClose={onCerrar}>
        <p className="text-[13px] text-texto-2 -mt-1 mb-3">{t('faltan')}</p>
        <div className="space-y-2">{campo('dc', t('dc'))}{campo('mod', t('mod'))}{campo('nivel', t('nivel'))}</div>
        <div className="mt-4 flex justify-end"><Boton disabled={falta(datos)} onClick={() => setConfirmado(true)}>{t('seguir')}</Boton></div>
      </Hoja>
    )
  }

  const nivel = datos.nivel ?? 1
  if (r.cura) {
    return <CuraZona zona={zona} move={move} regla={r} ficha={ficha} motivo={motivo} nivel={nivel} mod={datos.mod ?? 0}
      o={o} ent={ent} npc={npc} cargarObjetivo={cargarObjetivo} onHpPokemon={onHpPokemon} onHpNpc={onHpNpc}
      onAnunciar={onAnunciar} onAplicado={onAplicado} onCerrar={onCerrar} />
  }
  const lote = loteDeZona(move, regla, nivel)
  if (!lote) return null
  const attr = String(move.move_save_attribute || '').trim().toUpperCase()
  const ajuste = lote.dano && !r.mitadNivel ? ajusteDanoClima({ clima, tipoMove: move.move_type, quemado: null, curacion: false }) : {}
  const lluvia = r.salvacion ? desventajaPorLluvia(move, clima) : null
  const nota = [ajuste.menorDeDos || ajuste.mayorDeDos || ajuste.nota, lluvia ? t('n_lluvia') : null, r.danoSiempre ? t('n_danoSiempre') : null, hallado && !hallado.conectado ? t('n_desconectado') : null].filter(Boolean).join('. ')
  return (
    <LoteArea move={move} nombreAtacante={zona.nombre} nivel={nivel} dc={datos.dc} lote={lote}
      modMove={r.mitadNivel ? 0 : datos.mod ?? 0} stab={r.mitadNivel ? 0 : zona.datos?.stab ?? 0}
      dosVeces={ajuste.menorDeDos ? 'menor' : ajuste.mayorDeDos ? 'mayor' : null} notaDano={nota || null}
      party={o ? [o] : []} campo={ent ? [{ ent, esNpc: false }] : npc ? [{ ent: npc, esNpc: true }] : []}
      efectividades={efectividades} cargarObjetivo={cargarObjetivo}
      pedir={sendSalvacionPedida} recibidas={salvacionesRecibidas} restarVida={restarVida} onHpPokemon={onHpPokemon} onHpNpc={onHpNpc}
      sinSalvacion={!r.salvacion} recordarEfecto={null} danoSiempre={!!r.danoSiempre} desventajaExtra={lluvia}
      hayEstado={!!r.estado} margenEstado={r.estado?.margen || 0}
      ponerEstado={(fichaObj) => ponerEstadoAParty(fichaObj, r.estado, { combate })}
      ponerEstadoCampo={(e, esNpc) => ponerEstadoACampo(e, esNpc, r.estado, setEstadoCampo, { combate })}
      alFallar={r.efecto && ponerEfecto ? (f) => ponerEfecto({ nombre: t(`e_${r.efecto}`, { zona: zona.nombre }), descripcion: t(`e_${r.efecto}_desc`), rondas: 1, objetivo_clave: f.figura, objetivo_nombre: f.nombre, origen_nombre: zona.origenNombre || null }) : null}
      titulo={r.salvacion ? t('tituloSalv', { nombre: zona.nombre, attr, dc: datos.dc }) : t('titulo', { nombre: zona.nombre })}
      explicacion={t('explica', { quien: ficha.nombre, motivo: t(`m_${motivo}`) })}
      frase={(nombre, partes, cola) => t('frase', { zona: zona.nombre, nombre, partes }) + cola}
      anunciar={(texto) => onAnunciar?.(texto)} onDeshacer={onDeshacer} onAplicado={onAplicado}
      onListo={onCerrar} onUnoPorUno={null} onCancelar={onCerrar} />
  )
}

/** Una zona que cura (Grassy Terrain, Lunar Blessing): cada quien con su tirada, que el DM puede cambiar antes de aplicar */
function CuraZona({ zona, move, regla, ficha, motivo, nivel, mod, o, ent, npc, cargarObjetivo, onHpPokemon, onHpNpc, onAnunciar, onAplicado, onCerrar }) {
  // Lunar Blessing: sus dados + el «Move» de quien la lanzó. Grassy Terrain: la proficiencia de quien se cura
  const [cantidad, setCantidad] = useState(null)
  const [aplicando, setAplicando] = useState(false)
  // La ficha de quien se cura: su vida máxima (para no pasarse) y su proficiencia
  const [topeLeido, setTope] = useState(null)
  useEffect(() => {
    let vigente = true
    const poner = (n) => { if (vigente && regla.prof) setCantidad(Number(n) || 2) }
    if (o) cargarObjetivo(o).then(f => { if (vigente) setTope(Number(f.hpMax) || null); poner(f.prof) }).catch(() => poner(2))
    else if (!regla.prof) return undefined
    else if (ent) apiFetch(`/master/pokemon/${ent.master_pokemon_id}`).then(x => x.json()).then(d => poner(d.pokemon_proficient)).catch(() => poner(2))
    else poner(2)
    return () => { vigente = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, al abrir
  }, [])
  const n = Math.max(0, Math.floor(Number(cantidad) || 0))
  const aplicar = async (total = n) => {
    const n = Math.max(0, Math.floor(Number(total) || 0))   // (la de la ventana de dados llega aquí)
    if (aplicando || !n) return onCerrar()
    setAplicando(true)
    if (o) {
      // el máximo de vida, por si la ficha aún no había llegado
      const tope = topeLeido ?? await cargarObjetivo(o).then(f => Number(f.hpMax) || null).catch(() => null)
      const url = o.tipo === 'trainer' ? `/personaje/${o.id_personaje}/combate` : `/personaje/${o.id_personaje}/pokemon/${o.id_personaje_pokemon}/combate`
      const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify(tope ? { delta_hp: n, tope_hp: tope } : { delta_hp: n }) }).then(x => x.ok).catch(() => false)
      if (ok) onAplicado?.()
    } else if (ent) onHpPokemon?.(ent.uid, n)
    else if (npc) onHpNpc?.(npc.uid, n)
    onAnunciar?.(t('fraseCura', { zona: zona.nombre, nombre: ficha.nombre, n }) + (regla.quitaEstados ? t('estadosAMano') : ''))
    onCerrar()
  }
  // Con dados (Lunar Blessing): la ventana de dados de siempre, con el «Move» de quien la lanzó
  if (!regla.prof) {
    return <DanoMoveModal move={move} nivel={nivel} power={{ nombre: 'Move', mod }} objetivo={ficha.nombre}
      onConfirmar={(r) => aplicar(r.total)} onOmitir={onCerrar} />
  }
  return (
    <Hoja z="z-[126]" ancho="sm:max-w-sm" titulo={t('titulo', { nombre: zona.nombre })} onClose={aplicando ? undefined : onCerrar}>
      <p className="text-[13px] text-texto-2 -mt-1 mb-3">{t(regla.prof ? 'explicaCuraProf' : 'explicaCura', { quien: ficha.nombre, motivo: t(`m_${motivo}`) })}{regla.quitaEstados ? ` ${t('n_quitaEstados')}` : ''}</p>
      <label className="flex items-center justify-between gap-3 text-[14px]">{t('recupera')}
        <input type="number" min={0} value={cantidad ?? ''} aria-label={t('recupera')} onChange={e => setCantidad(e.target.value === '' ? '' : Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          className="w-20 h-9 rounded-lg bg-relleno text-center font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
      </label>
      <div className="mt-4 flex justify-between gap-2">
        <Boton variante="plano" tamano="sm" disabled={aplicando} onClick={onCerrar}>{t('noCura')}</Boton>
        <Boton disabled={aplicando || !n} onClick={() => aplicar()}>{t('curar', { n })}</Boton>
      </div>
    </Hoja>
  )
}
