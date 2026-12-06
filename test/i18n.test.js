// Los archivos de idioma: los dos idiomas tienen las mismas áreas y las mismas
// claves, ningún texto vacío, las mismas variables {{…}} y las siglas que no se
// traducen iguales en ambos.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizarIdioma, IDIOMAS } from '../src/lib/idioma.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../src/i18n/locales')
const idiomas = IDIOMAS.map(i => i.codigo)
const leer = (idioma, area) => JSON.parse(readFileSync(join(raiz, idioma, area), 'utf8'))
const areas = (idioma) => readdirSync(join(raiz, idioma)).filter(f => f.endsWith('.json')).sort()

// { 'a.b.c': 'texto' }
const aplanar = (obj, pre = '') => Object.entries(obj).flatMap(([k, v]) =>
  v && typeof v === 'object' ? Object.entries(aplanar(v, `${pre}${k}.`)) : [[`${pre}${k}`, v]])
  .reduce((acc, [k, v]) => ({ ...acc, [k]: v }), {})
const variables = (txt) => [...String(txt).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1]).sort()

test('cada idioma tiene las mismas áreas', () => {
  for (const i of idiomas) assert.deepEqual(areas(i), areas('es'), `áreas de ${i}`)
})

for (const area of areas('es')) {
  test(`${area}: mismas claves, sin vacíos y con las mismas variables`, () => {
    const es = aplanar(leer('es', area))
    for (const i of idiomas) {
      const otro = aplanar(leer(i, area))
      assert.deepEqual(Object.keys(otro).sort(), Object.keys(es).sort(), `claves de ${i}/${area}`)
      for (const [k, v] of Object.entries(otro)) {
        assert.equal(typeof v, 'string', `${i}/${area} ${k} no es texto`)
        assert.ok(v.trim(), `${i}/${area} ${k} está vacío`)
        assert.deepEqual(variables(v), variables(es[k]), `variables de ${i}/${area} ${k}`)
      }
    }
  })
}

test('las siglas de reglas no se traducen', () => {
  for (const i of idiomas) {
    for (const [k, v] of Object.entries(leer(i, 'comun.json').siglas)) assert.equal(v, k, `${i}: ${k}`)
  }
})

test('normalizarIdioma', () => {
  assert.equal(normalizarIdioma('en-US'), 'en')
  assert.equal(normalizarIdioma('ES'), 'es')
  assert.equal(normalizarIdioma('fr'), null)
})

test('cada sección del menú tiene su texto en los dos idiomas', async () => {
  // navegacion.js importa lucide-react (solo iconos): se lee el archivo como texto
  const fuente = readFileSync(join(raiz, '../../lib/navegacion.js'), 'utf8')
  const claves = [...fuente.matchAll(/clave: '(\w+)'/g)].map(m => m[1])
  const grupos = [...fuente.matchAll(/grupo: '(\w+)'/g)].map(m => m[1])
  assert.ok(claves.length > 10)
  for (const i of idiomas) {
    const nav = leer(i, 'nav.json')
    for (const c of claves) assert.ok(nav.enlaces[c]?.label && nav.enlaces[c]?.desc, `${i}: enlaces.${c}`)
    for (const g of grupos) assert.ok(nav.grupos[g], `${i}: grupos.${g}`)
  }
})
