import i18next from 'i18next'
// Siglas y términos que aparecen en la sala, con su nombre completo y qué
// significan. Una sola lista: la usan <Sigla> (al tocar una sigla) y la
// ayuda de la sala.
export const GLOSARIO = {
  HP:   { get nombre() { return i18next.t('reglas:glosario.puntosDeVida') }, get texto() { return i18next.t('reglas:glosario.cuantoAguantaAlLlegar') } },
  AC:   { get nombre() { return i18next.t('reglas:glosario.claseDeArmadura') }, get texto() { return i18next.t('reglas:glosario.elNumeroQueTiene') } },
  PROF: { get nombre() { return i18next.t('reglas:glosario.bonoDeProficiencia') }, get texto() { return i18next.t('reglas:glosario.seSumaALo') } },
  SR:   { get nombre() { return i18next.t('reglas:glosario.rangoDeLaEspecie') }, get texto() { return i18next.t('reglas:glosario.queTanFuerteEs') } },
  STAB: { get nombre() { return i18next.t('reglas:glosario.bonoPorMismoTipo') }, get texto() { return i18next.t('reglas:glosario.danoExtraCuandoEl') } },
  INIT: { get nombre() { return i18next.t('reglas:glosario.iniciativa') }, get texto() { return i18next.t('reglas:glosario.loQueSeSuma') } },
  EXH:  { get nombre() { return i18next.t('reglas:glosario.agotamiento') }, get texto() { return i18next.t('reglas:glosario.nivelesDeCansancioCada') } },
  DSTS: { get nombre() { return i18next.t('reglas:glosario.salvacionesDeMuerteSuperadas') }, get texto() { return i18next.t('reglas:glosario.con0DeVida') } },
  DSTF: { get nombre() { return i18next.t('reglas:glosario.salvacionesDeMuerteFalladas') }, get texto() { return i18next.t('reglas:glosario.conTresFalladasMuere') } },
  PP:   { get nombre() { return i18next.t('reglas:glosario.puntosDePoder') }, get texto() { return i18next.t('reglas:glosario.lasVecesQueSe') } },
  DC:   { get nombre() { return i18next.t('reglas:glosario.dificultad') }, get texto() { return i18next.t('reglas:glosario.elNumeroQueHay') } },
  XP:   { get nombre() { return i18next.t('reglas:glosario.experiencia') }, get texto() { return i18next.t('reglas:glosario.loQueHaceSubir') } },
  LV:   { get nombre() { return i18next.t('reglas:glosario.nivel') }, get texto() { return i18next.t('reglas:glosario.elNivelDelPokemon') } },
  'HIT DICE': { get nombre() { return i18next.t('reglas:glosario.dadosDeGolpe') }, get texto() { return i18next.t('reglas:glosario.dadosQueSeGastan') } },
  'POKE LVS': { get nombre() { return i18next.t('reglas:glosario.nivelesDePokemon') }, get texto() { return i18next.t('reglas:glosario.laSumaDeNiveles') } },
  STR:  { get nombre() { return i18next.t('reglas:glosario.fuerza') }, get texto() { return i18next.t('reglas:glosario.caracteristicaFuerzaFisica') } },
  DEX:  { get nombre() { return i18next.t('reglas:glosario.destreza') }, get texto() { return i18next.t('reglas:glosario.caracteristicaAgilidadYReflejos') } },
  CON:  { get nombre() { return i18next.t('reglas:glosario.constitucion') }, get texto() { return i18next.t('reglas:glosario.caracteristicaAguante') } },
  INT:  { get nombre() { return i18next.t('reglas:glosario.inteligencia') }, get texto() { return i18next.t('reglas:glosario.caracteristicaRazonamientoYMemoria') } },
  WIS:  { get nombre() { return i18next.t('reglas:glosario.sabiduria') }, get texto() { return i18next.t('reglas:glosario.caracteristicaPercepcionEIntuicion') } },
  CHA:  { get nombre() { return i18next.t('reglas:glosario.carisma') }, get texto() { return i18next.t('reglas:glosario.caracteristicaPresenciaYTrato') } },
}

const limpiar = (s) => String(s || '').trim().toUpperCase().replace(/\.$/, '')

/** La entrada de una sigla ("EXH", "Hit Dice", "poke lvs"), o null. */
export const terminoDe = (sigla) => GLOSARIO[limpiar(sigla)] || null

/** Texto para un tooltip: "Agotamiento: niveles de cansancio…" */
export const tituloDe = (sigla) => {
  const t = terminoDe(sigla)
  return t ? `${t.nombre}: ${t.texto}` : undefined
}

/** El glosario como lista ordenada para la ayuda. */
export const listaGlosario = () => Object.entries(GLOSARIO).map(([sigla, t]) => ({ sigla, ...t }))
