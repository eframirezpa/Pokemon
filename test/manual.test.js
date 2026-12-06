import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { TEMAS, GRUPOS, TEMAS_EN, GRUPOS_EN, buscar, vecinos, temaPorId, textoDe, temasPara, manualDe } from '../src/manual/index.js'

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

// Etapa 7 de idiomas: el manual en inglés es el mismo manual traducido
const forma = (temas) => temas.map(t => ({
  id: t.id, grupo: t.grupo, para: t.para, ver: t.ver || [],
  tipos: t.bloques.map(b => Object.keys(b).filter(k => !['alt', 'pie', 'celular'].includes(k)).join(',')),
  imgs: t.bloques.filter(b => b.img).map(b => b.img),
  enlaces: enlaces(JSON.stringify(t.bloques)),
  largos: t.bloques.map(b => (b.pasos || b.lista || b.tabla?.filas || []).length),
}))

test('el manual en inglés tiene los mismos temas, bloques, capturas y enlaces', () => {
  assert.deepEqual(GRUPOS_EN.map(g => g.id), GRUPOS.map(g => g.id))
  assert.deepEqual(forma(TEMAS_EN), forma(TEMAS))
  for (const t of TEMAS_EN) assert.ok(t.titulo && t.resumen, t.id)
  // y está traducido: ningún título igual al español (salvo los que no cambian)
  const iguales = TEMAS_EN.filter((t, i) => t.titulo === TEMAS[i].titulo).map(t => t.id)
  assert.deepEqual(iguales, [])
})

test('las funciones eligen el idioma (español por defecto y de respaldo)', () => {
  assert.equal(temaPorId('atacar', 'en').titulo, 'Attacking with a move')
  assert.equal(temaPorId('atacar').titulo, temaPorId('atacar', 'es').titulo)
  assert.equal(manualDe('fr'), manualDe('es'))
  assert.equal(vecinos(TEMAS_EN[1].id, 'en').anterior.titulo, TEMAS_EN[0].titulo)
  assert.ok(temasPara('trainer', 'en').every(t => t.para !== 'dm'))
  assert.equal(temasPara('dm', 'en').length, TEMAS_EN.length)
})

test('buscar en inglés', () => {
  const r = buscar('FORMULA back', TEMAS_EN)
  assert.ok(r.length > 0)
  assert.equal(r[0].tema.id, 'atacar')
  assert.ok(buscar('hide party', TEMAS_EN).some(x => x.tema.id === 'party'))
})
