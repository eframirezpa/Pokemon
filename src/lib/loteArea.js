// Salvación en lote: un movimiento de área del DM que solo pide salvación se resuelve
// de una vez para todos los que cubre. Aquí va lo que no depende de la pantalla.
import { tieneDano, esCuracion, dadosPorNivel, parseDados, modificadorDano, usaPower } from './danoMove.js'

const CARACTERISTICAS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']

/**
 * ¿Se puede resolver en lote? Solo salvación (sin tirada de ataque), y con un daño que la app sabe tirar
 * sola («2d8», «16») o sin daño. Lo raro (por ronda, Magnitude, a mano, curaciones) sigue uno por uno.
 *   → { dano: false } | { dano: true, dados } | null
 */
export function loteDe(move, nivel) {
  if (String(move?.move_attack_scope || '').trim() || !String(move?.move_save_attribute || '').trim()) return null
  if (esCuracion(move)) return null
  if (!tieneDano(move)) return { dano: false }
  const dados = parseDados(dadosPorNivel(move, nivel))
  return dados.tipo === 'dados' || dados.tipo === 'fijo' ? { dano: true, dados } : null
}

/** El «Move» que suma el daño: el power que eligió la fórmula o, si no eligió, el mejor de los del movimiento */
export function modDelPower(move, stats = [], power = null) {
  if (!usaPower(move)) return 0
  if (power) return Number(power.mod) || 0
  const de = (k) => Number(stats.find(s => String(s.key || '').toUpperCase() === k)?.mod) || 0
  const powers = [move.move_power_1, move.move_power_2, move.move_power_3]
    .map(p => String(p || '').trim().toUpperCase())
    .flatMap(p => (p === 'ANY' ? CARACTERISTICAS : CARACTERISTICAS.includes(p) ? [p] : []))
  return powers.length ? Math.max(...powers.map(de)) : 0
}

const dado = (caras, azar) => 1 + Math.floor(azar() * caras)

/**
 * El daño de un objetivo (cada uno tira el suyo). `dosVeces`: 'menor' (Quemado, clima en contra) o 'mayor'
 * (clima a favor): se tiran los dados dos veces y vale esa.
 *   → { total, dados, otra } (`otra`: la tirada descartada, o null)
 */
export function tirarDanoLote(move, nivel, dados, { modMove = 0, stab = 0, dosVeces = null, azar = Math.random } = {}) {
  const una = () => (dados.tipo === 'fijo' ? dados.valor : Array.from({ length: dados.n }, () => dado(dados.caras, azar)).reduce((a, b) => a + b, 0))
  const a = una()
  const b = dosVeces && dados.tipo !== 'fijo' ? una() : null
  const vale = b == null ? a : dosVeces === 'menor' ? Math.min(a, b) : Math.max(a, b)
  const mod = modificadorDano(move, { modMove, nivel }).valor
  return { total: Math.max(0, vale + mod + (Number(stab) || 0)), dados: vale, otra: b == null ? null : (vale === a ? b : a) }
}

/** La salvación de una criatura del DM: d20 + bono (con desventaja, el menor de dos) → { d20, bono, total } */
export function tirarSalvacionLote(bono = 0, { desventaja = false, azar = Math.random } = {}) {
  const a = dado(20, azar)
  const d20 = desventaja ? Math.min(a, dado(20, azar)) : a
  return { d20, bono: Number(bono) || 0, total: d20 + (Number(bono) || 0) }
}

/** Qué le pasa a quien supera la salvación, según el texto del movimiento: la mitad si lo dice, si no nada */
export const alSuperar = (move) => (/\bhalf\b/i.test(String(move?.move_description || '')) ? 'mitad' : 'nada')

/** El daño según el resultado: 'fallo' | 'completo' → todo, 'mitad', 'nada' */
export const danoSegun = (total, resultado) => {
  const t = Math.max(0, Math.floor(Number(total) || 0))
  return resultado === 'mitad' ? Math.floor(t / 2) : resultado === 'nada' ? 0 : t
}
