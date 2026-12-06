import i18next from 'i18next'
// Interpretación de los bonos de ruta (path_bonus), compartida por las tres
// vistas que los muestran: el catálogo del home, la ventana de subida de nivel
// y el detalle de la ruta en la ficha.
//
// Sin esto cada una renderizaba la fila en crudo y se leía como
// "Proficiencia · chosen skill 2", que no dice nada. Y tres copias de la misma
// lógica es justo lo que se desincroniza cuando cambian las reglas.
//
// Espejo de clasificarBono() en back/src/services/personaje_improvement.service.js.

const norm = s => (s ?? '').toLowerCase().trim()
export const legible = s => (s ?? '').replace(/_/g, ' ')

export const TIPO_BONO = {
  get resource() { return i18next.t('reglas:pathBonus.tipo.resource') }, get resource_die() { return i18next.t('reglas:pathBonus.dadoDeRecurso') }, get feature_uses() { return i18next.t('reglas:pathBonus.tipo.feature_uses') },
  get ability_score_increase() { return i18next.t('reglas:pathBonus.aumentoDeAtributo') }, get skill_proficiency() { return i18next.t('reglas:pathBonus.tipo.skill_proficiency') },
  get skill_expertise() { return i18next.t('reglas:pathBonus.tipo.skill_expertise') }, get stab_bonus() { return i18next.t('reglas:pathBonus.tipo.stab_bonus') }, get saving_throw() { return i18next.t('reglas:pathBonus.tiradaDeSalvacion') },
  get attack_bonus() { return i18next.t('reglas:pathBonus.bonoDeAtaque') }, get damage_bonus() { return i18next.t('reglas:pathBonus.bonoDeDano') },
}
export const TARGET_BONO = {
  get trainer() { return i18next.t('reglas:pathBonus.target.trainer') }, get all_pokemon() { return i18next.t('reglas:pathBonus.todosLosPokemon') }, get pokemon() { return i18next.t('reglas:pathBonus.target.pokemon') },
  get specialized_type_pokemon() { return i18next.t('reglas:pathBonus.pokemonDeTusTipos') },
}

/* 'animal_handling' → 'Animal Handling' */
export const skillLegible = s => legible(s)
  .split(' ').filter(Boolean)
  .map(w => w.charAt(0).toUpperCase() + w.slice(1))
  .join(' ')

/* Acepta una fila del catálogo (path_bonus_*) o la forma anidada de /paths */
const campos = (b) => ({
  tipo:   b.path_bonus_type   ?? b.type,
  llave:  b.path_bonus_key    ?? b.key,
  valor:  b.path_bonus_value  ?? b.value,
  target: b.path_bonus_target ?? b.target,
  die:    b.path_bonus_resource_die ?? b.resource_die,
  notas:  b.path_bonus_notes  ?? b.notes,
  recurso: b.path_bonus_resource_name ?? b.resource_name,
  usesFormula: b.path_bonus_uses_formula ?? b.uses_formula,
  usesValue: b.path_bonus_uses_value ?? b.uses_value,
  recovery: b.path_bonus_uses_recovery ?? b.uses_recovery,
})

/**
 * Qué hay que hacer con el bono:
 *   { modo:'stat_choice', valor, target }      el jugador escoge una característica
 *   { modo:'dice_resource', dado, nombre, target } recurso de dados, se otorga solo
 *   { modo:'elegir', valor, cuantas, target }  el jugador escoge N habilidades
 *   { modo:'fija',   valor, llave, target }    la habilidad viene dada
 *   null                                       narrativa: se muestra, no se aplica
 */
export function clasificarPathBonus(bonus) {
  const c = campos(bonus)
  const t = norm(c.tipo), k = norm(c.llave), tg = norm(c.target)

  // Especialización extra: la identifica la LLAVE
  if (k === 'specialization') {
    return { modo: 'spec_extra', cuantas: Math.max(1, Math.floor(Number(c.valor) || 1)), target: tg }
  }
  // Característica a elegir para todos los Pokémon (Ace Trainer, nivel 9).
  // Solo con los targets que la aplicación sabe resolver: la ruta Pokémon
  // Breeder tiene el mismo bono para 'hatched_pokemon', que no llevamos.
  if (t === 'ability_score_increase' && k === 'chosen_ability_score'
      && (tg === 'trainer' || tg === 'all_pokemon')) {
    return { modo: 'stat_choice', valor: Math.abs(parseInt(c.valor, 10) || 1), target: tg }
  }

  // Recurso de dados (Battle Dice, Skill Dice...): va antes que el recurso
  // normal porque su fórmula vive en resource_formula y en prosa, no en
  // uses_formula, así que la rama de abajo lo descartaría. Se reconoce por
  // traer dado y nombre propios, no por su llave: mismo criterio que el
  // backend, que es quien lo persiste.
  if (t === 'resource' && /^d\d+$/i.test(String(c.valor || '').trim()) && (c.recurso || '').trim()) {
    return {
      modo: 'dice_resource',
      dado: String(c.valor || '').trim(),
      nombre: String(c.recurso).trim(),
      target: tg,
    }
  }
  // Recurso del entrenador: uses_formula nombra la columna del máximo. Sin ella
  // la fórmula está en prosa y queda fuera, igual que en el backend.
  if (t === 'resource' && tg === 'trainer') {
    const col = (c.usesFormula || '').trim()
    if (!col) return null
    return { modo: 'resource', nombre: (c.recurso || '').trim() || k, columna: col, target: tg }
  }
  // Vínculo: por TARGET, porque en el catálogo su tipo es 'resource'
  if (tg === 'positive_bond_pokemon') return { modo: 'bond', valor: '1', target: 'all_pokemon' }
  if (t === 'max_sr_bonus' && tg === 'trainer') {
    return { modo: 'max_sr', valor: String(Math.max(1, Math.abs(parseInt(c.valor, 10) || 1))), target: tg }
  }
  if (t === 'stab_bonus') return { modo: 'stab', valor: '1', target: 'all_pokemon' }
  // Attack +N / Damage +N: los aplica lib/path_attack.js en el back, el
  // primero en la fórmula del ataque y el segundo en la ventana de daño.
  // Usos por descanso: los cuenta lib/path_usos.js en el back y salen en el
  // panel de recursos. Expert Tracker (llave pokemon_tracker) sube el tope del
  // Pokemon Tracker en vez de dar un contador propio.
  // Nurse: curación y estados (lib/curacion_ruta.js en el back)
  if (['healing_bonus', 'healing_dice', 'status_cure_check', 'status_save_advantage'].includes(t)) {
    return { modo: t, valor: c.valor, target: tg }
  }
  if (t === 'feat_cost') return { modo: 'feat_cost', llave: k, valor: c.valor, target: tg }
  if (t === 'confusion_roll') return { modo: 'confusion_roll', target: tg }
  // Hobbyist nv 9 (media proficiencia) y Guru nv 9 (segunda pasiva)
  if (t === 'half_proficiency') return { modo: 'half_proficiency', target: tg }
  if (t === 'second_ability') return { modo: 'second_ability', target: tg }
  if (t === 'evolution_feat') return { modo: 'evolution_feat', valor: c.valor, target: tg }
  // Ranger: velocidades (nv 2) y Capture Styler (nv 5)
  if (['speed_bonus', 'speed_derived', 'capture_bonus'].includes(t)) return { modo: t, valor: c.valor, target: tg }
  if (t === 'partner') return { modo: 'partner', target: tg }
  if (t === 'tm_double_use') return { modo: 'tm_double_use', target: tg }
  if (t === 'bond_on_capture') return { modo: 'bond_on_capture', valor: c.valor, target: tg }
  if (t === 'nonlethal_option') return { modo: 'nonlethal_option', target: tg }
  // Salvación para todos los Pokémon (Guru nv 5): la marca el back al leerlos
  if (t === 'saving_throw' && tg === 'all_pokemon') return { modo: 'saving_throw', llave: k, target: tg }
  // Type Master: resistencia elegida (nv 9) y STAB en cualquier movimiento (nv 15)
  if (t === 'type_resistance') return { modo: 'type_resistance', target: tg }
  if (t === 'stab_any_move') return { modo: 'stab_any_move', target: tg }
  if (t === 'feature_uses') {
    return {
      modo: k === 'pokemon_tracker' ? 'tracker' : 'feature_uses',
      usos: c.usesValue || c.usesFormula || '1',
      recuperacion: /short/i.test(c.recovery || '') ? 'corto' : 'largo',
      porPokemon: tg === 'pokemon' || tg === 'all_pokemon',
      target: tg,
    }
  }
  if (t === 'attack_bonus' || t === 'damage_bonus') {
    return { modo: t, valor: parseInt(c.valor, 10) || 0, target: tg }
  }

  if (t !== 'skill_proficiency' && t !== 'skill_expertise') return null
  const v = t === 'skill_expertise' ? 'expert' : 'prof'
  if (k === 'chosen_skill') {
    return { modo: 'elegir', valor: v, cuantas: Math.max(1, Math.floor(Number(c.valor) || 1)), target: tg }
  }
  if (!k) return null
  return { modo: 'fija', valor: v, llave: k, target: tg }
}


/**
 * Texto legible del bono, más metadatos para pintarlo.
 * { texto, detalle, target, aplica }  — aplica=false ⇒ narrativa, lo lleva el DM.
 */
export function describirPathBonus(bonus) {
  const c = campos(bonus)
  const r = clasificarPathBonus(bonus)
  const tg = norm(c.target)
  const quien = tg && tg !== 'trainer' ? (TARGET_BONO[tg] || legible(tg)) : null

  if (r?.modo === 'elegir') {
    const q = r.valor === 'expert' ? 'experiencia' : 'proficiencia'
    return {
      texto: `Elige ${r.cuantas} habilidad${r.cuantas > 1 ? 'es' : ''}`,
      detalle: `Gana ${q}${quien ? ` para ${quien.toLowerCase()}` : ''}`,
      target: tg, aplica: true,
    }
  }
  if (r?.modo === 'spec_extra') {
    return { texto: i18next.t('reglas:pathBonus.ganasEspecializaciones', { count: r.cuantas }), detalle: null, target: tg, aplica: true }
  }
  if (r?.modo === 'resource') {
    return { texto: i18next.t('reglas:pathBonus.puntosGastables', { nombre: r.nombre }), detalle: i18next.t('reglas:pathBonus.elMaximoSaleDe', { v: legible(r.columna) }), target: tg, aplica: true }
  }
  if (r?.modo === 'bond') {
    return { texto: i18next.t('reglas:pathBonus.subeElVinculoDe'), detalle: i18next.t('reglas:pathBonus.soloLosQueYa'), target: tg, aplica: true }
  }
  if (r?.modo === 'max_sr') {
    return { texto: i18next.t('reglas:pathBonus.alMaximoDeSr', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.permanenteSeSumaAl'), target: tg, aplica: true }
  }
  if (r?.modo === 'stab') {
    return { texto: i18next.t('reglas:pathBonus.stabPorTusEspecializaciones'), detalle: i18next.t('reglas:pathBonus.t1PorCadaEspecializacion'), target: tg, aplica: true }
  }
  if (r?.modo === 'attack_bonus' || r?.modo === 'damage_bonus') {
    const signo = r.valor >= 0 ? '+' : ''
    return {
      texto: `${r.modo === 'attack_bonus' ? 'Attack' : 'Damage'} ${signo}${r.valor}`,
      detalle: `${quien ? i18next.t('reglas:pathBonus.para', { v: quien.toLowerCase() }) : ''}${r.modo === 'attack_bonus' ? i18next.t('reglas:pathBonus.soloAtaque') : i18next.t('reglas:pathBonus.soloDano')}`,
      target: tg, aplica: true,
    }
  }
  if (r?.modo === 'healing_bonus') {
    return { texto: i18next.t('reglas:pathBonus.wisAlCurarA'), detalle: i18next.t('reglas:pathBonus.conItemsORasgos'), target: tg, aplica: true }
  }
  if (r?.modo === 'healing_dice') {
    return { texto: i18next.t('reglas:pathBonus.golosinaDelPokechefCura', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.seUsaDesdeLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'status_cure_check') {
    return { texto: i18next.t('reglas:pathBonus.fieldMedicMedicineDc', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.seUsaDesdeLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'status_save_advantage') {
    return { texto: i18next.t('reglas:pathBonus.ventajaEnSalvacionesContra'), detalle: i18next.t('reglas:pathBonus.seAplicaCuandoEl'), target: tg, aplica: true }
  }
  if (r?.modo === 'feat_cost') {
    const feat = skillLegible(String(r.llave || '').replace(/_p$/, '').replace(/-/g, ' '))
    return { texto: i18next.t('reglas:pathBonus.cuestaPuntosAsi', { feat, count: Number(r.valor) || 0, valor: r.valor }), detalle: i18next.t('reglas:pathBonus.paraTusPokemonAl'), target: tg, aplica: true }
  }
  if (r?.modo === 'half_proficiency') {
    return { texto: i18next.t('reglas:pathBonus.mediaProficienciaEnSkills'), detalle: tg === 'trainer' ? i18next.t('reglas:pathBonus.paraElEntrenador') : i18next.t('reglas:pathBonus.paraTodosTusPokemon'), target: tg, aplica: true }
  }
  if (r?.modo === 'nonlethal_option') {
    return { texto: i18next.t('reglas:pathBonus.puedeDejarEn1'), detalle: i18next.t('reglas:pathBonus.seMarcaEnLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'bond_on_capture') {
    return { texto: i18next.t('reglas:pathBonus.alVinculoDeLo', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.seAplicaAlAtrapar'), target: tg, aplica: true }
  }
  if (r?.modo === 'tm_double_use') {
    return { texto: i18next.t('reglas:pathBonus.cadaTmSeUsa'), detalle: i18next.t('reglas:pathBonus.seDescuentaAlSegundo'), target: tg, aplica: true }
  }
  if (r?.modo === 'partner') {
    return { texto: i18next.t('reglas:pathBonus.companeroDelDiaWis'), detalle: i18next.t('reglas:pathBonus.seEligeEnEl'), target: tg, aplica: true }
  }
  if (r?.modo === 'speed_bonus') {
    return { texto: i18next.t('reglas:pathBonus.ftALaVelocidad', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.yaSumadoEnLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'speed_derived') {
    return { texto: i18next.t('reglas:pathBonus.trepaYNadaA'), detalle: i18next.t('reglas:pathBonus.yaSaleEnLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'capture_bonus') {
    return { texto: i18next.t('reglas:pathBonus.aLaCapturaSi', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.seMarcaEnLa2'), target: tg, aplica: true }
  }
  if (r?.modo === 'evolution_feat') {
    return { texto: i18next.t('reglas:pathBonus.alEvolucionarPuntosPueden', { valor: r.valor }), detalle: i18next.t('reglas:pathBonus.seMarcaEnLa3'), target: tg, aplica: true }
  }
  if (r?.modo === 'second_ability') {
    return { texto: i18next.t('reglas:pathBonus.segundaPasivaParaTus'), detalle: i18next.t('reglas:pathBonus.seEligeEnEl2'), target: tg, aplica: true }
  }
  if (r?.modo === 'confusion_roll') {
    return { texto: i18next.t('reglas:pathBonus.tablaDeConfusoDos'), detalle: i18next.t('reglas:pathBonus.seAplicaEnLa'), target: tg, aplica: true }
  }
  if (r?.modo === 'saving_throw') {
    const STAT = { wisdom: 'WIS', strength: 'STR', dexterity: 'DEX', constitution: 'CON', intelligence: 'INT', charisma: 'CHA' }
    return { texto: i18next.t('reglas:pathBonus.proficienciaEnLaSalvacion', { v: STAT[r.llave] || legible(r.llave).toUpperCase() }), detalle: i18next.t('reglas:pathBonus.paraTodosTusPokemon2'), target: tg, aplica: true }
  }
  if (r?.modo === 'type_resistance') {
    return { texto: i18next.t('reglas:pathBonus.resistenciaAUnoDe'), detalle: i18next.t('reglas:pathBonus.seEligeUnaVez'), target: tg, aplica: true }
  }
  if (r?.modo === 'stab_any_move') {
    return { texto: i18next.t('reglas:pathBonus.stabEnCualquierMovimiento'), detalle: i18next.t('reglas:pathBonus.aunqueNoSeaDe'), target: tg, aplica: true }
  }
  if (r?.modo === 'feature_uses') {
    const usos = /^\d+$/.test(String(r.usos).trim()) ? String(r.usos).trim() : legible(r.usos)
    return {
      texto: `${i18next.t(r.recuperacion === 'corto' ? 'reglas:pathBonus.usosDescansoCorto' : 'reglas:pathBonus.usosDescansoLargo', { count: /^\d+$/.test(usos) ? Number(usos) : 2, usos })}${r.porPokemon ? i18next.t('reglas:pathBonus.porPokemon') : ''}`,
      detalle: i18next.t('reglas:pathBonus.seCuentaEnEl'),
      target: tg, aplica: true,
    }
  }
  if (r?.modo === 'tracker') {
    return { texto: i18next.t('reglas:pathBonus.pokemonTrackerUsosPor', { usos: r.usos }), detalle: null, target: tg, aplica: true }
  }
  if (r?.modo === 'fija') {
    return {
      texto: `${r.valor === 'expert' ? 'Experiencia' : 'Proficiencia'} en ${skillLegible(r.llave)}`,
      detalle: quien ? `Para ${quien.toLowerCase()}` : null,
      target: tg, aplica: true,
    }
  }
  // Narrativa: se describe lo que dice el catálogo, sin prometer que se aplique
  const partes = [TIPO_BONO[norm(c.tipo)] || legible(c.tipo)]
  if (c.llave) partes.push(legible(c.llave))
  if (c.valor) partes.push(String(c.valor))
  if (c.die)   partes.push(c.die)
  return {
    texto: partes.join(' · '),
    detalle: c.notas || null,
    target: tg, aplica: false,
  }
}
