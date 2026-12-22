// El mapa con su cuadrícula y sus tokens. Se mueve con zoom y arrastre; un
// token propio se arrastra a otra casilla, o se toca y luego se toca el
// destino (que es como se juega en el celular).
import { useEffect, useRef, useState } from 'react'
import { anclaDePunto, casillasDeArea, celdaDePunto, dimensiones, esquinaDeCelda, ocupante, rectDeCeldas, seSolapan } from '../../lib/mapa'
import { claveCampo, clavePersonaje, clavePokemon, rondasRestantes } from '../../lib/efectos'
import { alMarcarMapa, MARCA_DE_TIPO } from '../../lib/marcasMapa'
import { sinMovimiento } from '../../lib/preferencias'
import { sonar } from '../../lib/sonidos'
import RafagaArea from './RafagaArea'
import NumerosFlotantes from '../NumerosFlotantes'
import { Hourglass } from 'lucide-react'
import { useVistaMapa } from './useVistaMapa'
import { CapaCasillas, CapaIconos, Cuadricula, Figuras, Regla, RetratoFicha } from './piezas'
import { TERRENOS_EXTRA, urlImagen } from './utiles'

const UMBRAL = 6
const MANTENER_MS = 500
const DURA_QUEMADURA = 9000
// Sonido propio de cada tipo de ataque (lib/sonidos.js); los demás, el golpe de siempre
const SONIDO_DE_TIPO = { Fire: 'fuego' }

// Azar repetible a partir de la semilla de la marca: cada una sale distinta, pero no cambia al repintarse
const azarDe = (semilla) => { let x = (semilla * 9301 + 49297) % 233280; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280 } }
const puntosDe = (semilla, n, radio = 30) => {
  const r = azarDe(semilla)
  return Array.from({ length: n }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radio; return { x: 50 + Math.cos(a) * d, y: 50 + Math.sin(a) * d, t: r() } })
}

/**
 * Lo que un ataque deja unos segundos en el terreno, según su tipo (lib/marcasMapa.js): quemadura, hielo, charco,
 * matas de hierba, veneno, chamusquina eléctrica, grietas o cascotes. Solo se ve: no cambia el terreno. Se va sola.
 * Sin degradados: las manchas llevan el borde deshecho por ruido y fundido con un desenfoque.
 */
function Marca({ id, tipo, x, y, r, semilla }) {
  const f = `url(#${id}f)`
  const manchas = (capas) => <g filter={f}>{capas.map(([radio, color, op], i) => <circle key={i} cx="50" cy="50" r={radio} fill={color} fillOpacity={op} />)}</g>
  let dibujo = null
  if (tipo === 'fuego') {
    dibujo = (
      <g filter={f}>
        <circle cx="50" cy="50" r="42" fill="#24120A" fillOpacity=".5" />
        <circle cx="50" cy="50" r="33" fill="#150A05" fillOpacity=".72" />
        <circle cx="50" cy="50" r="22" fill="#070403" fillOpacity=".88" />
        <g className="mapa-brasas">
          <circle cx="50" cy="50" r="17" fill="#FF6A1A" fillOpacity=".55" />
          <path d="M28 52l10-6 7 7 9-8 8 6 10-3M43 28l4 11-6 8M63 68l-5-9 7-6" fill="none" stroke="#FFC766" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </g>
    )
  } else if (tipo === 'runa') {
    // Psíquico: una runa dentro de un círculo, del color de las esferas del ataque (TYPE_COLORS.Psychic)
    dibujo = (
      <>
        {manchas([[40, '#F85888', 0.16], [28, '#F85888', 0.14]])}
        <g className="mapa-brasas" fill="none" stroke="#F85888" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="38" strokeWidth="2.6" />
          <circle cx="50" cy="50" r="32.5" strokeWidth="1" strokeOpacity=".75" />
          {/* Muescas entre los dos círculos */}
          {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, c = Math.cos(a), s = Math.sin(a); return <path key={i} d={`M${50 + c * 33.5} ${50 + s * 33.5}L${50 + c * 37} ${50 + s * 37}`} strokeWidth="1.4" /> })}
          {/* La runa: un ojo en un rombo, con su asta */}
          <path d="M50 24L68 50L50 76L32 50Z" strokeWidth="2.4" />
          <path d="M38 50q12-12 24 0q-12 12-24 0Z" strokeWidth="2" />
          <path d="M50 24v-4M50 76v4M32 50h-4M68 50h4" strokeWidth="2" />
        </g>
        <circle cx="50" cy="50" r="3.4" fill="#FFD3E0" />
        <g fill="none" stroke="#FFD3E0" strokeOpacity=".7" strokeLinecap="round">
          <circle cx="50" cy="50" r="38" strokeWidth=".8" />
          <path d="M50 24L68 50L50 76L32 50Z" strokeWidth=".8" />
        </g>
      </>
    )
  } else if (tipo === 'hielo') {
    // Piso congelado: placa clara con vetas y cristales
    dibujo = (
      <>
        {manchas([[42, '#9FD8F5', 0.4], [33, '#C9ECFC', 0.55], [22, '#F2FBFF', 0.6]])}
        <g fill="none" stroke="#FFFFFF" strokeOpacity=".85" strokeWidth="1.6" strokeLinecap="round">
          <path d="M50 26v48M29 38l42 24M29 62l42-24" />
          <path d="M50 34l-5-5M50 34l5-5M50 66l-5 5M50 66l5 5M36 42l-7 1M36 42l-2-7M64 58l7-1M64 58l2 7M36 58l-7-1M36 58l-2 7M64 42l7 1M64 42l2-7" strokeWidth="1.2" />
        </g>
        {puntosDe(semilla, 6, 34).map((q, i) => <path key={i} d={`M${q.x} ${q.y - 3}l1.2 1.8 1.8 1.2-1.8 1.2-1.2 1.8-1.2-1.8-1.8-1.2 1.8-1.2z`} fill="#FFFFFF" fillOpacity=".9" />)}
      </>
    )
  } else if (tipo === 'agua') {
    // Charco: agua oscura con brillos y ondas
    dibujo = (
      <>
        {manchas([[41, '#1B4F8F', 0.34], [32, '#2E7BD6', 0.42], [20, '#5AA9F0', 0.4]])}
        <g fill="none" stroke="#E3F4FF" strokeLinecap="round">
          <ellipse cx="50" cy="52" rx="24" ry="15" strokeOpacity=".45" strokeWidth="1.2" />
          <ellipse cx="50" cy="52" rx="13" ry="8" strokeOpacity=".6" strokeWidth="1.2" />
          <path d="M34 40q6-5 13-3M58 66q7 1 11-4" strokeOpacity=".85" strokeWidth="1.8" />
        </g>
        {puntosDe(semilla, 5, 40).map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={1.6 + q.t * 2} fill="#3F8FE0" fillOpacity=".55" />)}
      </>
    )
  } else if (tipo === 'hierba') {
    // Maticas: una sombra verde y varias matas con alguna flor
    dibujo = (
      <>
        {manchas([[38, '#1E4D1A', 0.3], [26, '#2F6B26', 0.3]])}
        {puntosDe(semilla, 11, 32).map((q, i) => (
          <g key={i} fill="none" strokeLinecap="round" strokeWidth="2">
            <path d={`M${q.x} ${q.y}q-4-7-2-13M${q.x} ${q.y}q0-9 1-15M${q.x} ${q.y}q4-6 6-11`} stroke={q.t > 0.5 ? '#6BCB4B' : '#3E9E3A'} />
            <path d={`M${q.x} ${q.y}q-6-3-8-8M${q.x} ${q.y}q6-2 9-7`} stroke="#2E7D32" strokeWidth="1.6" />
            {q.t > 0.72 && <circle cx={q.x + 1} cy={q.y - 16} r="2.2" fill={q.t > 0.86 ? '#FFE066' : '#FF9BD2'} stroke="none" />}
          </g>
        ))}
      </>
    )
  } else if (tipo === 'veneno') {
    // Charco tóxico con burbujas
    dibujo = (
      <>
        {manchas([[40, '#3B1052', 0.4], [30, '#7B1FA2', 0.5], [18, '#B455D6', 0.45]])}
        {puntosDe(semilla, 7, 26).map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={2 + q.t * 3} fill="#D9A6F0" fillOpacity=".5" stroke="#F1DAFB" strokeOpacity=".8" strokeWidth=".8" />)}
      </>
    )
  } else if (tipo === 'rayo') {
    // Chamusquina con chispas que se apagan
    dibujo = (
      <>
        {manchas([[36, '#2A2412', 0.35], [24, '#16130A', 0.6]])}
        <g className="mapa-brasas" fill="none" stroke="#FFE45C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 50l-9-7 3-5-10-8M50 50l11-4-2-7 9-6M50 50l-4 10 6 3-5 11M50 50l12 6-1 6 9 5M50 50l-13 5 1 5-9 5" />
          <circle cx="50" cy="50" r="6" fill="#FFF7C2" stroke="none" />
        </g>
      </>
    )
  } else if (tipo === 'tierra') {
    // Suelo agrietado
    dibujo = (
      <>
        {manchas([[38, '#3A2613', 0.3]])}
        <g fill="none" stroke="#1F1309" strokeOpacity=".85" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 50l-8-10-9-3-6-9M50 50l12-7 4-10 9-4M50 50l3 12-6 9 2 10M50 50l14 5 7 9 9 2M50 50l-14 4-5 9-10 3" strokeWidth="2.6" />
          <path d="M42 40l-2-9M62 43l8 3M53 62l8 5M36 54l-3-6M64 55l2-8" strokeWidth="1.4" />
        </g>
      </>
    )
  } else if (tipo === 'roca') {
    // Cascotes
    dibujo = (
      <>
        {manchas([[36, '#2B2622', 0.3]])}
        {puntosDe(semilla, 10, 30).map((q, i) => {
          const t = 3 + q.t * 5
          return <path key={i} d={`M${q.x - t} ${q.y + t * 0.5}l${t * 0.5}-${t}l${t}-${t * 0.2}l${t * 0.7} ${t * 0.9}l-${t * 0.6} ${t * 0.7}z`} fill={q.t > 0.5 ? '#9A8F84' : '#6F655C'} stroke="#2B2622" strokeWidth=".8" />
        })}
      </>
    )
  }
  if (!dibujo) return null
  return (
    <svg aria-hidden className="mapa-quemadura absolute pointer-events-none" viewBox="0 0 100 100"
      style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, animationDuration: `${DURA_QUEMADURA}ms` }}>
      <defs>
        <filter id={`${id}f`} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed={semilla} result="ruido" />
          <feDisplacementMap in="SourceGraphic" in2="ruido" scale="18" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      {dibujo}
    </svg>
  )
}

// La clave con la que el resto de la sala nombra a cada figura (lib/efectos.js):
// por ella se miden en pantalla el origen y el destino de un ataque
// El tinte de una zona que dura, por tipo del movimiento
const COLOR_ZONA = {
  Fire: [255, 120, 40], Water: [60, 150, 255], Ice: [150, 225, 255], Electric: [255, 214, 10], Grass: [80, 200, 90], Poison: [175, 90, 220],
  Ground: [200, 160, 90], Rock: [170, 150, 110], Psychic: [248, 88, 136], Fairy: [255, 150, 210], Ghost: [120, 90, 190], Dragon: [110, 90, 250],
  Dark: [90, 80, 100], Steel: [170, 185, 200], Flying: [150, 190, 250], Bug: [160, 200, 40], Fighting: [220, 80, 60], Normal: [200, 200, 190], otro: [199, 125, 255],
}
const figDe = (f) => (f.tipo === 'campo' ? claveCampo(f.ref) : f.tipo === 'pokemon' ? clavePokemon(f.ref) : clavePersonaje(f.ref))

function Token({ ficha, cal, k, efectos = null, ronda = null, pin = false, seleccionado, arrastrando, punto, golpeado, tamNombre, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onDoubleClick }) {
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
      {/* La vida que pierde o gana, flotando sobre la ficha (del mismo tamaño en pantalla a cualquier zoom).
          De lo del DM, al jugador solo una flecha: no delata cuánto fue. */}
      {ficha.vida && (
        <span className="absolute left-1/2 top-0 pointer-events-none" style={{ width: 0, height: 0, transform: `scale(${1 / k})`, zIndex: 40 }}>
          <span className="absolute block" style={{ left: -60, top: -34, width: 120, height: 70 }}>
            <NumerosFlotantes valor={ficha.vida.hp} mostrarNumero={ficha.tipo !== 'campo' || !!ficha.mia} />
          </span>
        </span>
      )}
      {/* Tiene encima algo con duración (Fire Spin, Growl…): el reloj y las rondas que le quedan al que menos. Se lee al abrir la ficha. */}
      {efectos?.length > 0 && (() => {
        const quedan = efectos.map(e => rondasRestantes(e, ronda)).filter(r => r != null)
        return (
          <span aria-hidden className="absolute grid place-items-center rounded-full pointer-events-none leading-none font-black text-[#E9D5FF]"
            style={{ left: '3%', top: '52%', minWidth: '34cqw', height: '34cqw', padding: '0 5cqw', transform: 'translate(-50%, -50%)', fontSize: '19cqw',
              background: 'rgba(58,42,85,.95)', boxShadow: '0 0 0 2.5cqw #B45CE6' }}>
            <span className="inline-flex items-center" style={{ gap: '2cqw' }}>
              <Hourglass style={{ width: '18cqw', height: '18cqw' }} strokeWidth={2.8} />
              {quedan.length > 0 && Math.min(...quedan)}
            </span>
          </span>
        )
      })()}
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
 *   terrenos    → { agua, peligro, cobertura, abismo }: bits de cada terreno especial (los ven todos)
 *   muroTenue   → los muros casi no se ven (jugador y espectador), salvo los de `reglas.muroCerca`
 *   sinCasillas → jugador y espectador: sin cuadrícula y con las zonas difuminadas, para que no se cuenten casillas
 *   revelando   → el mapa entra con el empujón de la revelación (Revelacion.jsx)
 *   herramienta → el DM pinta en vez de mover: { tipo: 'rect', color, onRect(rect) } o
 *                 { tipo: 'regla', onRegla({ a, b } | null) }. Con Mayús el arrastre mueve el mapa.
 */
export default function VistaMapa({ nubes = null, onQuitarNube = null, areaFx = null, mapa, fichas, seleccion = null, onSeleccion = () => {}, onMover = () => {}, onOcupada, onVer = null, cuadricula = true, golpeados = null, tamNombre = 11, niebla, velo = 'total', zonas = null, reglasDe = null, regla = null, herramienta = null, pinPropias = false, area = null, onApuntar = null, dificil = null, muro = null, terrenos = null, muroTenue = false, sinCasillas = false, revelando = false, figuras = null, efectosPorClave = null, ronda = null, onMantener = null, children, controles }) {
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
    const i = { id: e.pointerId, clave: ficha.clave, x: e.clientX, y: e.clientY, movido: false, largo: false, reloj: null }
    inicio.current = i
    // Dejarlo presionado sin moverlo (medio segundo): `onMantener` (el jugador abre su panel de combate)
    if (onMantener) i.reloj = setTimeout(() => {
      if (inicio.current !== i || i.movido) return
      i.largo = true
      setArrastre(null); setSobre(null)
      onSeleccion(null)
      onMantener(ficha)
    }, MANTENER_MS)
  }
  const alMover = (e) => {
    const i = inicio.current
    if (!i || i.id !== e.pointerId) return
    e.stopPropagation()
    if (i.largo) return
    if (!i.movido && Math.hypot(e.clientX - i.x, e.clientY - i.y) < UMBRAL) return
    i.movido = true
    clearTimeout(i.reloj)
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
    clearTimeout(i.reloj)
    setArrastre(null); setSobre(null)
    // Ya se abrió el panel al dejarlo presionado: soltar no lo elige ni lo mueve
    if (!cuenta || i.largo) return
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
      if (onApuntar && e.pointerType === 'mouse' && e.buttons === 0) { const celda = celdaDe(e); if (celda) onApuntar(celda, true) }
      if (elegida && e.pointerType === 'mouse' && !arrastre) {
        const p = puntoDe(e)
        setSobre(p ? anclaDePunto(mapa, p.x, p.y, elegida.lado) : null)
      }
    },
    onPointerLeave: () => { if (!arrastre) setSobre(null) },
  }

  // Marcas que dejan los ataques sobre el terreno (lib/marcasMapa.js): se quedan donde estaba el golpeado
  const [marcas, setMarcas] = useState([])   // [{ id, x, y, r }]
  const enMapaRef = useRef(enMapa)
  useEffect(() => { enMapaRef.current = enMapa })
  useEffect(() => {
    const relojes = new Set()
    const baja = alMarcarMapa((m) => {
      const f = m?.tipo ? enMapaRef.current.find(x => figDe(x) === m.clave) : null
      if (!f) return
      const e = esquinaDeCelda(mapa, f.token.col, f.token.fila), medio = (mapa.celda * f.lado) / 2
      const marca = { tipo: m.tipo, id: `quema${Date.now()}${Math.random().toString(36).slice(2, 6)}`, x: e.x + medio, y: e.y + medio, r: medio * 3.2, semilla: Math.floor(Math.random() * 90) + 1 }
      setMarcas(l => [...l.slice(-7), marca])
      const t = setTimeout(() => { relojes.delete(t); setMarcas(l => l.filter(x => x.id !== marca.id)) }, DURA_QUEMADURA)
      relojes.add(t)
    })
    return () => { baja(); relojes.forEach(clearTimeout) }
  }, [mapa])

  // Remate de un ataque de área (useMapaSala › rematarArea): tiros repartidos por el área —más cuanto más grande—
  // y, al caer, la marca del tipo del tamaño del área.
  const [tiros, setTiros] = useState([])
  const vRef = useRef(v)
  useEffect(() => { vRef.current = v })
  const idFx = areaFx?.id
  useEffect(() => {
    if (!areaFx) return
    const { area, tipo } = areaFx, { cols, filas } = dimensiones(mapa)
    const medio = mapa.celda / 2
    // Varios objetivos sin área («hasta dos criaturas», tres rayos…): un tiro a cada uno, a la vez
    if (area.varios) {
      const golpeados = enMapaRef.current.filter(x => area.claves.includes(figDe(x)))
      const vista = vRef.current, caja = ref.current?.getBoundingClientRect()
      if (!golpeados.length || !vista || !caja) return
      const aPantalla = (p) => ({ x: caja.left + vista.x + p.x * vista.k, y: caja.top + vista.y + p.y * vista.k })
      const centro = (t, lado) => { const e = esquinaDeCelda(mapa, t.col, t.fila); return { x: e.x + medio * lado, y: e.y + medio * lado } }
      const desde = aPantalla(centro(area.origen, area.origen.lado || 1))
      const relojes = []
      if (!sinMovimiento()) {
        setTiros(l => [...l, ...golpeados.map((f, i) => { const h = aPantalla(centro(f.token, f.lado)); return { id: `${areaFx.id}-${i}`, tipo, x: desde.x, y: desde.y, dx: h.x - desde.x, dy: h.y - desde.y, retraso: i * 60, ligero: true } })])
        sonar(SONIDO_DE_TIPO[tipo] || 'golpe')
      }
      const deja = MARCA_DE_TIPO[tipo]
      if (deja) relojes.push(setTimeout(() => {
        const nuevas = golpeados.map((f, i) => { const c = centro(f.token, f.lado); return { tipo: deja, id: `varios${areaFx.id}m${i}`, x: c.x, y: c.y, r: medio * f.lado * 3.2, semilla: Math.floor(Math.random() * 90) + 1 } })
        setMarcas(l => [...l.slice(-7), ...nuevas])
        relojes.push(setTimeout(() => setMarcas(l => l.filter(x => !nuevas.some(m => m.id === x.id))), DURA_QUEMADURA))
      }, sinMovimiento() ? 0 : 700))
      return () => relojes.forEach(clearTimeout)
    }
    const casillas = casillasDeArea({ ...area, cols, filas })
    if (!casillas.length) return
    const centroDe = (c) => { const e = esquinaDeCelda(mapa, c.col, c.fila); return { x: e.x + medio, y: e.y + medio } }
    const xs = casillas.map(c => c.col), ys = casillas.map(c => c.fila)
    const ancho = Math.max(...xs) - Math.min(...xs) + 1, alto = Math.max(...ys) - Math.min(...ys) + 1
    // Cuántos: más cuanto más área (en pantallas chicas, algo menos: cada tiro es un lienzo)
    const tope = Math.min(window.innerWidth, window.innerHeight) < 600 ? 8 : 16
    const n = Math.min(casillas.length, Math.max(6, Math.min(tope, Math.round(2 + 2 * Math.sqrt(casillas.length)))))
    // Por toda el área, no solo donde hay alguien: el área se parte en sectores y cae uno en cada uno
    const g = Math.ceil(Math.sqrt(n)), x0 = Math.min(...xs), y0 = Math.min(...ys)
    const sectores = new Map()
    for (const c of [...casillas].sort(() => Math.random() - 0.5)) {
      const k = `${Math.min(g - 1, Math.floor(((c.col - x0) * g) / ancho))},${Math.min(g - 1, Math.floor(((c.fila - y0) * g) / alto))}`
      if (!sectores.has(k)) sectores.set(k, [])
      sectores.get(k).push(c)
    }
    const barajadas = []
    for (let vuelta = 0; barajadas.length < casillas.length; vuelta++) for (const lista of sectores.values()) if (lista[vuelta]) barajadas.push(lista[vuelta])
    // (los sectores también se barajan: que no barra de un lado a otro)
    const blancos = barajadas.slice(0, n).sort(() => Math.random() - 0.5).map(centroDe)
    const relojes = []
    const vista = vRef.current, caja = ref.current?.getBoundingClientRect()
    if (vista && caja && !sinMovimiento()) {
      const aPantalla = (p) => ({ x: caja.left + vista.x + p.x * vista.k, y: caja.top + vista.y + p.y * vista.k })
      const lado = area.origen.lado || 1, e0 = esquinaDeCelda(mapa, area.origen.col, area.origen.fila)
      const desde = aPantalla({ x: e0.x + medio * lado, y: e0.y + medio * lado })
      const nuevos = blancos.map((b, i) => { const h = aPantalla(b); return { id: `${areaFx.id}-${i}`, tipo, x: desde.x, y: desde.y, dx: h.x - desde.x, dy: h.y - desde.y, retraso: i * 110, ligero: true } })
      setTiros(l => [...l, ...nuevos])
      sonar(SONIDO_DE_TIPO[tipo] || 'golpe')
      relojes.push(setTimeout(() => sonar('golpe'), 110 * n + 300))
    }
    const deja = MARCA_DE_TIPO[tipo]
    if (deja) {
      relojes.push(setTimeout(() => {
        const nueva = (p, r, i) => ({ tipo: deja, id: `area${areaFx.id}m${i}`, x: p.x, y: p.y, r, semilla: Math.floor(Math.random() * 90) + 1 })
        // Redonda o cuadrada: una sola, del tamaño del área. Cono o línea: varias a lo largo.
        const marcasArea = area.forma === 'cono' || area.forma === 'linea'
          ? barajadas.slice(0, Math.min(6, Math.max(2, Math.round(casillas.length / 4)))).map((c, i) => nueva(centroDe(c), mapa.celda * 2.4, i))
          : [nueva({ x: esquinaDeCelda(mapa, Math.min(...xs), 0).x + (ancho * mapa.celda) / 2, y: esquinaDeCelda(mapa, 0, Math.min(...ys)).y + (alto * mapa.celda) / 2 }, (Math.max(ancho, alto) * mapa.celda) / 2 * 1.5, 0)]
        setMarcas(l => [...l.slice(-7), ...marcasArea])
        relojes.push(setTimeout(() => setMarcas(l => l.filter(x => !marcasArea.some(m => m.id === x.id))), DURA_QUEMADURA + 3000))
      }, sinMovimiento() ? 0 : 700))
    }
    return () => relojes.forEach(clearTimeout)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por remate
  }, [idFx])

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
            {/* Agua, peligro, cobertura y abismo */}
            {terrenos && TERRENOS_EXTRA.map(t => terrenos[t.clave] && (
              <div key={t.clave} className="absolute left-0 top-0 pointer-events-none" style={{ width: mapa.ancho, height: mapa.alto }}>
                <CapaCasillas cal={mapa} bits={terrenos[t.clave]} rgba={sinCasillas ? [t.rgba[0], t.rgba[1], t.rgba[2], Math.min(255, t.rgba[3] + 40)] : t.rgba} suave={sinCasillas} />
                <CapaIconos cal={mapa} bits={terrenos[t.clave]} dibujo={t.clave} suelto={sinCasillas} />
              </div>
            ))}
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
            {/* Zonas que duran (Hail, Smog, un terreno…): su área teñida del tipo, con lo que le queda */}
            {nubes?.map(n => {
              const [r, g, b] = COLOR_ZONA[n.tipo] || COLOR_ZONA.otro
              return (
                <div key={n.id} className="absolute left-0 top-0 pointer-events-none animate-pulse" style={{ width: mapa.ancho, height: mapa.alto, animationDuration: '3.5s' }}>
                  <CapaCasillas cal={mapa} bits={n.bits} rgba={[r, g, b, sinCasillas ? 120 : 90]} suave={sinCasillas} />
                </div>
              )
            })}
            {nubes?.map(n => {
              const [r, g, b] = COLOR_ZONA[n.tipo] || COLOR_ZONA.otro
              const e = esquinaDeCelda(mapa, n.col, n.fila)
              return (
                <div key={`e${n.id}`} data-zona={n.id} className="absolute z-[5] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full bg-black/70 font-bold text-white whitespace-nowrap pointer-events-none"
                  style={{ left: e.x + mapa.celda / 2, top: e.y + mapa.celda / 2, fontSize: 11 / k, padding: `${2 / k}px ${7 / k}px`, border: `${1.5 / k}px solid rgb(${r},${g},${b})` }}>
                  <span>{n.nombre}{n.resta ? ` · ${n.resta}` : ''}</span>
                  {onQuitarNube && <button type="button" aria-label={`× ${n.nombre}`} onPointerDown={ev => ev.stopPropagation()} onClick={ev => { ev.stopPropagation(); onQuitarNube(n.id) }} className="pointer-events-auto opacity-70 hover:opacity-100" style={{ fontSize: 13 / k, lineHeight: 1 }}>×</button>}
                </div>
              )
            })}
            {/* Lo que quemó un ataque de fuego: se queda unos segundos en el terreno */}
            {marcas.map(m => <Marca key={m.id} id={m.id} tipo={m.tipo} x={m.x} y={m.y} r={m.r} semilla={m.semilla} />)}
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
              <Token key={f.clave} ficha={f} cal={mapa} k={k} tamNombre={tamNombre} pin={pinPropias && f.mia} efectos={efectosPorClave?.[figDe(f)] || null} ronda={ronda} golpeado={!!golpeados?.has(figDe(f))}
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
      <RafagaArea tiros={tiros} onFin={(id) => setTiros(l => l.filter(t => t.id !== id))} />
    </div>
  )
}
