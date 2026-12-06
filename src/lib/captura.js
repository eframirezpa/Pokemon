import i18next from 'i18next'
// Pokébolas en la ventana de captura automática: qué tiene que marcar o
// aportar el jugador para cada una. La DC la calcula el servidor
// (back/src/lib/captura.js); esta lista es su espejo en la interfaz, así que si
// se agrega una pokébola con condición hay que tocar los dos sitios.

/** 'Poké Ball' → 'poke', 'Great Ball' → 'great'. Igual que en el servidor. */
export const claveBola = (nombre) => String(nombre ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .trim().toLowerCase().split(/\s+/)[0] || ''

// Las que dependen de algo que la app no sabe: las marca el jugador
export const CONDICION_BOLA = {
  lure:  { get texto() { return i18next.t('reglas:captura.estasPescando') }, descuento: 10 },
  dive:  { get texto() { return i18next.t('reglas:captura.estasBajoElAgua') }, descuento: 10 },
  dusk:  { get texto() { return i18next.t('reglas:captura.esDeNocheO') }, descuento: 10 },
  moon:  { get texto() { return i18next.t('reglas:captura.evolucionaConUnaMoon') }, descuento: 10 },
  dream: { get texto() { return i18next.t('reglas:captura.elPokemonEstaDormido') }, descuento: 5 },
}

// Las que descuentan una habilidad del entrenador (se lee de su ficha)
export const SKILL_BOLA = { safari: 'Nature', friend: 'Persuasion', sport: 'Athletics' }

// Lo que la app sí calcula sola, para contárselo al jugador antes de lanzar
export const NOTA_BOLA = {
  get great() { return i18next.t('reglas:captura.reduceLaDcEn') },
  get ultra() { return i18next.t('reglas:captura.reduceLaDcEn2') },
  get master() { return i18next.t('reglas:captura.atrapaSinTirada') },
  get quick() { return i18next.t('reglas:captura.reduceLaDcEn3') },
  get net() { return i18next.t('reglas:captura.reduceLaDcEn4') },
  get nest() { return i18next.t('reglas:captura.reduceLaDcEn5') },
  get level() { return i18next.t('reglas:captura.reduceLaDcEn6') },
  get heavy() { return i18next.t('reglas:captura.reduceLaDcEn7') },
  get repeat() { return i18next.t('reglas:captura.reduceLaDcEn8') },
  get timer() { return i18next.t('reglas:captura.reduceLaDcEn9') },
  get love() { return i18next.t('reglas:captura.reduceLaDcEn10') },
}
