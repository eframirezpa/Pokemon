// Texto del registro para un ataque difundido por el canal.
// Salió de usePartidaPresence.js (2026-11-29) para que ningún archivo pase de ~500 líneas.


// Texto de un ataque para el registro. Aparte de applyAttack (que lo pinta en
// vivo) porque persistir necesita las DOS versiones -pública y real- a la vez,
// no la que le tocó ver a quien lo originó.
export const formatAttackText = (payload, displayName) => {
  const detalle = []
  if (payload.ataque != null) detalle.push(`Ataque ${payload.ataque}${payload.critico ? ' ¡crítico!' : ''}${payload.pifia ? ' ¡pifia!' : ''}`)
  if (payload.dificultad != null) detalle.push(`Dificultad ${payload.dificultad}`)
  if (payload.dano != null) {
    // El STAB ya va sumado en el daño: se dice después del total
    const stab = Number(payload.stab) > 0 ? ` (ya incluye STAB +${payload.stab})` : ''
    detalle.push(`${payload.curacion ? 'Curación' : 'Daño'} ${payload.dano}${stab}`)
  }
  if (Number(payload.pp) > 0) detalle.push(`${payload.pp} PP`)
  const contra = payload.objetivo ? ` contra ${payload.objetivo}` : ''
  return `${displayName} usó ${payload.moveName}${contra}${detalle.length ? ` · ${detalle.join(' · ')}` : ''}`
}
