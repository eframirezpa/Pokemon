// El mapa con su cuadrícula y sus tokens. Se mueve con zoom y arrastre; un
// token propio se arrastra a otra casilla, o se toca y luego se toca el
// destino (que es como se juega en el celular).
import { useRef, useState } from 'react'
import { anclaDePunto, celdaDePunto, esquinaDeCelda, ocupante, rectDeCeldas, seSolapan } from '../../lib/mapa'
import { claveCampo, clavePersonaje, clavePokemon } from '../../lib/efectos'
import { useVistaMapa } from './useVistaMapa'
import { CapaCasillas, CapaIconos, Cuadricula, Figuras, Regla, RetratoFicha } from './piezas'
import { urlImagen } from './utiles'

const UMBRAL = 6

// La clave con la que el resto de la sala nombra a cada figura (lib/efectos.js):
// por ella se miden en pantalla el origen y el destino de un ataque
const figDe = (f) => (f.tipo === 'campo' ? claveCampo(f.ref) : f.tipo === 'pokemon' ? clavePokemon(f.ref) : clavePersonaje(f.ref))

function Token({ ficha, cal, k, pin = false, seleccionado, arrastrando, punto, golpeado, tamNombre, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onDoubleClick }) {
  // Una criatura grande ocupa de verdad sus casillas: 2×2, 3×3 o 4×4
  const lado = cal.celda * ficha.lado
  const pos = arrastrando && punto
    ? { x: punto.x - lado / 2, y: punto.y - lado / 2 }
    : esquinaDeCelda(cal, ficha.token.col, ficha.token.fila)
  return (
    // data-throw-target: la pokébola lanzada vuela hasta aquí (hooks/useCaptura.js)
    <div data-token={ficha.clave} data-fig={figDe(ficha)} data-throw-target={ficha.tipo === 'campo' ? ficha.ref : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onDoubleClick={onDoubleClick}
      className={`absolute ${ficha.mia ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      style={{
        left: pos.x, top: pos.y, width: lado, height: lado, zIndex: arrastrando ? 30 : seleccionado ? 20 : 10, containerType: 'inline-size',
        transition: arrastrando ? 'none' : 'left 180ms ease-out, top 180ms ease-out',
      }}>
      <RetratoFicha ficha={ficha} resaltado={seleccionado} golpeado={golpeado} />
      {/* El pin de «este es tuyo»: mide lo mismo en pantalla a cualquier zoom */}
      {pin && (
        <svg aria-hidden viewBox="0 0 24 30" className="mapa-pin absolute left-1/2 bottom-full pointer-events-none"
          style={{ width: 22 / k, height: 27.5 / k, marginLeft: -11 / k, marginBottom: 1 / k, filter: `drop-shadow(0 ${1 / k}px ${2 / k}px rgba(0,0,0,.6))` }}>
          <path d="M12 29C12 29 22 18.5 22 11A10 10 0 0 0 2 11C2 18.5 12 29 12 29Z" fill="#C77DFF" stroke="#fff" strokeWidth="2" />
          <circle cx="12" cy="11" r="3.6" fill="#fff" />
        </svg>
      )}
      {/* El nombre, siempre a la vista. Mide lo mismo en pantalla a cualquier zoom. */}
      <span className="absolute left-1/2 top-full pointer-events-none whitespace-nowrap overflow-hidden text-ellipsis rounded-md bg-black/75 text-white font-semibold leading-tight"
        style={{ transform: 'translateX(-50%)', fontSize: tamNombre / k, padding: `${1 / k}px ${5 / k}px`, marginTop: 1 / k, maxWidth: (tamNombre * 11) / k }}>
        {ficha.nombre}
      </span>
    </div>
  )
}

/**
 * `golpeados` → claves de figura (lib/efectos.js) que se sacuden; `tamNombre` → px en pantalla del nombre.
 * Sin fichas propias (`mia`) queda de solo mirar: zoom y arrastre del mapa.
 *
 * Etapa 3:
 *   niebla      → undefined: sin niebla. Si no, los bits de lo revelado (null = todo tapado)
 *   velo        → 'total' (jugador y espectador: no se ve nada debajo) o 'parcial' (el DM la ve traslúcida)
 *   zonas       → bits de las casillas prohibidas (solo el DM las recibe)
 *   reglasDe    → (ficha) => null (libre) o { veto(col, fila) → texto si no puede ponerse ahí, alcance → bits de las
 *                 casillas a las que llega este turno (se iluminan mientras se mueve) }
 *   regla       → { a, b } casillas: la medida que se está tomando, para todas las pantallas
 *   muroTenue   → los muros casi no se ven (jugador y espectador), salvo los de `reglas.muroCerca`
 *   sinCasillas → jugador y espectador: sin cuadrícula y con las zonas difuminadas, para que no se cuenten casillas
 *   revelando   → el mapa entra con el empujón de la revelación (Revelacion.jsx)
 *   herramienta → el DM pinta en vez de mover: { tipo: 'rect', color, onRect(rect) } o
 *                 { tipo: 'regla', onRegla({ a, b } | null) }. Con Mayús el arrastre mueve el mapa.
 */
export default function VistaMapa({ mapa, fichas, seleccion = null, onSeleccion = () => {}, onMover = () => {}, onOcupada, onVer = null, cuadricula = true, golpeados = null, tamNombre = 11, niebla, velo = 'total', zonas = null, reglasDe = null, regla = null, herramienta = null, pinPropias = false, area = null, onApuntar = null, dificil = null, muro = null, muroTenue = false, sinCasillas = false, revelando = false, figuras = null, children, controles }) {
  const [sobre, setSobre] = useState(null)       // esquina a la que iría lo que se mueve
  const [arrastre, setArrastre] = useState(null) // { clave, punto } mientras se arrastra un token
  const inicio = useRef(null)
  const [trazo, setTrazo] = useState(null)       // { a, b } casillas mientras el DM pinta o mide
  const trazando = useRef(null)
  const enMapa = fichas.filter(f => f.token)
  const tokens = enMapa.map(f => ({ tipo: f.tipo, ref: f.ref, col: f.token.col, fila: f.token.fila, lado: f.lado }))
  const elegida = seleccion ? fichas.find(f => f.clave === seleccion && f.mia) : null
  const propia = enMapa.find(f => f.mia && f.tipo === 'personaje') || enMapa.find(f => f.mia) || null

  /** Lleva una ficha a donde apunta `p` (píxeles de la imagen): queda centrada ahí, entera dentro del mapa */
  const llevar = (ficha, p) => {
    const celda = p ? anclaDePunto(mapa, p.x, p.y, ficha.lado) : null
    if (!celda) return
    if (ficha.token && ficha.token.col === celda.col && ficha.token.fila === celda.fila) return
    if (ocupante(tokens, celda.col, celda.fila, ficha.clave, ficha.lado)) { onOcupada?.(); return }
    const veto = reglasDe?.(ficha)?.veto?.(celda.col, celda.fila)
    if (veto) { onOcupada?.(veto); return }
    onMover(ficha, celda.col, celda.fila)
  }
  const centroDe = (f) => {
    const e = esquinaDeCelda(mapa, f.token.col, f.token.fila)
    return { x: e.x + (mapa.celda * f.lado) / 2, y: e.y + (mapa.celda * f.lado) / 2 }
  }

  const { ref, v, zoom, verTodo, puntoDe, gestos: gestosVista } = useVistaMapa({
    clave: mapa.id, ancho: mapa.ancho, alto: mapa.alto, celda: mapa.celda,
    // En el celular se abre cerca de lo propio, no con el mapa entero en miniatura
    foco: propia ? centroDe(propia) : null,
    // Toque en el mapa con algo elegido: va a esa casilla
    // o, sin nada elegido, tocar a alguien que no es tuyo lo muestra en grande
    onToque: (p) => {
      const celda = celdaDePunto(mapa, p.x, p.y)
      if (!celda) return
      if (herramienta) return
      // Apuntando un ataque de área: el toque dice hacia dónde va
      if (onApuntar) { onApuntar(celda); return }
      if (elegida) { llevar(elegida, p); onSeleccion(null); return }
      const quien = enMapa.find(f => seSolapan(celda, { ...f.token, lado: f.lado }))
      if (quien && !quien.mia) onVer?.(quien)
    },
  })
  const k = v?.k || 1

  // ── Arrastrar un token propio ──
  const alPulsar = (ficha) => (e) => {
    // Con una herramienta en la mano el DM pinta también por encima de los tokens
    if ((herramienta && !e.shiftKey) || onApuntar) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // Lo ajeno no se arrastra: el toque sigue al mapa, que lo muestra en grande
    // (o avisa de que la casilla está ocupada si hay algo elegido)
    if (!ficha.mia || (elegida && elegida.clave !== ficha.clave)) return
    e.stopPropagation()   // que no empiece a arrastrarse el mapa
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* puntero ya soltado */ }
    inicio.current = { id: e.pointerId, clave: ficha.clave, x: e.clientX, y: e.clientY, movido: false }
  }
  const alMover = (e) => {
    const i = inicio.current
    if (!i || i.id !== e.pointerId) return
    e.stopPropagation()
    if (!i.movido && Math.hypot(e.clientX - i.x, e.clientY - i.y) < UMBRAL) return
    i.movido = true
    const punto = puntoDe(e)
    if (!punto) return
    setArrastre({ clave: i.clave, punto })
    setSobre(anclaDePunto(mapa, punto.x, punto.y, fichas.find(f => f.clave === i.clave)?.lado || 1))
  }
  const alSoltar = (ficha, cuenta) => (e) => {
    const i = inicio.current
    if (!i || i.id !== e.pointerId) return
    e.stopPropagation()
    inicio.current = null
    setArrastre(null); setSobre(null)
    if (!cuenta) return
    if (i.movido) {
      const p = puntoDe(e)
      if (p) llevar(ficha, p)
      onSeleccion(null)
    } else onSeleccion(seleccion === ficha.clave ? null : ficha.clave)
  }

  // Con algo elegido, el ratón va marcando a qué casilla iría
  // Con una herramienta, el arrastre pinta un rectángulo de casillas o mide
  // (Mayús lo deja en lo de siempre: mover el mapa)
  const celdaDe = (e) => { const p = puntoDe(e); return p ? celdaDePunto(mapa, p.x, p.y) : null }
  const gestos = {
    ...gestosVista,
    onPointerDown: (e) => {
      const celda = herramienta && !e.shiftKey && !(e.pointerType === 'mouse' && e.button !== 0) ? celdaDe(e) : null
      if (!celda) { gestosVista.onPointerDown(e); return }
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* puntero ya soltado */ }
      trazando.current = { id: e.pointerId, a: celda, b: celda }
      setTrazo({ a: celda, b: celda })
      if (herramienta.tipo === 'regla') herramienta.onRegla?.({ a: celda, b: celda })
    },
    onPointerUp: (e) => {
      const t = trazando.current
      if (!t || t.id !== e.pointerId) { gestosVista.onPointerUp(e); return }
      trazando.current = null; setTrazo(null)
      if (herramienta?.tipo === 'regla') herramienta.onRegla?.(null)
      else herramienta?.onRect?.(rectDeCeldas(t.a, t.b))
    },
    onPointerCancel: (e) => {
      const t = trazando.current
      if (!t || t.id !== e.pointerId) { gestosVista.onPointerCancel(e); return }
      trazando.current = null; setTrazo(null)
      if (herramienta?.tipo === 'regla') herramienta.onRegla?.(null)
    },
    onPointerMove: (e) => {
      const t = trazando.current
      if (t && t.id === e.pointerId) {
        const celda = celdaDe(e)
        if (!celda || (celda.col === t.b.col && celda.fila === t.b.fila)) return
        t.b = celda
        setTrazo({ a: t.a, b: celda })
        if (herramienta?.tipo === 'regla') herramienta.onRegla?.({ a: t.a, b: celda })
        return
      }
      gestosVista.onPointerMove(e)
      if (onApuntar && e.pointerType === 'mouse' && e.buttons === 0) { const celda = celdaDe(e); if (celda) onApuntar(celda) }
      if (elegida && e.pointerType === 'mouse' && !arrastre) {
        const p = puntoDe(e)
        setSobre(p ? anclaDePunto(mapa, p.x, p.y, elegida.lado) : null)
      }
    },
    onPointerLeave: () => { if (!arrastre) setSobre(null) },
  }

  const quienMueve = arrastre ? fichas.find(f => f.clave === arrastre.clave) : elegida
  // Las reglas de quien se está moviendo: hasta dónde llega y dónde no puede ponerse
  const reglas = quienMueve ? reglasDe?.(quienMueve) ?? null : null
  const marca = sobre && quienMueve
    ? { ...esquinaDeCelda(mapa, sobre.col, sobre.fila), lado: mapa.celda * quienMueve.lado, libre: !ocupante(tokens, sobre.col, sobre.fila, quienMueve.clave, quienMueve.lado) && !reglas?.veto?.(sobre.col, sobre.fila) }
    : null

  const rectTrazo = trazo && herramienta?.tipo === 'rect' ? rectDeCeldas(trazo.a, trazo.b) : null
  const medida = trazo && herramienta?.tipo === 'regla' ? trazo : regla

  return (
    <div className="relative w-full h-full overflow-hidden rounded-xl bg-[#08080B] border border-separador">
      <div ref={ref} {...gestos}
        className={`absolute inset-0 touch-none select-none ${revelando ? 'mapa-revelando' : ''} ${elegida || herramienta || onApuntar ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}>
        {v && (
          <div className="absolute left-0 top-0 origin-top-left will-change-transform"
            style={{ width: mapa.ancho, height: mapa.alto, transform: `translate(${v.x}px, ${v.y}px) scale(${v.k})` }}>
            <img src={urlImagen(mapa.imagen)} alt={mapa.nombre} width={mapa.ancho} height={mapa.alto} draggable={false}
              className="block max-w-none pointer-events-none" />
            {cuadricula && !sinCasillas && <Cuadricula cal={mapa} k={k} />}
            {/* Terreno difícil: cuesta el doble; lo ven todos */}
            {dificil && <CapaCasillas cal={mapa} bits={dificil} rgba={[160, 110, 40, sinCasillas ? 150 : 110]} suave={sinCasillas} />}
            {dificil && <CapaIconos cal={mapa} bits={dificil} dibujo="rocas" suelto={sinCasillas} />}
            {/* Muros: no se pasa ni se ve a través */}
            {/* Al jugador casi no se le notan (5 %): salen enteros solo los que caen en lo que puede moverse ahora */}
            {muro && (
              <div className="absolute left-0 top-0 pointer-events-none" style={{ width: mapa.ancho, height: mapa.alto, opacity: muroTenue ? 0.05 : 1 }}>
                <CapaCasillas cal={mapa} bits={muro} rgba={[62, 62, 72, 235]} suave={sinCasillas} />
                <CapaIconos cal={mapa} bits={muro} dibujo={sinCasillas ? 'penasco' : 'muro'} suelto={sinCasillas} />
              </div>
            )}
            {muroTenue && reglas?.muroCerca && <CapaCasillas cal={mapa} bits={reglas.muroCerca} rgba={[62, 62, 72, 245]} suave={sinCasillas} />}
            {muroTenue && reglas?.muroCerca && <CapaIconos cal={mapa} bits={reglas.muroCerca} dibujo={sinCasillas ? 'penasco' : 'muro'} suelto={sinCasillas} />}
            {/* Lo que el DM pintó: debajo de la niebla, que lo tapa */}
            <Figuras cal={mapa} figuras={figuras} k={k} />
            {zonas && <CapaCasillas cal={mapa} bits={zonas} rgba={[255, 69, 58, 105]} />}
            {/* La niebla va debajo de los tokens: el propio se ve aunque esté en lo tapado */}
            {niebla !== undefined && <CapaCasillas cal={mapa} bits={niebla} vacias borde suave={sinCasillas} rgba={velo === 'total' ? [8, 8, 11, 255] : [8, 8, 11, 150]} />}
            {/* Hasta dónde llega este turno quien se está moviendo */}
            {reglas?.alcance && <CapaCasillas cal={mapa} bits={reglas.alcance} rgba={[199, 125, 255, sinCasillas ? 120 : 95]} suave={sinCasillas} />}
            {/* El área de un ataque que se está apuntando */}
            {area && <CapaCasillas cal={mapa} bits={area} rgba={[255, 159, 10, sinCasillas ? 145 : 120]} suave={sinCasillas} />}
            {rectTrazo && (
              <div className="absolute pointer-events-none"
                style={{
                  ...(({ x, y }) => ({ left: x, top: y }))(esquinaDeCelda(mapa, rectTrazo.col, rectTrazo.fila)),
                  width: rectTrazo.ancho * mapa.celda, height: rectTrazo.alto * mapa.celda,
                  background: `${herramienta.color}44`, outline: `${2 / k}px solid ${herramienta.color}`, zIndex: 35,
                }} />
            )}
            {marca && (
              <div className="absolute pointer-events-none"
                style={{
                  left: marca.x, top: marca.y, width: marca.lado, height: marca.lado,
                  background: marca.libre ? 'rgba(127,0,178,.35)' : 'rgba(255,69,58,.35)',
                  outline: `${2 / k}px solid ${marca.libre ? '#C77DFF' : '#FF453A'}`,
                  // Redonda, como la ficha: un cuadrado dibujaría la casilla
                  borderRadius: sinCasillas ? '50%' : 0,
                }} />
            )}
            {enMapa.map(f => (
              <Token key={f.clave} ficha={f} cal={mapa} k={k} tamNombre={tamNombre} pin={pinPropias && f.mia} golpeado={!!golpeados?.has(figDe(f))}
                seleccionado={seleccion === f.clave} arrastrando={arrastre?.clave === f.clave} punto={arrastre?.punto}
                onPointerDown={alPulsar(f)} onPointerMove={alMover} onPointerUp={alSoltar(f, true)} onPointerCancel={alSoltar(f, false)}
                // Doble clic: cualquiera en grande, también lo propio (que con un toque se elige para mover)
                onDoubleClick={onVer && !herramienta && !onApuntar ? () => { onSeleccion(null); onVer(f) } : undefined} />
            ))}
            {medida && <Regla cal={mapa} a={medida.a} b={medida.b} k={k} />}
          </div>
        )}
      </div>
      {controles?.({ zoom, verTodo })}
      {children}
    </div>
  )
}
