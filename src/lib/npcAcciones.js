// Acciones de una plantilla de NPC (npc_monster_action_1…): vienen como texto
// de bloque de estadísticas y de ahí se saca lo que la app puede tirar.
//
//   "Tactical Machete (Scimitar). Melee Attack Roll: +5, reach 5 ft., one
//    target. Hit: 1d6 + 3 Slashing damage plus 4d6 Poison damage."
//      → ataque: tirada contra la AC y daño (con su daño extra)
//
//   "Blinding Flash (Recharge 4–6). … makes a DC 14 Constitution saving throw.
//    On a failed save, the creature takes 3d6 + 3 Radiant damage … On a
//    successful save, the creature takes half as much damage."
//      → salvación del objetivo con daño (mitad si la supera)
//
// Lo demás (multiataque, disfraces, redes…) es informativo: se muestra y lo
// resuelve el DM. Nada de esto se guarda aparte: se lee siempre de la plantilla.

import { modDe } from './npcFicha.js'

const ATRIBUTOS = { strength: 'STR', dexterity: 'DEX', constitution: 'CON', intelligence: 'INT', wisdom: 'WIS', charisma: 'CHA' }
const ES_USO = /recharge|at will|\/\s*day|\/\s*rest|\d+\s*uses?/i

/** Los textos no vacíos de una lista de columnas de la plantilla (action, trait, gear…) */
export const listaDe = (monster, campo, hasta = 10) => {
  const out = []
  for (let i = 1; i <= hasta; i++) {
    const t = String(monster?.[`npc_monster_${campo}_${i}`] ?? '').trim()
    if (t) out.push(t)
  }
  return out
}

const grupo = (dados, caras, tipo) => ({ dados: Number(dados), caras: Number(caras), tipo: tipo || null })

/** "Nombre (algo). Resto…" → { nombre, entre, descripcion } */
const partir = (texto) => {
  const t = String(texto || '').trim()
  const r = /^(.+?)\.\s+(.*)$/s.exec(t)
  const cabeza = (r ? r[1] : t.replace(/\.$/, '')).trim()
  const p = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(cabeza)
  return { titulo: cabeza, nombre: (p ? p[1] : cabeza).trim(), entre: p ? p[2].trim() : null, descripcion: r ? r[2].trim() : '' }
}

/**
 * Una acción ya leída:
 *   { titulo, nombre, uso, arma, descripcion, texto,
 *     ataque:    { alcance: 'melee'|'ranged'|'ambos', bono, dano: { dados, caras, mod, tipo } | null, extra: [{ dados, caras, tipo }] } | null,
 *     salvacion: { dc, atributo: 'CON', dano: { dados, caras, mod, tipo } | null, mitad } | null,
 *     automatica }   ← la app la puede tirar (ataque, o salvación con daño)
 */
export function leerAccion(texto) {
  const { titulo, nombre, entre, descripcion } = partir(texto)
  const esUso = !!entre && ES_USO.test(entre)
  const accion = { titulo, nombre, uso: esUso ? entre : null, arma: entre && !esUso ? entre : null, descripcion, texto: String(texto || '').trim(), ataque: null, salvacion: null }

  const atk = /(Melee or Ranged|Melee|Ranged)\s+Attack(?:\s+Roll)?:\s*([+-]\s*\d+)/i.exec(descripcion)
  if (atk) {
    const cual = atk[1].toLowerCase()
    const hit = /Hit:\s*(.*?)(?:\.(?:\s|$)|$)/is.exec(descripcion)
    const frase = hit ? hit[1] : ''
    const base = /(\d+)\s*d\s*(\d+)(?:\s*([+-])\s*(\d+))?\s+([A-Za-z]+)\s+damage/i.exec(frase)
    const extra = []
    const resto = base ? frase.slice(base.index + base[0].length) : ''
    for (const m of resto.matchAll(/plus\s+(\d+)\s*d\s*(\d+)\s+([A-Za-z]+)\s+damage/gi)) extra.push(grupo(m[1], m[2], m[3]))
    accion.ataque = {
      alcance: cual === 'melee' ? 'melee' : cual === 'ranged' ? 'ranged' : 'ambos',
      bono: Number(atk[2].replace(/\s/g, '')),
      dano: base ? { ...grupo(base[1], base[2], base[5]), mod: base[3] ? (base[3] === '-' ? -1 : 1) * Number(base[4]) : 0 } : null,
      extra,
    }
  } else {
    const sv = /DC\s*(\d+)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving\s+throw/i.exec(descripcion)
    if (sv) {
      const d = /takes?\s+(\d+)\s*d\s*(\d+)(?:\s*([+-])\s*(\d+))?\s+([A-Za-z]+)\s+damage/i.exec(descripcion)
      accion.salvacion = {
        dc: Number(sv[1]), atributo: ATRIBUTOS[sv[2].toLowerCase()],
        dano: d ? { ...grupo(d[1], d[2], d[5]), mod: d[3] ? (d[3] === '-' ? -1 : 1) * Number(d[4]) : 0 } : null,
        mitad: /half as much damage/i.test(descripcion),
      }
    }
  }
  accion.automatica = !!accion.ataque || !!accion.salvacion?.dano
  return accion
}

/** Todas las acciones de la plantilla, ya leídas */
export const accionesDe = (monster) => listaDe(monster, 'action', 10).map(leerAccion)

/**
 * El ataque con los números de ESTE NPC, calculado como el de un entrenador:
 * tirada = modificador del stat + proficiencia; daño = dados + modificador.
 *
 * El texto de la plantilla dice con qué bono ataca ("+5"); de ahí se deduce el
 * stat (a distancia DEX; cuerpo a cuerpo el de STR o DEX que cuadre con ese
 * bono, como un arma sutil). Si el texto trae algo más que stat + proficiencia
 * (un arma +1, por ejemplo), esa diferencia se conserva. Así, si el DM le sube
 * la DEX o la proficiencia al NPC, sus ataques suben con ella.
 *
 *   monster:  la plantilla (sus stats y proficiencia de base)
 *   efectiva: fichaEfectiva() del NPC
 *   → { stat: 'dex', mod, prof, bono, modDano }
 */
export function calcularAtaque(accion, monster, efectiva) {
  const a = accion?.ataque
  if (!a) return null
  const profBase = Number(monster?.npc_monster_proficiency_bonus) || 0
  const modBase = (k) => modDe(monster?.[`npc_monster_${k}`])
  const cuadra = (k) => modBase(k) + profBase === a.bono
  const mayor = (x, y) => ((efectiva?.stats?.[y]?.mod ?? modBase(y)) > (efectiva?.stats?.[x]?.mod ?? modBase(x)) ? y : x)

  let stat
  if (a.alcance === 'ranged') stat = cuadra('dex') || !cuadra('str') ? 'dex' : 'str'
  else if (cuadra('str') && cuadra('dex')) stat = mayor('str', 'dex')
  else if (cuadra('str')) stat = 'str'
  else if (cuadra('dex')) stat = 'dex'
  else stat = modBase('dex') > modBase('str') ? 'dex' : 'str'

  const mod = efectiva?.stats?.[stat]?.mod ?? modBase(stat)
  const prof = efectiva?.prof ?? profBase
  const sobraAtaque = a.bono - (modBase(stat) + profBase)
  const sobraDano = a.dano ? a.dano.mod - modBase(stat) : 0
  return { stat, mod, prof, bono: mod + prof + sobraAtaque, modDano: a.dano ? mod + sobraDano : 0 }
}

/**
 * Los dados que se tiran para el daño. Con crítico se dobla el número de dados
 * (todos, también los del daño extra); el modificador no.
 *   → [{ clave, notacion, min, max, tipo }]
 */
export function gruposDeDano({ dano, extra = [] } = {}, critico = false) {
  const f = critico ? 2 : 1
  return [dano, ...extra].filter(Boolean).map((g, i) => {
    const n = g.dados * f
    return { clave: `g${i}`, notacion: `${n}d${g.caras}`, min: n, max: n * g.caras, tipo: g.tipo }
  })
}

/**
 * Daño final. valores: { g0: '7', g1: '12' } lo que salió en cada grupo.
 * → null si falta o sobra algo; si no { total, dados, mod }
 */
export function totalDeDano(grupos, valores, mod = 0, adicional = 0) {
  let dados = 0
  for (const g of grupos) {
    const txt = valores?.[g.clave]
    if (txt === '' || txt == null) return null
    const v = Math.trunc(Number(txt))
    if (!Number.isFinite(v) || v < g.min || v > g.max) return null
    dados += v
  }
  const extra = Math.max(0, Math.trunc(Number(adicional)) || 0)
  return { total: Math.max(0, dados + mod + extra), dados, mod, adicional: extra }
}

/** weapon_type_name_id del arma entre paréntesis: "Pistol, Automatic" → "pistol-automatic" */
export const idDeArma = (accion) => {
  const a = String(accion?.arma || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return a || null
}

/** "1d6 + 3 Slashing + 4d6 Poison" para mostrar en listas y fichas */
export function textoDeDano({ dano, extra = [] } = {}, mod = null) {
  if (!dano) return ''
  const m = mod ?? dano.mod
  const base = `${dano.dados}d${dano.caras}${m ? ` ${m > 0 ? '+' : '−'} ${Math.abs(m)}` : ''}${dano.tipo ? ` ${dano.tipo}` : ''}`
  return [base, ...extra.map(e => `${e.dados}d${e.caras}${e.tipo ? ` ${e.tipo}` : ''}`)].join(' + ')
}
