// Textos del mapa de combate. No van en i18n/locales como el resto: aquellos
// se cargan todos al abrir la app, y el mapa solo existe para las partidas que
// lo tienen encendido. Estos viajan con el mapa y se registran al cargarlo.
// (test/mapaTextos.test.js vigila que es y en tengan las mismas claves.)
import i18next from 'i18next'
import es from './textos/es.json'
import en from './textos/en.json'

if (!i18next.hasResourceBundle('es', 'mapa')) {
  i18next.addResourceBundle('es', 'mapa', es)
  i18next.addResourceBundle('en', 'mapa', en)
}

export const tm = (clave, opciones) => i18next.t(`mapa:${clave}`, opciones)
