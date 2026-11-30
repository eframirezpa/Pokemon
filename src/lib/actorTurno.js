// Quién sale al óvalo en el turno actual (components/partida/EntradaTurno.jsx).
import { semilla, siluetaDe } from './siluetas.js'

// Un color fijo por jugador, según su puesto en la party; el DM y sus NPC, de negro
export const COLORES_JUGADOR = ['#7F00B2', '#1F7A5C', '#2463B8', '#B8432F', '#C98A12', '#0E8C9B', '#B83280', '#5B7F1E', '#4B55C4', '#9A5B2E']
export const COLOR_NPC = '#26262E'

export const colorJugador = (idPersonaje, ids) => {
  const orden = [...new Set((ids || []).map(Number))].sort((a, b) => a - b)
  return COLORES_JUGADOR[Math.max(0, orden.indexOf(Number(idPersonaje))) % COLORES_JUGADOR.length]
}

// Rave Stark sale con su propio dibujo y sus animaciones (EntrenadorNordico)
export const esNordico = (nombre) => String(nombre || '').trim().toLowerCase() === 'rave stark'

/**
 * Uno al azar, pero el mismo en todas las pantallas. Cada candidato saca su
 * número y gana el mayor: si otro sale del campo, el elegido no cambia.
 */
export const alAzarEstable = (lista, clave) => {
  let mejor = null, nota = -1
  for (const x of lista) {
    const n = semilla(`${clave}/${x.uid}`)
    if (n > nota) { mejor = x; nota = n }
  }
  return mejor
}

/**
 *   turno, ronda, puesto — participante en turno, ronda y posición en la lista
 *   jugadores            — [{ id, userId, nombre, avatar, pokemon: { id, sprite, talla, hp } }] (con el propio)
 *   ids                  — personajes de la party, para el color
 *   npcs, pokemons       — el campo del DM
 */
export function actorDeTurno({ turno, ronda, puesto, jugadores = [], ids = [], npcs = [], pokemons = [] }) {
  if (!turno) return null
  const clave = `${ronda}-${puesto}-${turno.clave ?? turno.user_id}`
  if (turno.es_master) {
    const npc = alAzarEstable(npcs.filter(n => !(Number(n.hp_current) <= 0)), clave)
    const pk = alAzarEstable(pokemons.filter(p => !p.inBall && !(Number(p.hp_current) <= 0)), clave)
    return {
      clave, color: COLOR_NPC, incognito: !npc || !!npc.hidden,
      avatar: npc && !npc.hidden && npc.avatar ? `/avatars/${npc.avatar}` : null, inicial: npc && !npc.hidden ? npc.name : '?',
      pokemon: pk ? (pk.hidden
        ? { clave: pk.uid, sprite: siluetaDe(pk.uid), oculto: true, talla: null }
        : { clave: pk.uid, sprite: pk.grande || pk.sprite, oculto: false, talla: pk.talla }) : null,
    }
  }
  const j = jugadores.find(x => String(x.userId) === String(turno.user_id))
  const pk = j?.pokemon && !(j.pokemon.hpMax > 0 && j.pokemon.hp <= 0) ? j.pokemon : null
  return {
    estilo: esNordico(j?.nombre) ? 'nordico' : null,
    clave, color: colorJugador(j?.id, ids), incognito: false, avatar: j?.avatar || null, inicial: j?.nombre || turno.nombre || '?',
    pokemon: pk?.grande || pk?.sprite ? { clave: pk.id, sprite: pk.grande || pk.sprite, oculto: false, talla: pk.talla, hielo: pk.especial === 'snow' } : null,
  }
}

/**
 * Dónde va el óvalo (260 x 210 px antes de escalar), en px de la ventana.
 * PC y tablet: arriba a la izquierda, por encima de la party; si la pila llega
 * muy arriba, a su derecha. Celular: abajo a la izquierda, sobre las figuras
 * propias; si la columna de la party llega hasta ahí, a su derecha.
 */
export function lugarEntrada({ w, h, esCelular, total, porFila, escala }) {
  if (esCelular) {
    const e = (w * 0.4) / 260
    const arriba = h - 232 - 210 * e
    const choca = total > 0 && 92 + total * 41 > arriba
    return { izquierda: choca ? 148 : 66, arriba, escala: choca ? Math.min(e, (w - 148 - 75) / 260) : e }
  }
  const filas = total ? Math.ceil(total / porFila) : 0
  const techo = h - 16 - filas * 166 * escala
  const quiere = Math.min(w * (w < 1100 ? 0.26 : 0.2), 380) / 260
  const cabe = (techo - 84 - 8) / 210
  if (cabe >= 0.62) { const e = Math.min(quiere, cabe); return { izquierda: 92, arriba: 84, escala: e } }
  const e = Math.min(quiere, 0.95)
  return { izquierda: 72 + porFila * 200 * escala + 8, arriba: Math.max(84, h * 0.28), escala: e }
}
