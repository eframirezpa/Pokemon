// Quién puede tener token en el mapa de combate y cómo se ve. Junta lo que la
// sala ya sabe (la party, quién está presente, qué Pokémon tiene invocado cada
// uno, el campo del DM) con las posiciones guardadas.
//
// Sin nada del navegador: se prueba con node --test.
import { claveToken, ladoDeTalla, huellaEnCapa } from './mapa.js'
import { clavesEstados } from './estados.js'
import { colorJugador } from './actorTurno.js'
import { siluetaDe, SILUETA_NPC } from './siluetas.js'

// Borde de lo del DM: claro, para que se distinga sobre cualquier mapa (los
// jugadores llevan cada uno su color)
export const COLOR_DM = '#F2F2F7'

const vidaDe = (hp, max) => {
  const m = Number(max) || 0
  return m > 0 ? { hp: Math.max(0, Math.min(m, Number(hp) || 0)), max: m } : null
}

const igual = (a, b) => a != null && b != null && String(a) === String(b)

/**
 * @returns [{ clave, tipo, ref, nombre, imagen, forma, color, mia, oculta, token, vida, especie, dato }]
 *   forma  → 'retrato' (cara de entrenador o NPC), 'sprite' (Pokémon) o 'silueta'
 *   mia    → la puede mover quien mira
 *   oculta → el DM la tiene oculta (él la ve, marcada; los jugadores ven una silueta)
 *   token  → { col, fila } o null si todavía no está en el mapa
 *   lado   → casillas de lado que ocupa (1 a 4). Puesto en el mapa manda lo que guardó el servidor
 *   estados → claves de sus estados alterados ([] en lo oculto del DM para los jugadores)
 *   enTurno → es su turno (el entrenador y su Pokémon; en el turno del DM, todo lo suyo)
 *   vel, usado, turnoMov, prev → movimiento por turno: lo que guarda el servidor con el token
 *   vida   → { hp, max } o null si quien mira no la puede saber (lo oculto del DM)
 *   especie → 'pokemon' o 'persona': un Pokémon se puede consultar y atrapar
 *   dueno  → en lo de los jugadores: el id del personaje (el propio, o el entrenador del Pokémon)
 *   dato   → solo en lo del DM: su entrada del campo, que es lo que piden la Pokédex y la pokébola
 */
export function fichasDelMapa({
  party = [], presentes = [], invocados = {}, activePokemons = [], activeNpcs = [], tokens = [],
  isMaster = false, userId = null, personajeId = null, pokemonInvocado = null, avatarPropio = null, turno = null,
}) {
  const puesto = new Map(tokens.map(t => [claveToken(t.tipo, t.ref), t]))
  const ids = party.map(c => c.id_personaje)
  const out = []
  // `talla` y `estadosTexto` son de paso: de ahí salen `lado` y `estados`
  const sumar = ({ talla = null, estadosTexto = null, estadosMeta = null, ...f }) => {
    const t = puesto.get(claveToken(f.tipo, f.ref)) || null
    out.push({
      ...f, clave: claveToken(f.tipo, f.ref),
      token: t ? { col: t.col, fila: t.fila } : null,
      lado: t?.lado || ladoDeTalla(talla),
      // Movimiento por turno: velocidad base en pies, lo gastado y en qué turno, y si hay algo que deshacer
      vel: t?.vel ?? null, usado: t?.usado ?? 0, turnoMov: t?.turno ?? null, prev: !!t?.prev,
      // Etapa 6: con qué modos se mueve ([{ modo, ft }]), si corrió en `turnoMov`, y si su estado no le deja moverse
      vels: t?.vels || [], corrio: !!t?.corrio,
      // Etapa 8: se retiró este turno, diagonales que arrastra (5-10-5), ronda en la que lo del DM gastó la reacción
      retiro: !!t?.retiro, diag: t?.diag || 0, reac: t?.reac ?? null,
      derribado: clavesEstados(estadosTexto).includes('derribado'),
      estados: clavesEstados(estadosTexto),
      inmovil: (() => { const cs = clavesEstados(estadosTexto); return cs.includes('dormido') || cs.includes('congelado') || (cs.includes('paralizado') && !!estadosMeta?.paralizado?.incapacitado) })(),
    })
  }
  const turnoDm = !!turno?.es_master
  // El turno es del usuario; si la iniciativa dice con qué personaje juega, solo ese
  const turnoDe = (c) => !!turno && !turnoDm && igual(turno.user_id, c.user_id)
    && (turno.personaje_id == null || igual(turno.personaje_id, c.id_personaje))

  // Entrenadores en juego: los presentes, y los que ya tienen token aunque se
  // hayan desconectado (su token no desaparece del mapa por cerrar la pestaña)
  const enJuego = new Map()
  for (const p of presentes) {
    if (p.role === 'master' || p.personaje_id == null) continue
    if (!enJuego.has(String(p.personaje_id))) enJuego.set(String(p.personaje_id), p)
  }
  for (const t of tokens) {
    if (t.tipo === 'personaje' && !enJuego.has(String(t.ref))) enJuego.set(String(t.ref), null)
  }
  // El propio siempre: si se cae la conexión con la mesa, uno deja de figurar
  // entre los presentes, pero su entrenador no puede desaparecerle del mapa
  if (!isMaster && personajeId != null && !enJuego.get(String(personajeId))) {
    enJuego.set(String(personajeId), { user_id: userId, personaje_id: personajeId, avatar_face_url: avatarPropio })
  }

  for (const [k, pres] of enJuego) {
    const c = party.find(x => igual(x.id_personaje, k))
    if (!c) continue
    const propio = igual(c.user_id, userId) && (personajeId == null || igual(c.id_personaje, personajeId))
    const color = colorJugador(c.id_personaje, ids)
    sumar({
      tipo: 'personaje', ref: c.id_personaje, dueno: c.id_personaje, nombre: c.nombre_personaje || pres?.user_name || '?',
      imagen: pres?.avatar_face_url || null, forma: 'retrato', color, mia: isMaster || propio, oculta: false,
      vida: vidaDe(c.personaje_current_hp ?? c.personaje_hp, c.personaje_hp), especie: 'persona', dato: null,
      estadosTexto: c.personaje_estados, estadosMeta: c.personaje_estados_meta, enTurno: turnoDe(c), terreno: c.personaje_terreno || null,
    })
    // Su Pokémon invocado, si tiene uno fuera
    const inv = igual(c.id_personaje, personajeId) ? pokemonInvocado
      : k in invocados ? invocados[k] : pres?.pokemon_invocado
    const pk = inv != null ? (c.pokemons || []).find(x => igual(x.id_personaje_pokemon, inv)) : null
    if (pk) {
      sumar({
        tipo: 'pokemon', ref: pk.id_personaje_pokemon, dueno: c.id_personaje, duenoNombre: c.nombre_personaje || null, nombre: pk.pokemon_apodo || '?',
        imagen: (pk.pokemon_is_shiny && pk.pokemon_media_sprite_shiny) || pk.pokemon_media_sprite || pk.pokemon_media_main || null,
        forma: 'sprite', color, mia: isMaster || propio, oculta: false,
        vida: vidaDe(pk.pokemon_current_hp ?? pk.pokemon_hp, pk.pokemon_hp), especie: 'pokemon', dato: null,
        talla: pk.pokemon_size, estadosTexto: pk.personaje_pokemon_estados, estadosMeta: pk.personaje_pokemon_estados_meta, enTurno: turnoDe(c), terreno: pk.personaje_pokemon_terreno || null,
      })
    }
  }

  // Lo del DM. Oculto: los jugadores ven que hay algo, no qué es.
  for (const p of activePokemons) {
    if (p.inBall) continue
    const incognito = !!p.hidden && !isMaster
    sumar({
      tipo: 'campo', ref: Number(p.uid), nombre: incognito ? '???' : p.name,
      imagen: incognito ? siluetaDe(p.uid) : p.sprite || null, forma: incognito ? 'silueta' : 'sprite',
      color: COLOR_DM, mia: isMaster, oculta: !!p.hidden,
      vida: incognito ? null : vidaDe(p.hp_current, p.hp_max), especie: 'pokemon', dato: p,
      talla: p.talla, estadosTexto: incognito ? null : p.estados, enTurno: turnoDm,
    })
  }
  for (const n of activeNpcs) {
    const incognito = !!n.hidden && !isMaster
    sumar({
      tipo: 'campo', ref: Number(n.uid), nombre: incognito ? '???' : n.name,
      imagen: incognito ? SILUETA_NPC : n.avatar ? `/avatars/${n.avatar}` : null, forma: incognito ? 'silueta' : 'retrato',
      color: COLOR_DM, mia: isMaster, oculta: !!n.hidden,
      vida: incognito ? null : vidaDe(n.hp_current, n.hp_max), especie: 'persona', dato: n,
      estadosTexto: incognito ? null : n.estados, enTurno: turnoDm,
    })
  }
  return out
}

/**
 * Lo que ve un jugador con niebla: de lo del DM, solo lo que pisa alguna
 * casilla revelada. Los entrenadores y sus Pokémon se ven siempre (la party
 * sabe dónde está cada uno). `niebla` son los bits de lo revelado (null = todo tapado).
 */
export const sinLoTapado = (fichas, niebla, cols) => fichas.filter(f =>
  f.tipo !== 'campo' || !f.token || huellaEnCapa(niebla, cols, f.token.col, f.token.fila, f.lado, false))
