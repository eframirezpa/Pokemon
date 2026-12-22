import { volumenActual } from './preferencias.js'
// Efectos de sonido con WebAudio, sin archivos. Si el navegador no deja
// reproducir (no hubo interacción todavía, o no hay audio), no pasa nada.

/**
 * Pifia (1 natural): el trombón triste, "wah wah wah waaaa". Cuatro notas que
 * bajan por semitonos; la última, larga y temblando.
 */
export const sonarPifia = () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const volumen = volumenActual()
    if (volumen <= 0) return
    const ctx = new Ctx()
    const t0 = ctx.currentTime + 0.05
    // [frecuencia, inicio, duración]: Sol, Fa#, Fa y Mi largo
    const notas = [[392, 0, 0.42], [370, 0.46, 0.42], [349, 0.92, 0.42], [330, 1.38, 1.3]]

    // Sierra con filtro pasa bajos: suena a metal con sordina
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = 1100
    filtro.Q.value = 4
    const maestro = ctx.createGain()
    maestro.gain.value = Math.min(1.6, volumen / 0.6)
    filtro.connect(maestro).connect(ctx.destination)

    notas.forEach(([f, ini, dur], i) => {
      const osc = ctx.createOscillator()
      const vol = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f, t0 + ini)
      // Cada nota cae un poco al final, como el "wah" de la sordina
      osc.frequency.linearRampToValueAtTime(f * 0.97, t0 + ini + dur)
      if (i === notas.length - 1) {
        // Vibrato de la última
        const lfo = ctx.createOscillator()
        const prof = ctx.createGain()
        lfo.frequency.value = 6
        prof.gain.value = 9
        lfo.connect(prof).connect(osc.frequency)
        lfo.start(t0 + ini + 0.25)
        lfo.stop(t0 + ini + dur)
      }
      vol.gain.setValueAtTime(0.0001, t0 + ini)
      vol.gain.exponentialRampToValueAtTime(0.16, t0 + ini + 0.06)
      vol.gain.setValueAtTime(0.16, t0 + ini + dur * 0.7)
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur)
      osc.connect(vol).connect(filtro)
      osc.start(t0 + ini)
      osc.stop(t0 + ini + dur + 0.05)
    })
    setTimeout(() => ctx.close(), 3200)
  } catch { /* sin sonido */ }
}

// ── Sonidos de la mesa ───────────────────────────────────────────────────────
// Todos sintetizados con WebAudio (sin archivos). Respetan el volumen y el
// silencio de lib/preferencias.js. `sonar('golpe')` y listo; si el navegador
// no deja (aún no hubo un toque en la página), no pasa nada.

let contexto = null
const obtenerContexto = () => {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!contexto || contexto.state === 'closed') contexto = new Ctx()
  if (contexto.state === 'suspended') contexto.resume().catch(() => {})
  return contexto
}

// Una nota: de f a f2 (si se da) en `dur` segundos, con envolvente corta
const nota = (ctx, salida, { tipo = 'sine', f, f2 = null, t = 0, dur = 0.2, vol = 0.2, ataque = 0.01 }) => {
  const t0 = ctx.currentTime + 0.02 + t
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(f, t0)
  if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(vol, t0 + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(salida)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

// Un soplo de ruido filtrado (golpes, sacudidas)
const soplo = (ctx, salida, { t = 0, dur = 0.12, vol = 0.25, frecuencia = 900, tipo = 'lowpass' }) => {
  const t0 = ctx.currentTime + 0.02 + t
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur))
  const buf = ctx.createBuffer(1, n, ctx.sampleRate)
  const datos = buf.getChannelData(0)
  for (let i = 0; i < n; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filtro = ctx.createBiquadFilter()
  filtro.type = tipo
  filtro.frequency.value = frecuencia
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filtro).connect(g).connect(salida)
  src.start(t0)
}

const DO5 = 523.25, MI5 = 659.25, SOL5 = 783.99, DO6 = 1046.5, LA4 = 440, RE5 = 587.33

// Cada sonido recibe (ctx, salida) y programa sus notas
const SONIDOS = {
  // Golpe seco
  golpe: (c, s) => { soplo(c, s, { dur: 0.1, vol: 0.35, frecuencia: 700 }); nota(c, s, { tipo: 'triangle', f: 180, f2: 70, dur: 0.14, vol: 0.3 }) },
  // Golpe crítico: el golpe, más fuerte, y un brillo agudo
  critico: (c, s) => {
    soplo(c, s, { dur: 0.16, vol: 0.45, frecuencia: 1400 })
    nota(c, s, { tipo: 'sawtooth', f: 220, f2: 60, dur: 0.22, vol: 0.3 })
    nota(c, s, { tipo: 'square', f: 1320, f2: 1760, t: 0.05, dur: 0.18, vol: 0.12 })
  },
  // "Muy eficaz": dos notas que suben, brillantes
  eficaz: (c, s) => { nota(c, s, { tipo: 'square', f: MI5, dur: 0.1, vol: 0.14 }); nota(c, s, { tipo: 'square', f: DO6, t: 0.09, dur: 0.2, vol: 0.14 }) },
  // Ataque fallado: un silbido que cae
  fallo: (c, s) => { nota(c, s, { tipo: 'sine', f: 620, f2: 240, dur: 0.28, vol: 0.16 }) },
  // Debilitado: tres notas que bajan y se apagan
  debilitado: (c, s) => {
    nota(c, s, { tipo: 'triangle', f: SOL5 / 2, dur: 0.18, vol: 0.2 })
    nota(c, s, { tipo: 'triangle', f: MI5 / 2, t: 0.16, dur: 0.18, vol: 0.2 })
    nota(c, s, { tipo: 'triangle', f: DO5 / 2, f2: 90, t: 0.32, dur: 0.5, vol: 0.2 })
  },
  // Curación: arpegio suave hacia arriba
  curacion: (c, s) => { [DO5, MI5, SOL5, DO6].forEach((f, i) => nota(c, s, { f, t: i * 0.07, dur: 0.25, vol: 0.13 })) },
  // Estado aplicado: zumbido corto y turbio
  estado: (c, s) => { nota(c, s, { tipo: 'sawtooth', f: 240, f2: 190, dur: 0.22, vol: 0.12 }); nota(c, s, { tipo: 'sawtooth', f: 247, f2: 196, dur: 0.22, vol: 0.1 }) },
  // Sacudida de la pokébola: toc hueco
  sacudida: (c, s) => { soplo(c, s, { dur: 0.05, vol: 0.2, frecuencia: 500 }); nota(c, s, { tipo: 'sine', f: 300, f2: 220, dur: 0.09, vol: 0.2 }) },
  // Captura lograda: clic y fanfarria corta
  capturado: (c, s) => {
    soplo(c, s, { dur: 0.04, vol: 0.3, frecuencia: 2500, tipo: 'highpass' })
    ;[SOL5, DO6, MI5 * 2].forEach((f, i) => nota(c, s, { tipo: 'square', f, t: 0.12 + i * 0.11, dur: i === 2 ? 0.4 : 0.14, vol: 0.12 }))
  },
  // Se escapó: pop y caída
  escapo: (c, s) => { soplo(c, s, { dur: 0.08, vol: 0.3, frecuencia: 1800 }); nota(c, s, { tipo: 'triangle', f: 520, f2: 200, t: 0.05, dur: 0.3, vol: 0.18 }) },
  // Subida de nivel: fanfarria de cuatro notas
  nivel: (c, s) => { [DO5, MI5, SOL5, DO6].forEach((f, i) => nota(c, s, { tipo: 'square', f, t: i * 0.1, dur: i === 3 ? 0.45 : 0.13, vol: 0.11 })) },
  // Evolución terminada: acorde que se abre
  evolucion: (c, s) => {
    ;[DO5, MI5, SOL5].forEach(f => nota(c, s, { tipo: 'triangle', f, dur: 0.9, vol: 0.1, ataque: 0.08 }))
    ;[DO6, MI5 * 2, SOL5 * 2].forEach((f, i) => nota(c, s, { f, t: 0.35 + i * 0.09, dur: 0.5, vol: 0.1 }))
  },
  // Cambio de ronda: gong breve
  ronda: (c, s) => { nota(c, s, { tipo: 'sine', f: LA4 / 2, dur: 0.9, vol: 0.22, ataque: 0.005 }); nota(c, s, { tipo: 'sine', f: LA4 * 1.5, dur: 0.5, vol: 0.06 }) },
  // Ataque de fuego: el soplido de la bola, el estallido y el crepitar
  fuego: (c, s) => {
    soplo(c, s, { dur: 0.5, vol: 0.22, frecuencia: 900, tipo: 'bandpass' })
    soplo(c, s, { t: 0.46, dur: 0.7, vol: 0.5, frecuencia: 420 })
    nota(c, s, { tipo: 'sine', f: 120, f2: 40, t: 0.46, dur: 0.5, vol: 0.4 })
    for (let i = 0; i < 14; i++) soplo(c, s, { t: 0.55 + i * 0.085 + (i % 3) * 0.02, dur: 0.035, vol: 0.1 + (i % 4) * 0.03, frecuencia: 2400 + (i % 5) * 500, tipo: 'highpass' })
  },
  // Mensaje nuevo del DM: dos notas discretas
  mensaje: (c, s) => { nota(c, s, { f: RE5, dur: 0.12, vol: 0.12 }); nota(c, s, { f: LA4 * 2, t: 0.1, dur: 0.2, vol: 0.12 }) },
}

// ── El sonido de cada tipo de ataque ──
// El vuelo dura 0,46 s (como la animación) y ahí cae el golpe. Fire usa 'fuego', de arriba.
const G = 0.46
const vuelo = (c, s, frecuencia, vol = 0.16) => soplo(c, s, { dur: G, vol, frecuencia, tipo: 'bandpass' })
const SONIDOS_TIPO = {
  // Chorro, salpicón y unas gotas
  Water: (c, s) => { vuelo(c, s, 700, 0.2); soplo(c, s, { t: G, dur: 0.45, vol: 0.4, frecuencia: 1300 }); [900, 1200, 760].forEach((f, i) => nota(c, s, { f, f2: f * 0.5, t: G + 0.12 + i * 0.09, dur: 0.09, vol: 0.1 })) },
  // Cristal que se rompe: chasquido agudo y tintineo
  Ice: (c, s) => { vuelo(c, s, 3200, 0.1); soplo(c, s, { t: G, dur: 0.12, vol: 0.35, frecuencia: 3800, tipo: 'highpass' }); [2637, 3136, 3951, 2349, 3520].forEach((f, i) => nota(c, s, { tipo: 'triangle', f, t: G + 0.03 + i * 0.06, dur: 0.16, vol: 0.09 })) },
  // Chisporroteo mientras carga y el latigazo
  Electric: (c, s) => {
    for (let i = 0; i < 6; i++) soplo(c, s, { t: i * 0.06, dur: 0.03, vol: 0.14, frecuencia: 5000, tipo: 'highpass' })
    nota(c, s, { tipo: 'sawtooth', f: 2400, f2: 140, t: G - 0.08, dur: 0.22, vol: 0.2 })
    nota(c, s, { tipo: 'square', f: 95, f2: 60, t: G, dur: 0.3, vol: 0.16 })
    for (let i = 0; i < 5; i++) soplo(c, s, { t: G + 0.08 + i * 0.07, dur: 0.03, vol: 0.12, frecuencia: 4200 + i * 400, tipo: 'highpass' })
  },
  // Hojas: roces cortos y secos
  Grass: (c, s) => { for (let i = 0; i < 5; i++) soplo(c, s, { t: i * 0.08, dur: 0.07, vol: 0.12, frecuencia: 3400 + (i % 3) * 600, tipo: 'bandpass' }); soplo(c, s, { t: G, dur: 0.3, vol: 0.28, frecuencia: 2600, tipo: 'bandpass' }); for (let i = 0; i < 4; i++) soplo(c, s, { t: G + 0.18 + i * 0.09, dur: 0.06, vol: 0.09, frecuencia: 3000, tipo: 'bandpass' }) },
  // Plaf viscoso y burbujas
  Poison: (c, s) => { vuelo(c, s, 500, 0.14); soplo(c, s, { t: G, dur: 0.28, vol: 0.4, frecuencia: 520 }); [210, 280, 240, 330, 260].forEach((f, i) => nota(c, s, { f, f2: f * 1.5, t: G + 0.1 + i * 0.1, dur: 0.07, vol: 0.13 })) },
  // Temblor grave que corre por el suelo
  Ground: (c, s) => { soplo(c, s, { dur: 0.9, vol: 0.4, frecuencia: 180 }); nota(c, s, { f: 62, f2: 34, dur: 0.9, vol: 0.4, ataque: 0.05 }); nota(c, s, { tipo: 'triangle', f: 90, f2: 40, t: G, dur: 0.35, vol: 0.35 }) },
  // Silbido de la roca, el golpazo y los cascotes
  Rock: (c, s) => { nota(c, s, { f: 520, f2: 260, dur: G, vol: 0.07 }); nota(c, s, { tipo: 'triangle', f: 120, f2: 42, t: G, dur: 0.3, vol: 0.45 }); soplo(c, s, { t: G, dur: 0.2, vol: 0.45, frecuencia: 600 }); for (let i = 0; i < 6; i++) soplo(c, s, { t: G + 0.14 + i * 0.07, dur: 0.05, vol: 0.14, frecuencia: 700 + (i % 3) * 300 }) },
  // Zumbido que sube, dos voces apenas desafinadas, y un destello
  Psychic: (c, s) => { nota(c, s, { f: 380, f2: 1150, dur: G + 0.05, vol: 0.13, ataque: 0.08 }); nota(c, s, { f: 386, f2: 1170, dur: G + 0.05, vol: 0.11, ataque: 0.08 }); [DO6, MI5 * 2, SOL5 * 2].forEach((f, i) => nota(c, s, { f, t: G + i * 0.07, dur: 0.4, vol: 0.09 })) },
  // Lamento que cae, hueco
  Ghost: (c, s) => { nota(c, s, { f: 520, f2: 170, dur: 0.9, vol: 0.13, ataque: 0.1 }); nota(c, s, { f: 533, f2: 176, dur: 0.9, vol: 0.11, ataque: 0.12 }); soplo(c, s, { t: G, dur: 0.6, vol: 0.14, frecuencia: 400 }) },
  // Rugido ronco y el estampido
  Dragon: (c, s) => { nota(c, s, { tipo: 'sawtooth', f: 150, f2: 78, dur: 0.6, vol: 0.2, ataque: 0.06 }); nota(c, s, { tipo: 'sawtooth', f: 157, f2: 82, dur: 0.6, vol: 0.16, ataque: 0.06 }); soplo(c, s, { dur: 0.55, vol: 0.2, frecuencia: 500, tipo: 'bandpass' }); nota(c, s, { f: 110, f2: 38, t: G, dur: 0.5, vol: 0.4 }); soplo(c, s, { t: G, dur: 0.4, vol: 0.35, frecuencia: 900 }) },
  // Golpe sordo y un tajo
  Dark: (c, s) => { nota(c, s, { tipo: 'square', f: 112, f2: 52, dur: G, vol: 0.12, ataque: 0.1 }); soplo(c, s, { t: G - 0.04, dur: 0.1, vol: 0.3, frecuencia: 2600, tipo: 'highpass' }); nota(c, s, { tipo: 'triangle', f: 150, f2: 50, t: G, dur: 0.3, vol: 0.35 }) },
  // Campanitas que suben
  Fairy: (c, s) => { [SOL5 * 2, DO6 * 2, MI5 * 4, SOL5 * 4].forEach((f, i) => nota(c, s, { tipo: 'triangle', f, t: i * 0.1, dur: 0.22, vol: 0.08 })); [DO6 * 2, MI5 * 4, SOL5 * 4, DO6 * 4].forEach((f, i) => nota(c, s, { f, t: G + i * 0.05, dur: 0.35, vol: 0.07 })) },
  // Silbido y un golpe de metal contra metal
  Steel: (c, s) => { vuelo(c, s, 2600, 0.1); soplo(c, s, { t: G, dur: 0.05, vol: 0.4, frecuencia: 3000, tipo: 'highpass' }); [1244, 1865, 2489, 3322].forEach((f, i) => nota(c, s, { tipo: 'square', f, t: G, dur: 0.5 - i * 0.08, vol: 0.07 - i * 0.012, ataque: 0.003 })) },
  // El aire del puño y dos golpes
  Fighting: (c, s) => { vuelo(c, s, 1200, 0.14); [0, 0.13].forEach(d => { soplo(c, s, { t: G + d, dur: 0.09, vol: 0.45, frecuencia: 800 }); nota(c, s, { tipo: 'triangle', f: 190, f2: 60, t: G + d, dur: 0.13, vol: 0.35 }) }) },
  // Ráfaga de viento
  Flying: (c, s) => { soplo(c, s, { dur: 0.7, vol: 0.26, frecuencia: 1500, tipo: 'bandpass' }); soplo(c, s, { t: 0.2, dur: 0.6, vol: 0.18, frecuencia: 2600, tipo: 'bandpass' }); soplo(c, s, { t: G, dur: 0.12, vol: 0.25, frecuencia: 3200, tipo: 'highpass' }) },
  // Zumbido de alas y un chasquido
  Bug: (c, s) => { for (let i = 0; i < 11; i++) nota(c, s, { tipo: 'sawtooth', f: 190 + (i % 2) * 26, t: i * 0.042, dur: 0.04, vol: 0.1, ataque: 0.004 }); soplo(c, s, { t: G, dur: 0.08, vol: 0.3, frecuencia: 2200, tipo: 'highpass' }); nota(c, s, { tipo: 'square', f: 420, f2: 200, t: G, dur: 0.1, vol: 0.1 }) },
  // Un golpe limpio
  Normal: (c, s) => { vuelo(c, s, 1000, 0.1); soplo(c, s, { t: G, dur: 0.1, vol: 0.4, frecuencia: 900 }); nota(c, s, { tipo: 'triangle', f: 200, f2: 80, t: G, dur: 0.15, vol: 0.32 }) },
}
/** Los tipos que tienen sonido propio */
export const TIPOS_CON_SONIDO = ['Fire', ...Object.keys(SONIDOS_TIPO)]

export const NOMBRES_SONIDO = Object.keys(SONIDOS)

/** Reproduce un sonido de la mesa por su nombre. */
export const sonar = (nombre, tabla = SONIDOS) => {
  try {
    const vol = volumenActual()
    const fn = tabla[nombre]
    if (!fn || vol <= 0) return
    const ctx = obtenerContexto()
    if (!ctx) return
    const salida = ctx.createGain()
    salida.gain.value = vol
    salida.connect(ctx.destination)
    fn(ctx, salida)
  } catch { /* sin sonido */ }
}

/** El sonido propio del tipo de un ataque. Devuelve false si ese tipo no tiene (Typeless): que suene el golpe de siempre. */
export const sonarTipo = (tipo) => {
  if (tipo === 'Fire') { sonar('fuego'); return true }
  if (!SONIDOS_TIPO[tipo]) return false
  sonar(tipo, SONIDOS_TIPO)
  return true
}
