// Codemod del plan de idiomas (etapa 2d-2f): saca los textos en español de los
// .jsx a src/i18n/locales/es/<área>.json y los cambia por i18next.t('<área>:<Componente>.<clave>').
//
//   node scripts/extraer-textos.mjs                 → simulacro: lista lo que cambiaría
//   node scripts/extraer-textos.mjs --aplicar       → escribe los .jsx y el JSON en español
//   node scripts/extraer-textos.mjs ruta/archivo    → solo esa carpeta o archivo
//
// Qué toca:
//   - texto entre etiquetas (junto con las {expresiones} simples vecinas, que
//     pasan a ser variables de interpolación);
//   - atributos visibles con texto fijo (title, placeholder, aria-label…);
//   - cadenas y plantillas del JS que se ven: las que están en posición de
//     render ({cond ? 'A' : 'B'}) y las que parecen frases (setError('No se pudo…')).
// Qué no toca: cadenas a nivel de módulo (se evalúan al importar, antes de
// elegir idioma), comparaciones, claves de objetos, URLs, clases de CSS, lo que
// va al servidor (apiFetch, JSON.stringify, emit) y la consola.
//
// Se usa i18next.t y no el hook para no tener que tocar dependencias de efectos
// ni el orden de los hooks; App se suscribe al cambio de idioma y vuelve a pintar todo.
import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, basename } from 'node:path'
import * as espree from 'espree'

const raiz = new URL('../src/', import.meta.url).pathname
const args = process.argv.slice(2)
const aplicar = args.includes('--aplicar')
// --lib: los .js de src/lib (área 'reglas'). Ahí casi todo es de módulo: una
// propiedad de objeto con texto pasa a getter, que traduce al leerse.
const modoLib = args.includes('--lib')
const objetivo = args.find(a => !a.startsWith('--'))

const EXCLUIDOS = /(^|\/)(manual|i18n)\/|parches|DocsMF|DocsPDF|NotasParche|lib\/idioma\.js/
const archivos = (dir) => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? archivos(p) : p.endsWith(modoLib ? '.js' : '.jsx') ? [p] : []
})

// Área (namespace) según dónde vive el archivo
const SALA = /^(components\/(partida|partidaRoom|trainerPartida|dados)\/|pages\/|components\/(Partida|Master|Iniciativa|Barra|Resumen|Clima|Mapa|Numeros|Intercambio|Edicion|Aviso|Inspirado|Npc|Escenario|Estados|Turno|Formula|DanoMove|Captura|Descanso))/
const FICHA = /^components\/(characterSheet|pokemonBox|mochila|editarPersonaje|trainerLevelUp|itemsPanel)\/|^components\/(CharacterSheet|Equipamiento|Mochila|PokemonBox|EditarPersonajeModal|TrainerLevelUpModal|ItemsPanel|WeaponPanel|PendingImprovementModal|PartyPanel|EvolucionModal|SkilledModal|NotasModal|TmUsoModal|EntrenarFeatPokemon|HeldItemsModal|AddExp)/
const areaDe = (rel) => modoLib ? 'reglas' : SALA.test(rel) ? 'sala' : FICHA.test(rel) ? 'ficha' : 'modales'

const PALABRA = /[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡][a-záéíóúñ]{2,}/
const ESPANOL = /[áéíóúñÁÉÍÓÚÑ¿¡]|\b(de|la|el|los|las|un|una|no|se|en|con|por|para|que|del|al|y|sin|su|sus|es|lo|le|ya|hay|este|esta|o|tu|tus|ni|más|mas)\b/i
const CLASES = (s) => s.split(/\s+/).every(w => /^[a-z0-9:\-\/\[\]\.%#!_()=&>]*$/.test(w)) && /[-:]/.test(s)
const fraseVisible = (s) => PALABRA.test(s) && /\s/.test(s.trim()) && !CLASES(s) && !/^(\/|https?:|\.\/)/.test(s) && ESPANOL.test(s)
const palabraVisible = (s) => PALABRA.test(s) && !CLASES(s) && !/^(\/|https?:)/.test(s)

const ATR_VISIBLES = new Set(['title', 'placeholder', 'aria-label', 'alt', 'label', 'etiqueta', 'titulo', 'subtitulo',
  'vacio', 'detalle', 'texto', 'hint', 'data-etiqueta', 'sub', 'confirmLabel', 'mensaje', 'descripcion', 'ayuda', 'textoBoton', 'accionTexto', 'nota'])
const ATR_NO = new Set(['className', 'style', 'key', 'to', 'href', 'src', 'id', 'value', 'type', 'name', 'htmlFor', 'role', 'tipo', 'variante', 'tamano', 'icono', 'color'])
const PROP_NO = new Set(['key', 'id', 'type', 'tipo', 'valor', 'value', 'kind', 'modo', 'mode', 'variant', 'variante', 'color', 'icon', 'icono',
  'to', 'href', 'src', 'path', 'ruta', 'accion', 'action', 'estado', 'status', 'campo', 'field', 'className', 'clase', 'bg', 'llave', 'method', 'headers'])
const LLAMADAS_NO = /^(apiFetch|fetch|JSON\.stringify|console\.\w+|\w+\.emit|emit|localStorage\.\w+|sessionStorage\.\w+|RegExp|require|\w+\.(includes|indexOf|startsWith|endsWith|split|replace|match|test|get|has|set|delete|querySelector|getItem|setItem|removeItem|addEventListener|removeEventListener|send|channel|on|from|eq|select)|structuredClone|navigate|setTimeout|Number|parseInt|new URL|URLSearchParams|clsx|cn)$/

const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
const slug = (s) => {
  const w = sinTildes(s).replace(/\{\{\w+\}\}/g, ' ').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 4)
  if (!w.length) return 'texto'
  const c = w.map((x, i) => i === 0 ? x.toLowerCase() : x[0].toUpperCase() + x.slice(1).toLowerCase()).join('')
  return /^[0-9]/.test(c) ? 't' + c : c
}

// Texto de JSX tal como lo pinta React (mismas reglas de espacios que Babel)
const textoJsx = (raw) => {
  const lineas = raw.split(/\r?\n/)
  let out = ''
  lineas.forEach((l, i) => {
    let x = l.replace(/\t/g, ' ')
    if (i > 0) x = x.replace(/^[ ]+/, '')
    if (i < lineas.length - 1) x = x.replace(/[ ]+$/, '')
    if (!x) return
    out += (out && i > 0 ? ' ' : '') + x
  })
  return out
}
const decodificar = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

const hijos = (n) => {
  const out = []
  for (const [k, v] of Object.entries(n)) {
    if (k === 'parent' || k === 'loc' || k === 'range') continue
    if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && out.push(x))
    else if (v && typeof v.type === 'string') out.push(v)
  }
  return out
}
const recorrer = (n, f, padre = null) => { n.parent = padre; f(n); for (const h of hijos(n)) recorrer(h, f, n) }
const contiene = (n, pred) => { let si = false; recorrer(n, x => { if (pred(x)) si = true }, n.parent); return si }
const enFuncion = (n) => { for (let p = n.parent; p; p = p.parent) if (/Function/.test(p.type)) return true; return false }
const nombreLlamada = (src, c) => src.slice(c.callee.start, c.callee.end).replace(/\s/g, '')

const resumenEs = {}   // área → { clave: texto }
const reporte = []
let totalCambios = 0

for (const f of archivos(raiz).filter(f => (!objetivo || f.startsWith(join(process.cwd(), objetivo))) && !EXCLUIDOS.test(f))) {
  const rel = relative(raiz, f)
  const src = readFileSync(f, 'utf8')
  let ast
  try { ast = espree.parse(src, { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true }, range: true }) }
  catch (e) { console.error('No se pudo leer', rel, e.message); continue }
  const area = areaDe(rel)
  const comp = basename(f, modoLib ? '.js' : '.jsx')
  const dic = (resumenEs[area] ||= existsSync(join(raiz, `i18n/locales/es/${area}.json`)) ? JSON.parse(readFileSync(join(raiz, `i18n/locales/es/${area}.json`), 'utf8')) : {})
  const propio = (dic[comp] ||= {})
  const porTexto = new Map(Object.entries(propio).map(([k, v]) => [v, k]))
  const clave = (es) => {
    if (porTexto.has(es)) return `${area}:${comp}.${porTexto.get(es)}`
    let k = slug(es), n = 2
    while (propio[k] != null && propio[k] !== es) k = slug(es) + n++
    propio[k] = es; porTexto.set(es, k)
    return `${area}:${comp}.${k}`
  }
  const cambios = []   // [inicio, fin, texto]
  const tomados = []   // rangos ya cubiertos
  const libre = (a, b) => !tomados.some(([x, y]) => a < y && b > x)
  const tomar = (a, b, txt, es, tipo, linea) => {
    if (!libre(a, b)) return false
    tomados.push([a, b]); cambios.push([a, b, txt]); reporte.push({ rel, linea, tipo, es }); return true
  }
  const linea = (pos) => src.slice(0, pos).split('\n').length
  const nombreVar = (e, usados) => {
    let n = e.type === 'Identifier' ? e.name : e.type === 'MemberExpression' && !e.computed ? e.property.name
      : e.type === 'ChainExpression' && e.expression.type === 'MemberExpression' && !e.expression.computed ? e.expression.property.name : 'v'
    n = n.replace(/^_+/, '') || 'v'
    let x = n, i = 2
    while (usados.has(x)) x = n + i++
    usados.add(x); return x
  }
  const llamada = (k, vars) => vars.length
    ? `i18next.t('${k}', { ${vars.map(([n, code]) => n === code ? n : `${n}: ${code}`).join(', ')} })`
    : `i18next.t('${k}')`
  const conLiteralEs = (n) => contiene(n, x => (x.type === 'Literal' && typeof x.value === 'string' && palabraVisible(x.value)) || (x.type === 'TemplateLiteral' && x.quasis.some(q => palabraVisible(q.value.cooked || ''))) || x.type === 'JSXElement' || x.type === 'JSXFragment')

  const getters = new Set()
  // Propiedad de objeto de módulo que contiene el texto (por valor, quizá dentro de una lista)
  const propiedadDeModulo = (n) => {
    let prop = null
    for (let c = n, q = n.parent; q; c = q, q = q.parent) {
      if (q.type === 'Property') {
        if (q.value !== c || q.computed || q.method || q.shorthand || q.kind !== 'init' || PROP_NO.has(q.key?.name ?? q.key?.value)) return null
        prop ||= q
      } else if (!['ArrayExpression', 'ObjectExpression', 'ConditionalExpression'].includes(q.type)) {
        return prop && q.type === 'VariableDeclarator' || (prop && /Expression|Declaration|Program/.test(q.type) && !/Function/.test(q.type)) ? prop : null
      }
    }
    return prop
  }
  const ETIQ = new Set(['label', 'nombre', 'texto', 'corto', 'largo', 'titulo', 'motivo', 'falla', 'area', 'reglas', 'detalle', 'nota', 'aviso', 'descripcion'])
  recorrer(ast, (n) => {
    if (!enFuncion(n)) {
      if (!modoLib) return
      const esTexto = (n.type === 'Literal' && typeof n.value === 'string') || n.type === 'TemplateLiteral'
      if (!esTexto) return
      const prop = propiedadDeModulo(n)
      if (!prop) return
      const llave = prop.key.name ?? prop.key.value
      const crudo = n.type === 'Literal' ? n.value : n.quasis.map(q => q.value.cooked ?? '').join(' ')
      if (!(fraseVisible(crudo) || (palabraVisible(crudo) && ETIQ.has(llave)))) return
      if (n.type === 'TemplateLiteral' && n.expressions.length) return
      const es = n.type === 'Literal' ? n.value : n.quasis.map(q => q.value.cooked ?? '').join('')
      if (!tomar(n.range[0], n.range[1], llamada(clave(es), []), es, 'modulo', linea(n.range[0]))) return
      if (!getters.has(prop)) {
        getters.add(prop)
        tomar(prop.key.range[0], prop.value.range[0], `get ${src.slice(prop.key.range[0], prop.key.range[1])}() { return `, '', 'getter', linea(prop.range[0]))
        tomar(prop.value.range[1], prop.value.range[1], ' }', '', 'getter', linea(prop.range[0]))
      }
      return
    }
    // 1) Corridas de texto entre etiquetas
    if ((n.type === 'JSXElement' || n.type === 'JSXFragment') && n.children?.length) {
      const grupos = []; let g = []
      for (const h of n.children) {
        const simple = h.type === 'JSXText' || (h.type === 'JSXExpressionContainer' && h.expression.type !== 'JSXEmptyExpression' && !conLiteralEs(h.expression))
        if (simple) g.push(h); else { if (g.length) grupos.push(g); g = [] }
      }
      if (g.length) grupos.push(g)
      for (const grupo of grupos) {
        if (!grupo.some(h => h.type === 'JSXText' && PALABRA.test(h.value))) continue
        // Recorta los extremos que son solo espacio
        let a = 0, b = grupo.length - 1
        while (a <= b && grupo[a].type === 'JSXText' && !grupo[a].value.trim()) a++
        while (b >= a && grupo[b].type === 'JSXText' && !grupo[b].value.trim()) b--
        const run = grupo.slice(a, b + 1)
        let txt = '', usados = new Set(), vars = []
        run.forEach((h, i) => {
          if (h.type === 'JSXText') {
            let t = decodificar(textoJsx(h.value))
            // Espacio entre una expresión y el texto en la misma línea
            if (i > 0 && /^[ \t]+\S/.test(h.value) && !/^\s*\n/.test(h.value) && !t.startsWith(' ')) t = ' ' + t
            if (i < run.length - 1 && /\S[ \t]+$/.test(h.value) && !/\n\s*$/.test(h.value) && !t.endsWith(' ')) t = t + ' '
            txt += t
          } else {
            const nombre = nombreVar(h.expression, usados)
            vars.push([nombre, src.slice(h.expression.range[0], h.expression.range[1])])
            txt += `{{${nombre}}}`
          }
        })
        const primero = run[0], ultimo = run[run.length - 1]
        let ini = primero.range[0], fin = ultimo.range[1], antes = '', despues = ''
        if (primero.type === 'JSXText') {
          const m = primero.value.match(/^\s*/)[0]; ini += m.length
          if (m && !m.includes('\n')) antes = "{' '}"
        }
        if (ultimo.type === 'JSXText') {
          const m = ultimo.value.match(/\s*$/)[0]; fin -= m.length
          if (m && !m.includes('\n')) despues = "{' '}"
        }
        const es = txt.trim()
        if (!PALABRA.test(es.replace(/\{\{\w+\}\}/g, ''))) continue
        tomar(ini, fin, `${antes}{${llamada(clave(es), vars)}}${despues}`, es, 'jsx', linea(ini))
      }
    }
    // 2) Atributos visibles con texto fijo
    if (n.type === 'JSXAttribute' && n.value?.type === 'Literal' && typeof n.value.value === 'string') {
      const nombre = typeof n.name.name === 'string' ? n.name.name : ''
      if (ATR_VISIBLES.has(nombre) && palabraVisible(n.value.value)) {
        const es = decodificar(n.value.value)
        tomar(n.value.range[0], n.value.range[1], `{${llamada(clave(es), [])}}`, es, 'atributo', linea(n.range[0]))
      }
    }
    // 3) Cadenas y plantillas del JS
    if ((n.type === 'Literal' && typeof n.value === 'string') || (n.type === 'TemplateLiteral' && n.parent?.type !== 'TaggedTemplateExpression')) {
      const p = n.parent
      if (!p || p.type === 'JSXAttribute' || p.type === 'ImportDeclaration' || p.type === 'ExportNamedDeclaration' || p.type === 'ExportAllDeclaration') return
      if (p.type === 'Property' && p.key === n) return
      if (p.type === 'MemberExpression' && p.property === n) return
      if (p.type === 'BinaryExpression' && /^[!=]==?$|^in$/.test(p.operator)) return
      if (p.type === 'SwitchCase') return
      if (p.type === 'Property' && PROP_NO.has(p.key?.name ?? p.key?.value)) return
      // Subiendo: ¿en posición de render? ¿dentro de algo que no se toca?
      let render = false, porLlamada = false
      for (let c = n, q = p; q; c = q, q = q.parent) {
        if (q.type === 'CallExpression' || q.type === 'NewExpression') {
          if (LLAMADAS_NO.test(nombreLlamada(src, q)) || /^i18next\.t$|^t$/.test(nombreLlamada(src, q))) return
          porLlamada = true
        }
        if (q.type === 'JSXExpressionContainer') {
          if (q.parent?.type === 'JSXAttribute') {
            const nm = typeof q.parent.name.name === 'string' ? q.parent.name.name : ''
            if (ATR_NO.has(nm)) return
            if (ATR_VISIBLES.has(nm) && !porLlamada) render = true
          } else if (!porLlamada) render = true
          break
        }
        if (q.type === 'BinaryExpression' && /^[!=]==?$/.test(q.operator)) return
        if (q.type === 'Property' && PROP_NO.has(q.key?.name ?? q.key?.value) && q.value === c) return
        if (q.type === 'ConditionalExpression' && q.test === c) return
        if (q.type === 'LogicalExpression' && q.left === c) return
        if (!['ConditionalExpression', 'LogicalExpression', 'TemplateLiteral', 'ArrayExpression', 'Property', 'ObjectExpression', 'CallExpression', 'NewExpression', 'ArrowFunctionExpression', 'ChainExpression', 'AssignmentPattern', 'BinaryExpression', 'SequenceExpression'].includes(q.type)) break
      }
      if (n.type === 'Literal') {
        const s = n.value
        if (!(render ? palabraVisible(s) : fraseVisible(s))) return
        tomar(n.range[0], n.range[1], llamada(clave(s), []), s, render ? 'js-render' : 'js-frase', linea(n.range[0]))
      } else {
        const texto = n.quasis.map(q => q.value.cooked ?? '').join(' ')
        if (!(render ? palabraVisible(texto) : fraseVisible(texto))) return
        if (CLASES(n.quasis.map(q => q.value.cooked ?? '').join('x'))) return
        if (n.expressions.some(conLiteralEs)) return
        const usados = new Set(), vars = []
        let es = ''
        n.quasis.forEach((q, i) => {
          es += q.value.cooked ?? ''
          if (i < n.expressions.length) {
            const e = n.expressions[i]
            const nombre = nombreVar(e, usados)
            vars.push([nombre, src.slice(e.range[0], e.range[1])])
            es += `{{${nombre}}}`
          }
        })
        tomar(n.range[0], n.range[1], llamada(clave(es), vars), es, render ? 'tpl-render' : 'tpl-frase', linea(n.range[0]))
      }
    }
  })

  if (!cambios.length) continue
  totalCambios += cambios.length
  if (aplicar) {
    let out = src
    for (const [a, b, t] of cambios.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + t + out.slice(b)
    if (!/^import i18next from 'i18next'/m.test(out)) {
      // Después del primer import de una línea, para no partir uno de varias; sin imports, arriba
      const primero = out.match(/^import [^\n]*from [^\n]*$/m)
      const pos = primero ? primero.index + primero[0].length + 1 : 0
      out = out.slice(0, pos) + "import i18next from 'i18next'\n" + out.slice(pos)
    }
    writeFileSync(f, out)
  }
}

if (aplicar) {
  for (const [area, dic] of Object.entries(resumenEs)) {
    for (const k of Object.keys(dic)) if (!Object.keys(dic[k]).length) delete dic[k]
    if (Object.keys(dic).length) writeFileSync(join(raiz, `i18n/locales/es/${area}.json`), JSON.stringify(dic, null, 2) + '\n')
  }
}
for (const r of reporte) console.log(`${r.rel}:${r.linea} [${r.tipo}] ${r.es}`)
console.log(`\n${totalCambios} cambios${aplicar ? ' aplicados' : ' (simulacro)'}`)
