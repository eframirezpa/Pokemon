import test from 'node:test'
import assert from 'node:assert/strict'

// Un AudioContext de mentira que anota lo que se programa y lo que WebAudio rechazaría
const errores = []
let arrancados = 0
const param = () => ({
  value: 0,
  setValueAtTime(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t)) errores.push(`setValueAtTime(${v}, ${t})`) },
  linearRampToValueAtTime(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t)) errores.push(`linearRamp(${v}, ${t})`) },
  exponentialRampToValueAtTime(v, t) { if (!(v > 0) || !Number.isFinite(t)) errores.push(`exponentialRamp(${v}, ${t})`) },
})
const nodo = () => ({ connect(d) { return d }, start(t) { if (t != null && !(t >= 0)) errores.push(`start(${t})`); arrancados++ }, stop() {}, frequency: param(), gain: param(), Q: param(), type: '' })
class Ctx {
  constructor() { this.currentTime = 1; this.sampleRate = 8000; this.state = 'running'; this.destination = {} }
  createOscillator() { return nodo() }
  createGain() { return nodo() }
  createBiquadFilter() { return nodo() }
  createBufferSource() { return { ...nodo(), buffer: null } }
  createBuffer(_c, n) { if (!(n >= 1)) errores.push(`createBuffer(${n})`); return { getChannelData: () => new Float32Array(Math.max(1, n)) } }
}
globalThis.window = { AudioContext: Ctx }
globalThis.localStorage = { getItem: () => null, setItem() {} }

test('cada tipo de ataque tiene su sonido y ninguno programa algo que WebAudio rechace', async () => {
  const { sonarTipo, TIPOS_CON_SONIDO } = await import('../src/lib/sonidos.js')
  const { TIPOS_CON_FX } = await import('../src/lib/tiposFx.js')
  assert.deepEqual([...TIPOS_CON_SONIDO].sort(), [...TIPOS_CON_FX].sort(), 'los mismos tipos que tienen animación')
  for (const tipo of TIPOS_CON_SONIDO) {
    arrancados = 0
    assert.equal(sonarTipo(tipo), true, tipo)
    assert.ok(arrancados > 0, `${tipo} no sonó`)
  }
  assert.deepEqual(errores, [])
  assert.equal(sonarTipo('Typeless'), false)
})
