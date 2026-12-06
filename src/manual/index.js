import empezar from './temas/empezar.js'
import entrenador from './temas/entrenador.js'
import sala from './temas/sala.js'
import combate from './temas/combate.js'
import dm from './temas/dm.js'
import referencia from './temas/referencia.js'
import empezarEn from './temas/en/empezar.js'
import entrenadorEn from './temas/en/entrenador.js'
import salaEn from './temas/en/sala.js'
import combateEn from './temas/en/combate.js'
import dmEn from './temas/en/dm.js'
import referenciaEn from './temas/en/referencia.js'

/**
 * Manual de la app, un tema por pantalla.
 *
 * Cada tema: { id, titulo, resumen, para: 'todos'|'trainer'|'dm', bloques, ver? }
 * Bloques (se pintan en orden, ver Bloques.jsx):
 *   { p }        párrafo          { h }        subtítulo
 *   { pasos: [] } lista numerada  { lista: [] } lista con viñetas
 *   { tabla: { cols, filas } }    { img, alt, pie } captura de /public/manual
 *   { nota }     aviso            { consejo }  sugerencia
 * En el texto: **negrita** y [texto](id-de-tema) para enlazar otro tema.
 * `ver` lista temas relacionados que salen al final.
 *
 * Idiomas (plan de idiomas, etapa 7): temas/ en español y temas/en/ en inglés,
 * con los mismos ids, roles, capturas y enlaces (lo vigila test/manual.test.js).
 * Las funciones reciben `idioma` ('es' por defecto); Manual.jsx pasa el de la
 * interfaz. Las capturas son las mismas en los dos idiomas.
 */
export const GRUPOS = [
  { id: 'empezar', titulo: 'Empezar', descripcion: 'Cuenta, partidas y primeros pasos', temas: empezar },
  { id: 'entrenador', titulo: 'Tu entrenador', descripcion: 'Personaje, Pokémon, ficha y experiencia', temas: entrenador },
  { id: 'sala', titulo: 'La sala de juego', descripcion: 'Pantalla, iconos, party y celular', temas: sala },
  { id: 'combate', titulo: 'Combate', descripcion: 'Turnos, ataques, dados, estados y clima', temas: combate },
  { id: 'dm', titulo: 'Para el DM', descripcion: 'Preparar y dirigir la partida', temas: dm },
  { id: 'referencia', titulo: 'Referencia', descripcion: 'Siglas y problemas frecuentes', temas: referencia },
]

export const GRUPOS_EN = [
  { id: 'empezar', titulo: 'Getting started', descripcion: 'Account, games and first steps', temas: empezarEn },
  { id: 'entrenador', titulo: 'Your trainer', descripcion: 'Character, Pokémon, sheet and experience', temas: entrenadorEn },
  { id: 'sala', titulo: 'The game room', descripcion: 'Screen, icons, party and phone', temas: salaEn },
  { id: 'combate', titulo: 'Combat', descripcion: 'Turns, attacks, dice, conditions and weather', temas: combateEn },
  { id: 'dm', titulo: 'For the DM', descripcion: 'Preparing and running the game', temas: dmEn },
  { id: 'referencia', titulo: 'Reference', descripcion: 'Acronyms and common problems', temas: referenciaEn },
]

// Todos los temas en orden de lectura, con su grupo
const aplanar = (grupos) => grupos.flatMap(g => g.temas.map(t => ({ ...t, grupo: g.id })))
export const TEMAS = aplanar(GRUPOS)
export const TEMAS_EN = aplanar(GRUPOS_EN)

const MANUALES = { es: { grupos: GRUPOS, temas: TEMAS }, en: { grupos: GRUPOS_EN, temas: TEMAS_EN } }
/** Grupos y temas de un idioma ('es' si no hay manual en ese idioma). */
export const manualDe = (idioma = 'es') => MANUALES[idioma] || MANUALES.es

export const temaPorId = (id, idioma) => manualDe(idioma).temas.find(t => t.id === id) || null
export const grupoDe = (tema, idioma) => manualDe(idioma).grupos.find(g => g.id === tema?.grupo) || null

/** Anterior y siguiente en el orden de lectura (null en los extremos). */
export function vecinos(id, idioma) {
  const temas = manualDe(idioma).temas
  const i = temas.findIndex(t => t.id === id)
  return { anterior: i > 0 ? temas[i - 1] : null, siguiente: i >= 0 && i < temas.length - 1 ? temas[i + 1] : null }
}

// Texto plano de un tema, para buscar (sin marcas ni enlaces)
const plano = (s) => String(s || '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
export const normalizar = (s) => plano(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export function textoDe(tema) {
  const partes = [tema.titulo, tema.resumen]
  for (const b of tema.bloques) {
    if (b.p) partes.push(b.p)
    if (b.h) partes.push(b.h)
    if (b.nota) partes.push(b.nota)
    if (b.consejo) partes.push(b.consejo)
    if (b.pasos) partes.push(...b.pasos)
    if (b.lista) partes.push(...b.lista)
    if (b.tabla) partes.push(...b.tabla.filas.flat())
    if (b.pie) partes.push(b.pie)
  }
  return partes.map(plano).join(' \n ')
}

/**
 * Busca en el manual. Cada palabra tiene que aparecer (sin importar tildes ni
 * mayúsculas). Ordena por dónde aparece: título, resumen y luego el cuerpo.
 * → [{ tema, extracto }]
 */
export function buscar(consulta, temas = TEMAS) {
  const palabras = normalizar(consulta).split(/\s+/).filter(w => w.length > 1)
  if (!palabras.length) return []
  const out = []
  for (const tema of temas) {
    const cuerpo = textoDe(tema)
    const n = normalizar(cuerpo)
    if (!palabras.every(w => n.includes(w))) continue
    const tit = normalizar(tema.titulo), res = normalizar(tema.resumen)
    const puntos = palabras.reduce((a, w) => a + (tit.includes(w) ? 10 : 0) + (res.includes(w) ? 4 : 0) + 1, 0)
    // Extracto: la frase donde aparece la primera palabra
    const i = n.indexOf(palabras[0])
    const ini = Math.max(0, cuerpo.lastIndexOf('\n', i) + 1)
    const fin = cuerpo.indexOf('\n', i)
    const frase = cuerpo.slice(ini, fin === -1 ? undefined : fin).trim()
    out.push({ tema, puntos, extracto: frase.length > 160 ? frase.slice(0, 157) + '…' : frase })
  }
  return out.sort((a, b) => b.puntos - a.puntos)
}

/** Temas que le tocan a cada rol (el DM ve todo; el jugador, sin lo del DM). */
export const temasPara = (rol, idioma) => {
  const temas = manualDe(idioma).temas
  return rol === 'dm' ? temas : temas.filter(t => t.para !== 'dm')
}
