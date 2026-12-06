// Lista los textos de la interfaz que siguen escritos a mano en español dentro
// de los .jsx (plan de idiomas, etapa 2): texto entre etiquetas y atributos
// visibles (titulo, etiqueta, placeholder, title, aria-label, label, vacio,
// subtitulo, detalle). Es una ayuda para revisar, no una prueba: puede dar
// falsos positivos (nombres propios, datos de ejemplo) y no ve los textos que
// se arman en las libs.
//
//   node scripts/textos-sin-traducir.mjs            → resumen por archivo
//   node scripts/textos-sin-traducir.mjs src/pages  → detalle de una carpeta o archivo
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const raiz = new URL('../src/', import.meta.url).pathname
const objetivo = process.argv[2] ? join(process.cwd(), process.argv[2]) : null

const archivos = (dir) => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? archivos(p) : p.endsWith('.jsx') ? [p] : []
})

// Al menos una palabra de 3 letras con minúsculas: descarta siglas (HP, AC…) y números
const PALABRA = /[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡][a-záéíóúñ]{2,}/
const ATRIBUTOS = /\b(titulo|etiqueta|placeholder|title|aria-label|label|vacio|subtitulo|detalle|texto)="([^"]*)"/g
const ENTRE_ETIQUETAS = />([^<>{}]+)</g

const hallazgos = (src) => {
  const out = []
  src.split('\n').forEach((linea, i) => {
    const l = linea.trim()
    if (l.startsWith('//') || l.startsWith('*') || l.startsWith('/*') || l.startsWith('{/*')) return
    for (const m of linea.matchAll(ATRIBUTOS)) if (PALABRA.test(m[2])) out.push([i + 1, m[2]])
    for (const m of linea.matchAll(ENTRE_ETIQUETAS)) {
      const txt = m[1].trim()
      if (txt && PALABRA.test(txt) && !/^[\w.]+ =>/.test(txt)) out.push([i + 1, txt])
    }
  })
  return out
}

const lista = archivos(raiz).filter(f => !objetivo || f.startsWith(objetivo))
let total = 0
const resumen = []
for (const f of lista) {
  const h = hallazgos(readFileSync(f, 'utf8'))
  if (!h.length) continue
  total += h.length
  if (objetivo) {
    console.log(`\n${relative(raiz, f)}`)
    for (const [n, txt] of h) console.log(`  ${n}: ${txt}`)
  } else resumen.push([h.length, relative(raiz, f)])
}
if (!objetivo) for (const [n, f] of resumen.sort((a, b) => b[0] - a[0])) console.log(String(n).padStart(4), f)
console.log(`\n${total} textos en ${objetivo ? lista.length : resumen.length} archivos`)
