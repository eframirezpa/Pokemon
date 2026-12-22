// Ponerle a alguien el estado que causa un movimiento (o explicar por qué no), con las mismas reglas en todas partes:
// el ataque del DM (AtaqueDm), la salvación en lote (LoteArea) y las zonas que duran (ZonaResolver).
import i18next from 'i18next'
import { apiFetch } from '../api'
import { clavesEstados, cambiarEstados, alternarEstado, esVolatil, enGracia, estadosInmunes, etiquetaEstado, leerEstados, ESTADOS } from './estados'
import { tirarRondas } from './estadoMovimiento'

const t = (k, o) => i18next.t(`sala:AtaqueDm.${k}`, o)

/** Por qué no se le puede poner (inmune, ya lo tiene, se acaba de recuperar, ya tiene otro) o null */
function impedimento({ estados, estadosMeta, tipos }, estado, combate) {
  const nombreE = etiquetaEstado(estado).toLowerCase()
  const cs = clavesEstados(estados)
  if (estadosInmunes(tipos || []).includes(estado)) return t('esInmuneAPor', { nombreE })
  if (cs.includes(estado)) return t('yaEstaba', { nombreE })
  if (enGracia(estadosMeta, estado, combate)) return t('seAcabaDeRecuperar', { nombreE })
  const nvActual = leerEstados(estados).find(x => !esVolatil(x.clave))
  if (!esVolatil(estado) && nvActual) return t('yaEstaNoPuede', { v: nvActual.label.toLowerCase(), nombreE })
  return null
}

const cola = (estado, rondas, rondasTexto, prof) => {
  const e = ESTADOS.find(x => x.clave === estado)
  return ` · queda ${etiquetaEstado(estado).toLowerCase()} ${e?.icono || ''}${rondas ? t('duraRondas', { dado: rondasTexto, count: rondas }) : ''}${estado === 'congelado' ? t('dcParaLiberarse', { v: 10 + prof }) : ''}`
}

/**
 * A un entrenador o al Pokémon de un jugador (`obj`: la ficha de useObjetivosDm › cargarObjetivo).
 * `estadoMov`: { estado, auto, motivo?, rondas? } de lib/estadoMovimiento.js. Devuelve el texto para el registro ('' si no hay estado).
 */
export async function ponerEstadoAParty(obj, estadoMov, { prof = 2, combate = true } = {}) {
  if (!estadoMov) return ''
  const nombreE = etiquetaEstado(estadoMov.estado).toLowerCase()
  if (estadoMov.auto === false) return t('revisaloAMano', { nombreE, motivo: estadoMov.motivo })
  const no = impedimento(obj, estadoMov.estado, combate)
  if (no) return no
  const cs = clavesEstados(obj.estados)
  // Congelado: DC 10 + la proficiencia de quien lo congela. Retroceso con duración escrita («for 1d4 rounds»): se tira aquí
  const rondas = tirarRondas(estadoMov.rondas)
  const r = cambiarEstados({ claves: cs, meta: obj.estadosMeta }, alternarEstado(cs, estadoMov.estado), { dc: 10 + prof, combate, rondas })
  const url = obj.tipo === 'trainer' ? `/personaje/${obj.id_personaje}/estados` : `/personaje/${obj.id_personaje}/pokemon/${obj.id_personaje_pokemon}/estados`
  const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) }).then(x => x.ok).catch(() => false)
  if (!ok) return t('noSePudoPoner', { nombreE })
  return cola(estadoMov.estado, rondas, estadoMov.rondas, prof)
}

/**
 * A algo del campo del DM (`ent`: la entrada del campo; `setEstadoCampo`: el de la sala, hooks/useEstadosCampo.js).
 * Mismo resultado que ponerEstadoAParty.
 */
export function ponerEstadoACampo(ent, esNpc, estadoMov, setEstadoCampo, { prof = 2, combate = true } = {}) {
  if (!estadoMov) return ''
  const nombreE = etiquetaEstado(estadoMov.estado).toLowerCase()
  if (estadoMov.auto === false || !setEstadoCampo) return t('revisaloAMano', { nombreE, motivo: estadoMov.motivo || '' })
  const no = impedimento({ estados: ent.estados, estadosMeta: ent.estadosMeta, tipos: esNpc ? [] : [ent.type1, ent.type2].filter(Boolean) }, estadoMov.estado, combate)
  if (no) return no
  const rondas = tirarRondas(estadoMov.rondas)
  setEstadoCampo(esNpc ? 'npc' : 'pokemon', ent.uid, alternarEstado(clavesEstados(ent.estados), estadoMov.estado), { dc: 10 + prof, rondas })
  return cola(estadoMov.estado, rondas, estadoMov.rondas, prof)
}
