// Arranca i18next en español para los tests de node: lib/*.js traduce sus
// etiquetas con i18next.t() al momento de usarlas (src/i18n/index.js usa
// import.meta.glob, que solo existe en Vite).
import { readdirSync, readFileSync } from 'node:fs'
import i18next from 'i18next'

const dir = new URL('../src/i18n/locales/', import.meta.url)
const resources = {}
for (const idioma of readdirSync(dir)) {
  resources[idioma] = {}
  for (const f of readdirSync(new URL(`${idioma}/`, dir))) {
    resources[idioma][f.replace(/\.json$/, '')] = JSON.parse(readFileSync(new URL(`${idioma}/${f}`, dir), 'utf8'))
  }
}
await i18next.init({ resources, lng: 'es', fallbackLng: 'es', defaultNS: 'comun', interpolation: { escapeValue: false } })
