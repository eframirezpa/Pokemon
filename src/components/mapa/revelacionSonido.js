// El sonido de la revelación del mapa (Revelacion.jsx): un latido que se
// acelera y una subida de tensión durante `carga` segundos, el estallido, y un
// acorde que se abre con su arpegio. Todo sintetizado, como lib/sonidos.js, y
// con el volumen y el silencio de lib/preferencias.js.
import { volumenActual } from '../../lib/preferencias'

const RE2 = 73.42, RE3 = 146.83, LA3 = 220, RE4 = 293.66, FA4 = 369.99, LA4 = 440, RE5 = 587.33, FA5 = 739.99, LA5 = 880

function programar(ctx, vol, carga, suave) {
  const t0 = ctx.currentTime + 0.04
  const maestro = ctx.createGain()
  maestro.gain.value = vol
  const compresor = ctx.createDynamicsCompressor()
  maestro.connect(compresor).connect(ctx.destination)
  // Un eco con cola, para que el acorde suene a sitio grande
  const eco = ctx.createDelay(1), vuelta = ctx.createGain(), tono = ctx.createBiquadFilter(), envio = ctx.createGain()
  eco.delayTime.value = 0.29; vuelta.gain.value = 0.4; tono.type = 'lowpass'; tono.frequency.value = 2600; envio.gain.value = 0.55
  envio.connect(eco); eco.connect(tono); tono.connect(vuelta).connect(eco); tono.connect(maestro)
  const conEco = ctx.createGain()
  conEco.connect(maestro); conEco.connect(envio)

  const nota = ({ tipo = 'sine', f, f2 = null, t = 0, dur = 0.3, vol: v = 0.2, ataque = 0.01, sube = false, desafina = 0, a = maestro }) => {
    const i = t0 + t, osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = tipo
    osc.frequency.setValueAtTime(f, i)
    osc.detune.value = desafina
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), i + dur)
    g.gain.setValueAtTime(0.0001, i)
    if (sube) { g.gain.exponentialRampToValueAtTime(v, i + dur); g.gain.linearRampToValueAtTime(0.0001, i + dur + 0.04) }
    else { g.gain.exponentialRampToValueAtTime(v, i + ataque); g.gain.exponentialRampToValueAtTime(0.0001, i + dur) }
    osc.connect(g).connect(a)
    osc.start(i); osc.stop(i + dur + 0.1)
  }
  const soplo = ({ t = 0, dur = 0.5, vol: v = 0.2, tipo = 'lowpass', f = 800, f2 = null, q = 0.7, sube = false, a = maestro }) => {
    const i = t0 + t, n = Math.floor(ctx.sampleRate * (dur + 0.1))
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), datos = buf.getChannelData(0)
    for (let k = 0; k < n; k++) datos[k] = Math.random() * 2 - 1
    const src = ctx.createBufferSource(), filtro = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = buf
    filtro.type = tipo; filtro.Q.value = q
    filtro.frequency.setValueAtTime(f, i)
    if (f2) filtro.frequency.exponentialRampToValueAtTime(f2, i + dur)
    g.gain.setValueAtTime(0.0001, i)
    if (sube) { g.gain.exponentialRampToValueAtTime(v, i + dur); g.gain.linearRampToValueAtTime(0.0001, i + dur + 0.04) }
    else { g.gain.exponentialRampToValueAtTime(v, i + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, i + dur) }
    src.connect(filtro).connect(g).connect(a)
    src.start(i); src.stop(i + dur + 0.1)
  }

  const acorde = (t, fuerza) => {
    ;[RE3, LA3, RE4, FA4, LA4, RE5].forEach((f, k) => {
      nota({ tipo: 'sawtooth', f, t, dur: 2.8, vol: 0.05 * fuerza, ataque: 0.05, desafina: -7, a: conEco })
      nota({ tipo: 'triangle', f, t: t + 0.01 * k, dur: 3, vol: 0.07 * fuerza, ataque: 0.05, desafina: 6, a: conEco })
    })
    nota({ f: RE2, t, dur: 2.8, vol: 0.3 * fuerza, ataque: 0.03 })
    // El arpegio que sube y la respuesta de dos notas
    ;[RE5, FA5, LA5, RE5 * 2, FA5 * 2, LA5 * 2, RE5 * 4].forEach((f, k) => {
      nota({ f, t: t + 0.22 + k * 0.085, dur: 0.75, vol: 0.085 * fuerza, a: conEco })
      nota({ tipo: 'triangle', f: f * 2, t: t + 0.22 + k * 0.085, dur: 0.3, vol: 0.02 * fuerza, a: conEco })
    })
    nota({ tipo: 'triangle', f: LA5, t: t + 1.15, dur: 0.4, vol: 0.1 * fuerza, a: conEco })
    nota({ tipo: 'triangle', f: RE5 * 2, t: t + 1.38, dur: 1.5, vol: 0.11 * fuerza, ataque: 0.02, a: conEco })
    soplo({ t: t + 0.2, dur: 1.6, vol: 0.035 * fuerza, tipo: 'bandpass', f: 7000, q: 2, a: conEco })
  }

  if (suave) { acorde(0.05, 0.6); return }

  // La carga: latidos cada vez más juntos, dos sierras que suben y el viento que se cierra
  ;[0, 0.36, 0.64, 0.84, 0.95].forEach((u, k) => nota({ f: 72, f2: 36, t: u * carga, dur: 0.24, vol: 0.42 + k * 0.06, ataque: 0.006 }))
  nota({ tipo: 'sawtooth', f: 55, f2: 220, dur: carga, vol: 0.1, sube: true })
  nota({ tipo: 'sawtooth', f: 55.6, f2: 331, dur: carga, vol: 0.07, sube: true })
  soplo({ dur: carga, vol: 0.24, tipo: 'bandpass', f: 350, f2: 5200, q: 1.3, sube: true })
  for (let k = 0; k < 11; k++) nota({ f: 880 * 2 ** (k / 6), t: carga * (1 - (1 - k / 11) ** 1.7), dur: 0.16, vol: 0.03 + k * 0.004, a: conEco })

  // El estallido: golpe grave, tierra y platillo
  nota({ f: 130, f2: 27, t: carga, dur: 1.5, vol: 0.95, ataque: 0.004 })
  nota({ tipo: 'triangle', f: 64, f2: 30, t: carga, dur: 1.1, vol: 0.5, ataque: 0.004 })
  soplo({ t: carga, dur: 1, vol: 0.7, f: 520, f2: 120 })
  soplo({ t: carga, dur: 2, vol: 0.14, tipo: 'highpass', f: 4200, a: conEco })
  acorde(carga + 0.07, 1)
}

/** Suena la revelación. `carga` → segundos hasta el estallido; `suave` → solo el acorde (menos animaciones) */
export function sonarRevelacion(carga, suave = false) {
  try {
    const vol = volumenActual()
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx || vol <= 0) return
    const ctx = new Ctx()
    let hecho = false
    const tocar = () => {
      if (hecho) return
      hecho = true
      programar(ctx, vol, carga, suave)
      setTimeout(() => ctx.close().catch(() => {}), 9000)
    }
    // Sin un toque previo en la página el navegador no deja sonar: se calla, en vez de sonar tarde
    if (ctx.state === 'running') tocar()
    else {
      ctx.resume().then(() => { if (ctx.state === 'running') tocar() }).catch(() => {})
      setTimeout(() => { if (!hecho) { hecho = true; ctx.close().catch(() => {}) } }, 350)
    }
  } catch { /* sin sonido */ }
}
