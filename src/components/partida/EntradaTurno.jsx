import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import EntrenadorGorra from './EntrenadorGorra'
import EntrenadorNordico from './EntrenadorNordico'
import { POKEBALL_SPRITE } from '../../lib/partidaShared'
import { sinMovimiento } from '../../lib/preferencias'
import { ladoTalla } from '../../lib/tallas'

// Copos de Snow: [posición %, segundos de caída, desfase, tamaño]
const COPOS = [[8, 2.6, 0.2, 4], [24, 3.2, 1.5, 3], [41, 2.3, 0.9, 5], [57, 3.5, 2.2, 3], [72, 2.8, 0.5, 4], [88, 3.1, 1.8, 3], [33, 3.8, 2.9, 2], [65, 2.5, 1.2, 2]]

const SUAVE = 'cubic-bezier(.32,.72,0,1)'
const pieza = (raiz, n) => raiz?.querySelector(`[data-e="${n}"]`)
// Todo se programa de una vez y con 'backwards': al acabar (o al cancelar) cada
// pieza queda en su sitio de reposo, sin estados a medias
const animar = (raiz, n, cuadros, ms, retraso = 0, extra = {}) =>
  pieza(raiz, n)?.animate(cuadros, { duration: ms, delay: retraso, easing: SUAVE, fill: 'backwards', ...extra })

const entrar = (raiz, desdeX) => {
  animar(raiz, 'ovalo', [{ transform: 'scaleX(.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], 350)
  animar(raiz, 'entrenador', [{ transform: `translateX(${-desdeX}px)` }, { transform: 'translateX(8px)', offset: 0.85 }, { transform: 'none' }], 650)
  if (!pieza(raiz, 'pokemon')) return
  animar(raiz, 'brazo', [{ transform: 'rotate(0)' }, { transform: 'rotate(-70deg)', offset: 0.22 }, { transform: 'rotate(45deg)', offset: 0.5 },
    { transform: 'rotate(30deg)', offset: 0.75 }, { transform: 'rotate(0)' }], 1000, 650)
  animar(raiz, 'bola', [{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(36px,-34px) rotate(260deg)', opacity: 1, offset: 0.45 },
    { transform: 'translate(60px,92px) rotate(540deg)', opacity: 1 }], 430, 990, { easing: 'linear', fill: 'none' })
  animar(raiz, 'luz', [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.5)', opacity: 0 }], 620, 1410)
  animar(raiz, 'pokemon', [{ transform: 'translateY(-14px) scale(.15)', opacity: 0 }, { opacity: 1, offset: 0.1 },
    { transform: 'translateY(-30px) scale(1)', offset: 0.55 }, { transform: 'scale(1.06,.9)', offset: 0.82 }, { transform: 'none' }], 620, 1580)
}

// El nórdico entra a zancadas levantando nieve, adelanta el brazo y su Pokémon
// brota del suelo entre escarcha: sin pokébola
const entrarNordico = (raiz, desdeX) => {
  animar(raiz, 'ovalo', [{ transform: 'scaleX(.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], 350)
  const paso = (k) => ({ transform: `translate(${-desdeX * (1 - k)}px, ${k * 5 % 1 < 0.5 ? -5 : 0}px)`, offset: k })
  animar(raiz, 'entrenador', [...[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map(paso), { transform: 'none' }], 1100, 0, { easing: 'linear' })
  for (const [n, t] of [['polvo1', 950], ['polvo2', 1080]]) {
    animar(raiz, n, [{ transform: 'scale(.3)', opacity: 0.85 }, { transform: 'translateY(-10px) scale(1.7)', opacity: 0 }], 520, t, { fill: 'none' })
  }
  if (!pieza(raiz, 'pokemon')) return
  animar(raiz, 'brazo', [{ transform: 'rotate(0)' }, { transform: 'rotate(-78deg)', offset: 0.35 }, { transform: 'rotate(-78deg)', offset: 0.75 }, { transform: 'rotate(0)' }], 1100, 1150)
  animar(raiz, 'luz', [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.6)', opacity: 0 }], 700, 1450)
  animar(raiz, 'pokemon', [{ transform: 'translateY(30%) scaleY(.05)', opacity: 0, filter: 'brightness(2.2) saturate(.3)' }, { opacity: 1, offset: 0.15 },
    { transform: 'translateY(-8%) scaleY(1.08)', filter: 'brightness(1.5) saturate(.6)', offset: 0.6 }, { transform: 'none', filter: 'none' }], 700, 1650)
}

const salir = (raiz, hastaX) => {
  const conPk = !!pieza(raiz, 'pokemon')
  const t = conPk ? 300 : 0
  const fin = { fill: 'both' }
  animar(raiz, 'luz', [{ transform: 'scale(1.2)', opacity: conPk ? 0.9 : 0 }, { transform: 'scale(.2)', opacity: 0 }], 380)
  animar(raiz, 'pokemon', [{ transform: 'none', opacity: 1 }, { transform: 'translate(-60px,-20px) scale(.1)', opacity: 0 }], 330, 0, fin)
  animar(raiz, 'ovalo', [{ transform: 'none', opacity: 1 }, { transform: 'scaleX(.1)', opacity: 0 }], 420, t, fin)
  animar(raiz, 'entrenador', [{ transform: 'none' }, { transform: `translateX(${-hastaX}px)` }], 420, t, { ...fin, easing: 'ease-in' })
  return t + 430
}

/**
 * Quien tiene el turno, de pie en su óvalo: entra caminando, lanza su pokébola
 * y sale su Pokémon; al acabar el turno se retiran. Al cargar la sala a mitad
 * de turno, o con "Menos animaciones", aparecen ya colocados. No captura clics.
 *
 *   actor — lib/actorTurno.js (null sin combate)
 *   lugar — { izquierda, arriba, escala } dentro del campo
 */
export default function EntradaTurno({ actor, lugar }) {
  const [mostrado, setMostrado] = useState(actor)
  const raiz = useRef(null)
  const ultimo = useRef({ actor, clave: actor?.clave ?? null, saliendo: null, entro: actor?.clave ?? null, x: 0 })
  const clave = actor?.clave ?? null
  useEffect(() => {
    ultimo.current.actor = actor
    ultimo.current.x = lugar.izquierda / lugar.escala + 170
  })

  useEffect(() => {
    const u = ultimo.current
    if (u.clave === clave) return
    u.clave = clave
    // Ya se está retirando el anterior: al terminar entrará el que toque entonces
    if (u.saliendo) return
    const cambiar = () => { u.saliendo = null; setMostrado(u.actor) }
    const el = raiz.current
    el?.getAnimations({ subtree: true }).forEach(a => a.cancel())
    if (!el || sinMovimiento()) { cambiar(); return }
    u.saliendo = setTimeout(cambiar, salir(el, u.x))
  }, [clave])
  useEffect(() => {
    const u = ultimo.current
    return () => { clearTimeout(u.saliendo); u.saliendo = null }
  }, [])

  const claveMostrada = mostrado?.clave ?? null
  useLayoutEffect(() => {
    const u = ultimo.current
    if (u.entro === claveMostrada) return
    u.entro = claveMostrada
    if (!claveMostrada) return
    if (!sinMovimiento()) (mostrado.estilo === 'nordico' ? entrarNordico : entrar)(raiz.current, lugar.izquierda / lugar.escala + 170)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar otro; recolocarse no repite la entrada
  }, [claveMostrada])

  if (!mostrado) return null
  // Durante su turno se pinta lo último (cambió de Pokémon, se reveló…)
  const a = actor && actor.clave === mostrado.clave ? actor : mostrado
  const lado = a.pokemon ? Math.max(84, Math.min(132, ladoTalla(108, a.pokemon.talla))) : 0
  return (
    <div key={mostrado.clave} ref={raiz} data-entrada-turno aria-hidden className="absolute z-[8] pointer-events-none select-none"
      style={{ left: lugar.izquierda, top: lugar.arriba, width: 260, height: 210, transformOrigin: '0 0', transform: `scale(${lugar.escala})` }}>
      <div data-e="ovalo" className="absolute left-0 bottom-0 w-[260px] h-[54px] rounded-[50%] bg-[#2a2436] border-2 border-[#a64fd6]"
        style={{ boxShadow: '0 0 18px #7f00b277, inset 0 0 22px #7f00b255' }} />
      <div data-e="entrenador" className="absolute left-[-2px] bottom-5 w-[150px] h-[184px]">
        {a.estilo === 'nordico'
          ? <EntrenadorNordico className="w-full h-full" />
          : <EntrenadorGorra color={a.color} avatar={a.avatar} inicial={a.inicial} incognito={a.incognito} className="w-full h-full" />}
        {a.estilo === 'nordico' && [1, 2].map(n => (
          <span key={n} data-e={`polvo${n}`} className="absolute bottom-0 w-9 h-5 rounded-[50%] bg-white/80 blur-[2px] opacity-0" style={{ left: n === 1 ? 14 : 78 }} />
        ))}
      </div>
      {a.pokemon && (
        <div data-e="pokemon" key={a.pokemon.clave} className="absolute bottom-5" style={{ left: 186 - lado / 2, width: lado, height: lado, transformOrigin: '50% 90%' }}>
          <span className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-4/5 h-3 rounded-[50%] bg-black/50" />
          <img src={a.pokemon.sprite} alt="" draggable={false} className="relative w-full h-full object-contain"
            style={{ filter: a.pokemon.oculto ? 'drop-shadow(0 0 3px #d9a1ff)' : a.pokemon.hielo ? 'drop-shadow(0 0 7px rgba(170,225,255,.75))' : 'drop-shadow(0 6px 6px rgba(0,0,0,.5))' }}
            onError={e => { e.target.style.opacity = '0' }} />
          {/* Snow: le nieva encima mientras está en el campo */}
          {a.pokemon.hielo && (
            <span className="absolute -inset-x-3 -top-6 bottom-0 overflow-hidden">
              {COPOS.map(([x, t, r, px], i) => (
                <span key={i} className="copo-nieve absolute top-0 rounded-full bg-white"
                  style={{ left: `${x}%`, width: px, height: px, animationDuration: `${t}s`, animationDelay: `${-r}s` }} />
              ))}
            </span>
          )}
        </div>
      )}
      <div data-e="luz" className="absolute left-[126px] bottom-2 w-[120px] h-[120px] rounded-full opacity-0"
        style={{ background: a.pokemon?.hielo || a.estilo === 'nordico' ? 'radial-gradient(circle, #fff 0 24%, #9fdcff 48%, transparent 70%)' : 'radial-gradient(circle, #fff 0 22%, #d9a1ff 45%, transparent 70%)' }} />
      <img data-e="bola" src={POKEBALL_SPRITE} alt="" className="absolute left-[113px] top-[29px] w-[26px] h-[26px] object-contain opacity-0" />
    </div>
  )
}
