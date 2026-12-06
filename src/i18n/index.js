// Idiomas de la interfaz (plan de idiomas, etapa 1).
//
// Un archivo JSON por idioma y por área en ./locales/<idioma>/<área>.json; cada
// área es un namespace de i18next ('comun', 'cuenta'…). Español es el idioma
// por defecto y el de respaldo: una clave que falte en inglés se ve en español.
//
// Lo que NO se traduce (decisión del 2026-12-03): nombres de Pokémon, de
// movimientos y de habilidades, y las siglas de reglas (HP, AC, SR, INIT, PROF,
// STR, DEX, CON, INT, WIS, CHA, STAB, STATS, SKILLS, SAVES), que van iguales en
// los dos idiomas (comun.siglas; lo vigila test/i18n.test.js).
//
// Las traducciones son solo de presentación: la lógica sigue comparando los
// valores originales en inglés que vienen de la base de datos.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { leerIdioma, guardarIdioma, IDIOMA_POR_DEFECTO } from '../lib/idioma'

const archivos = import.meta.glob('./locales/*/*.json', { eager: true, import: 'default' })
const resources = {}
for (const [ruta, textos] of Object.entries(archivos)) {
  const [, idioma, area] = ruta.match(/locales\/([^/]+)\/([^/]+)\.json$/)
  resources[idioma] = { ...(resources[idioma] || {}), [area]: textos }
}

const inicial = leerIdioma()
if (typeof document !== 'undefined') document.documentElement.lang = inicial

i18n.use(initReactI18next).init({
  resources,
  lng: inicial,
  fallbackLng: IDIOMA_POR_DEFECTO,
  defaultNS: 'comun',
  ns: Object.keys(resources[IDIOMA_POR_DEFECTO] || {}),
  interpolation: { escapeValue: false },   // React ya escapa
  returnNull: false,
})

/** Cambia el idioma de la interfaz y lo recuerda en este navegador */
export const cambiarIdioma = (valor) => {
  const i = guardarIdioma(valor)
  if (typeof document !== 'undefined') document.documentElement.lang = i
  if (i18n.language !== i) i18n.changeLanguage(i)
  return i
}

export default i18n
