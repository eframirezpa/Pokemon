import i18next from 'i18next'
// De dónde sale cada número de un ataque, para el registro de la partida:
//   Ataque 19 (d20: 14 + 3 STR + 2 prof.)
//   Daño 16 (2d8: 11 + 3 STR + 2 STAB, ventaja por Sol intenso)
// Los datos viajan sueltos por el canal y cada pantalla arma su texto.

const t = (clave, v) => i18next.t(`reglas:desglose.${clave}`, v)
const num = (v) => Math.trunc(Number(v)) || 0

// " + 3 STR" / " − 1 DEX"
const termino = (valor, etiqueta = '') => ` ${num(valor) < 0 ? '−' : '+'} ${Math.abs(num(valor))}${etiqueta ? ` ${etiqueta}` : ''}`
// Los que valen 0 no se dicen, salvo el de la característica: así se ve que no suma
const siSuma = (valor, etiqueta) => (num(valor) ? termino(valor, etiqueta) : '')

// Los motivos traen a veces la regla detrás ("Sol intenso: daño de Fuego con ventaja")
const modo = ({ ventaja, desventaja }) => {
  const corto = (m) => (typeof m === 'string' ? m.split(':')[0].trim() : '')
  if (ventaja) return `, ${t('ventaja')}${corto(ventaja) ? ` ${t('por', { motivo: corto(ventaja) })}` : ''}`
  if (desventaja) return `, ${t('desventaja')}${corto(desventaja) ? ` ${t('por', { motivo: corto(desventaja) })}` : ''}`
  return ''
}

/** { d20, stat, mod, prof, bono, ventaja, desventaja } → " (d20: 14 + 3 STR + 2 prof.)"; '' sin datos */
export const desgloseAtaque = (d) => {
  if (!num(d?.d20)) return ''
  return ` (d20: ${num(d.d20)}${d.stat ? termino(d.mod, d.stat) : siSuma(d.mod)}${siSuma(d.prof, t('prof'))}${siSuma(d.bono, t('bono'))}${modo(d)})`
}

/**
 * { tiradas: [{ notacion, valor }], stat, mod, nivel, fijo, stab, ruta, adicional, ventaja, desventaja }
 * → " (2d8: 11 + 3 STR + 2 STAB)"; '' sin datos. Daño fijo: tirada sin notación.
 */
export const desgloseDano = (d) => {
  if (!d?.tiradas?.length) return ''
  const dados = d.tiradas.map(x => (x.notacion ? `${x.notacion}: ${num(x.valor)}` : `${num(x.valor)}`)).join(' + ')
  return ` (${dados}${d.stat ? termino(d.mod, d.stat) : siSuma(d.mod)}${siSuma(d.nivel, t('nivel'))}${siSuma(d.fijo)}`
    + `${siSuma(d.stab, 'STAB')}${siSuma(d.ruta, t('ruta'))}${siSuma(d.adicional, t('adicional'))}${modo(d)})`
}

/**
 * Lo que se añade a la línea del DM en los ataques de sus Pokémon y NPC. Solo
 * lo ve él: con los modificadores los jugadores sabrían sus características.
 * El daño es el de la tirada, antes de mitades y resistencias.
 */
export const detalleDm = ({ ataque = null, dano = null } = {}) => [
  ataque && desgloseAtaque(ataque.desglose) ? `${i18next.t('reglas:textoAtaque.ataque', { v: ataque.total })}${desgloseAtaque(ataque.desglose)}` : null,
  dano && desgloseDano(dano.desglose) ? `${t('tirada', { v: dano.total })}${desgloseDano(dano.desglose)}` : null,
].filter(Boolean).join(' · ')
