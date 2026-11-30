import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { TEMAS, GRUPOS, buscar, vecinos, temaPorId, textoDe } from '../src/manual/index.js'

const enlaces = (s) => [...String(s || '').matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(m => m[1])

test('ids únicos y grupos con temas', () => {
  const ids = TEMAS.map(t => t.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const g of GRUPOS) assert.ok(g.temas.length > 0, g.id)
})

test('todos los enlaces y "ver" llevan a un tema que existe', () => {
  for (const t of TEMAS) {
    for (const id of [...enlaces(textoDe({ ...t, titulo: '', resumen: '' }).replace(/\n/g, ' ')), ...(t.ver || [])]) {
      assert.ok(temaPorId(id), `${t.id} → ${id}`)
    }
    // también los enlaces que textoDe quita: se buscan en los bloques crudos
    const crudo = JSON.stringify(t.bloques)
    for (const id of enlaces(crudo)) assert.ok(temaPorId(id), `${t.id} → ${id}`)
  }
})

test('cada tema tiene título, resumen, rol y contenido', () => {
  for (const t of TEMAS) {
    assert.ok(t.titulo && t.resumen && t.bloques.length, t.id)
    assert.ok(['todos', 'trainer', 'dm'].includes(t.para), t.id)
  }
})

test('las capturas existen en public/manual', () => {
  for (const t of TEMAS) for (const b of t.bloques) {
    if (b.img) assert.ok(existsSync(new URL(`../public/manual/${b.img}`, import.meta.url)), `${t.id}: falta ${b.img}`)
  }
})

test('buscar sin tildes ni mayúsculas, el título pesa más', () => {
  const r = buscar('ATRAS')
  assert.ok(r.length > 0)
  assert.equal(r[0].tema.id, 'atacar')
  assert.equal(buscar('x').length, 0)
  assert.ok(buscar('ocultar party').some(x => x.tema.id === 'party'))
})

test('anterior y siguiente', () => {
  assert.equal(vecinos(TEMAS[0].id).anterior, null)
  assert.equal(vecinos(TEMAS[1].id).anterior.id, TEMAS[0].id)
  assert.equal(vecinos(TEMAS.at(-1).id).siguiente, null)
})
