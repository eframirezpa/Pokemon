// Los textos del mapa viven fuera de i18n/locales (viajan con el mapa), así
// que test/i18n.test.js no los ve: aquí se les exige lo mismo.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../src/components/mapa/textos')
const leer = (i) => JSON.parse(readFileSync(join(raiz, `${i}.json`), 'utf8'))
const aplanar = (obj, pre = '') => Object.entries(obj).reduce((acc, [k, v]) =>
  v && typeof v === 'object' ? { ...acc, ...aplanar(v, `${pre}${k}.`) } : { ...acc, [`${pre}${k}`]: v }, {})
const variables = (txt) => [...String(txt).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1]).sort()

test('mapa: es y en con las mismas claves, sin vacíos y con las mismas variables', () => {
  const es = aplanar(leer('es')), en = aplanar(leer('en'))
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort())
  for (const [k, v] of Object.entries(en)) {
    assert.ok(typeof v === 'string' && v.trim(), `en ${k}`)
    assert.ok(typeof es[k] === 'string' && es[k].trim(), `es ${k}`)
    assert.deepEqual(variables(v), variables(es[k]), `variables de ${k}`)
  }
})
