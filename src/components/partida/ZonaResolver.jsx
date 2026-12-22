import { useState } from 'react'
import i18next from 'i18next'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import LoteArea from './LoteArea'
import { useObjetivosDm } from '../../hooks/useObjetivosDm'
import { loteDeZona } from '../../lib/zonasMapa'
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
  onAnunciar, onAplicado = null, onDeshacer = null, onCerrar }) {
  const { zona, move, regla, ficha, motivo } = pedido
  const r = regla.resolver
  const { listo, efectividades, objetivos, cargarObjetivo } = useObjetivosDm({ partidaId, presentes, invocados, clima })
  // Lo que la zona no guardó (la lanzó un jugador, o es de antes) lo completa el DM
  const pide = { dc: r.salvacion, mod: r.dano && !r.mitadNivel && /^MOVE/i.test(String(move.move_damage_modifier || '').trim()), nivel: r.dano }
  const [datos, setDatos] = useState(() => ({ dc: zona.datos?.dc ?? null, mod: zona.datos?.mod ?? null, nivel: zona.datos?.nivel ?? null }))
  const falta = (d) => Object.keys(pide).some(k => pide[k] && d[k] == null)
  const [confirmado, setConfirmado] = useState(() => !falta(datos))

  const esCampo = ficha.tipo === 'campo'
  const ent = esCampo ? pokemonsCampo.find(x => String(x.uid) === String(ficha.ref)) : null
  const npc = esCampo && !ent ? npcsCampo.find(x => String(x.uid) === String(ficha.ref)) : null
  const o = esCampo ? null : objetivos.find(x => (ficha.tipo === 'pokemon'
    ? x.tipo === 'pokemon' && String(x.id_personaje_pokemon) === String(ficha.ref)
    : x.tipo === 'trainer' && String(x.id_personaje) === String(ficha.ref)))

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
  const lote = loteDeZona(move, regla, nivel)
  if (!lote) return null
  const attr = String(move.move_save_attribute || '').trim().toUpperCase()
  const ajuste = lote.dano && !r.mitadNivel ? ajusteDanoClima({ clima, tipoMove: move.move_type, quemado: null, curacion: false }) : {}
  const nota = [ajuste.menorDeDos || ajuste.mayorDeDos || ajuste.nota, r.nota ? t(`n_${r.nota}`) : null].filter(Boolean).join('. ')
  return (
    <LoteArea move={move} nombreAtacante={zona.nombre} nivel={nivel} dc={datos.dc} lote={lote}
      modMove={r.mitadNivel ? 0 : datos.mod ?? 0} stab={r.mitadNivel ? 0 : zona.datos?.stab ?? 0}
      dosVeces={ajuste.menorDeDos ? 'menor' : ajuste.mayorDeDos ? 'mayor' : null} notaDano={nota || null}
      party={o ? [o] : []} campo={ent ? [{ ent, esNpc: false }] : npc ? [{ ent: npc, esNpc: true }] : []}
      efectividades={efectividades} cargarObjetivo={cargarObjetivo}
      pedir={sendSalvacionPedida} recibidas={salvacionesRecibidas} restarVida={restarVida} onHpPokemon={onHpPokemon} onHpNpc={onHpNpc}
      sinSalvacion={!r.salvacion} hayEstado={false} ponerEstado={async () => ''} recordarEfecto={null}
      titulo={r.salvacion ? t('tituloSalv', { nombre: zona.nombre, attr, dc: datos.dc }) : t('titulo', { nombre: zona.nombre })}
      explicacion={t('explica', { quien: ficha.nombre, motivo: t(`m_${motivo}`) })}
      frase={(nombre, partes, cola) => t('frase', { zona: zona.nombre, nombre, partes }) + cola}
      anunciar={(texto) => onAnunciar?.(texto)} onDeshacer={onDeshacer} onAplicado={onAplicado}
      onListo={onCerrar} onUnoPorUno={null} onCancelar={onCerrar} />
  )
}
