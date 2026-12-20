import i18next from 'i18next'
import { desgloseAtaque, desgloseDano } from './desglose.js'
// Texto del registro para un ataque difundido por el canal.
// Salió de usePartidaPresence.js (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Texto de un ataque para el registro. Aparte de applyAttack (que lo pinta en
// vivo) porque persistir necesita las DOS versiones -pública y real- a la vez,
// no la que le tocó ver a quien lo originó.
export const formatAttackText = (payload, displayName) => {
  const detalle = []
  if (payload.ataque != null) detalle.push(`${i18next.t('reglas:textoAtaque.ataque', { v: payload.ataque })}${desgloseAtaque(payload.ataqueDesglose)}${payload.critico ? i18next.t('reglas:textoAtaque.critico') : ''}${payload.pifia ? i18next.t('reglas:textoAtaque.pifia') : ''}`)
  if (payload.dificultad != null) detalle.push(i18next.t('reglas:textoAtaque.dificultad', { v: payload.dificultad }))
  if (payload.dano != null) {
    // El STAB ya va sumado en el daño: sale en el desglose, o suelto si no lo hay
    const desglose = desgloseDano(payload.danoDesglose)
    const detalleDano = desglose || (Number(payload.stab) > 0 ? i18next.t('reglas:textoAtaque.yaIncluyeStab', { stab: payload.stab }) : '')
    detalle.push(`${i18next.t(payload.curacion ? 'reglas:textoAtaque.curacion' : 'reglas:textoAtaque.dano', { v: payload.dano })}${detalleDano}`)
  }
  if (Number(payload.pp) > 0) detalle.push(`${payload.pp} PP`)
  const contra = payload.objetivo ? i18next.t('reglas:textoAtaque.contra', { objetivo: payload.objetivo }) : ''
  return `${i18next.t('reglas:textoAtaque.uso', { quien: displayName, move: payload.moveName })}${contra}${detalle.length ? ` · ${detalle.join(' · ')}` : ''}`
}
