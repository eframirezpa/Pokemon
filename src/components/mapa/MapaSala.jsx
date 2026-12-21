// El mapa de combate dentro de la sala (plan-mapas-combate.md, etapa 1).
// Solo se carga en las partidas que lo tienen encendido.
//
// Con mapa y sin iniciativa es EXPLORACIÓN: todos se mueven a la vez. Con
// iniciativa es COMBATE (los límites por turno llegan en la etapa 4; por ahora
// se mueve igual de libre en los dos).
//
// DM: esta pieza va en el centro, y su panel de control se cuelga en la
// columna derecha (`huecoPanel`). Jugador: es una capa sobre la mesa que se
// puede esconder para volver a verla.
import { useContext, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Map as IconoMapa, Tv, ZoomIn, ZoomOut, Maximize, Grid3x3, PanelLeft, Layers, X, Trash2, BookOpen, CircleDot, Swords, MousePointer2, Eye, EyeOff, Ban, Eraser, Ruler } from 'lucide-react'
import { useSala } from '../partidaRoom/salaContext'
import { JugadorContext } from '../trainerPartida/jugadorContext'
import { enCombate, participanteEnTurno } from '../../lib/turno'
import { casillaLibreCerca, dimensiones, huellaEnCapa, leerCapa } from '../../lib/mapa'
import { fichasDelMapa, sinLoTapado } from '../../lib/mapaFichas'
import Boton from '../ui/Boton'
import { useMapaSala, usePartyMapa } from './useMapaSala'
import VistaMapa from './VistaMapa'
import BibliotecaMapas from './BibliotecaMapas'
import { BotonMapa, EstadosFicha, RetratoFicha } from './piezas'
import { BARRA } from './utiles'
import { tm } from './textos'

/** Retrato pequeño de una ficha, para la bandeja y la barra de selección */
function Mini({ ficha, lado = 30 }) {
  return (
    <span aria-hidden className="relative shrink-0" style={{ width: lado, height: lado, containerType: 'inline-size' }}>
      <RetratoFicha ficha={ficha} />
    </span>
  )
}

/**
 * Alguien que no es tuyo, en grande y en el centro: quién es y cómo está de
 * vida (el aro, sin cifras, como en sus tarjetas). Si es un Pokémon del DM, desde aquí se consulta en la Pokédex o se le
 * lanza una pokébola (lo mismo que hacían sus tarjetas, que con el mapa a la
 * vista quedan tapadas).
 */
function FichaGrande({ ficha, onCerrar, onPokedex, onPokeball, onAtacar, ballSprite }) {
  const delDm = ficha.tipo === 'campo' && ficha.especie === 'pokemon'
  const hacer = (fn) => () => { onCerrar(); fn(ficha.dato) }
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/60" onClick={onCerrar}>
      <div role="dialog" aria-label={ficha.nombre} className="flex flex-col items-center gap-3 p-4" onClick={e => e.stopPropagation()}>
        <span className="relative" style={{ width: 'min(46vmin, 13rem)', height: 'min(46vmin, 13rem)', containerType: 'inline-size' }}>
          <RetratoFicha ficha={ficha} />
        </span>
        <div className="text-center">
          <p className="text-xl font-black text-white drop-shadow">{ficha.nombre}</p>
          {/* Sin cifras: de lo ajeno el jugador ve cuánta vida queda (el aro), no los HP */}
          {!ficha.vida && <p className="text-[15px] font-bold text-white/85">HP ???</p>}
        </div>
        <EstadosFicha ficha={ficha} />
        <div className="flex items-center gap-3">
          {/* Atacar directo: abre el panel de quien ataca con este objetivo ya puesto */}
          {onAtacar && (
            <button type="button" onClick={() => { onCerrar(); onAtacar(ficha) }} title={tm('atacar')} aria-label={tm('atacar')}
              className="w-14 h-14 grid place-items-center rounded-full bg-acento text-white border border-separador shadow-lg hover:bg-acento-hover active:scale-95 transition">
              <Swords size={26} />
            </button>
          )}
          {delDm && onPokeball && (
            <button type="button" onClick={hacer(onPokeball)} title={tm('lanzarPokebola')} aria-label={tm('lanzarPokebola')}
              className="w-14 h-14 grid place-items-center rounded-full bg-superficie border border-separador shadow-lg hover:bg-relleno-2 active:scale-95 transition">
              {ballSprite ? <img src={ballSprite} alt="" className="w-9 h-9 object-contain" /> : <CircleDot size={26} />}
            </button>
          )}
          {delDm && onPokedex && !ficha.oculta && (
            <button type="button" onClick={hacer(onPokedex)} title={tm('verPokedex')} aria-label={tm('verPokedex')}
              className="w-14 h-14 grid place-items-center rounded-full bg-superficie border border-separador shadow-lg hover:bg-relleno-2 active:scale-95 transition">
              <BookOpen size={26} />
            </button>
          )}
          <button type="button" onClick={onCerrar} title={tm('cerrar')} aria-label={tm('cerrar')}
            className="w-14 h-14 grid place-items-center rounded-full bg-superficie border border-separador shadow-lg hover:bg-relleno-2 active:scale-95 transition">
            <X size={26} />
          </button>
        </div>
      </div>
    </div>
  )
}

function PanelDm({ mapa, combate, onMapas, onQuitar, onEspectador, onPintar }) {
  const { cols, filas } = mapa ? dimensiones(mapa) : {}
  return (
    <div className="shrink-0 px-4 pt-3">
      <div className="bg-superficie border border-separador rounded-xl px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-black uppercase tracking-widest text-texto-2">{tm('titulo')}</span>
          {mapa && <span className="text-[12px] font-bold text-tinte">{combate ? tm('combate') : tm('exploracion')}</span>}
        </div>
        <p className="mt-1.5 text-[13px] truncate">
          {mapa ? <><b>{mapa.nombre}</b> <span className="text-texto-2">· {cols} × {filas}</span></> : <span className="text-texto-2">{tm('sinMapa')}</span>}
        </p>
        <div className="flex flex-wrap gap-2 mt-2">
          <Boton tamano="sm" variante="tintado" onClick={onMapas}><IconoMapa size={14} /> {tm('mapas')}</Boton>
          {/* Otra pestaña con solo el mapa, para proyectarla en el televisor */}
          <Boton tamano="sm" variante="tintado" onClick={onEspectador} title={tm('espectadorAyuda')}><Tv size={14} /> {tm('espectador')}</Boton>
          {mapa && <Boton tamano="sm" variante="peligro" onClick={onQuitar}>{tm('quitarDeMesa')}</Boton>}
        </div>
        {/* La niebla entera de una vez; por partes se pinta con las herramientas del mapa */}
        {mapa && (
          <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-separador">
            <span className="text-[12px] font-black uppercase tracking-widest text-texto-2">{tm('niebla')}</span>
            <Boton tamano="sm" variante="tintado" onClick={() => onPintar('niebla', true)}><Eye size={14} /> {tm('revelarTodo')}</Boton>
            <Boton tamano="sm" variante="tintado" onClick={() => onPintar('niebla', false)}><EyeOff size={14} /> {tm('taparTodo')}</Boton>
            <Boton tamano="sm" variante="tintado" onClick={() => onPintar('zonas', false)}><Eraser size={14} /> {tm('quitarZonas')}</Boton>
          </div>
        )}
      </div>
    </div>
  )
}

export default function MapaSala({ huecoPanel = null, onPuesto = null, tarjetas = true, onTarjetas = null, onPokedex = null, onPokeball = null, ballSprite = null, capturaUid = null, golpeados = null }) {
  const {
    id, user, isMaster, personajeId, pokemonInvocado, presentes, invocados, activePokemons, activeNpcs,
    iniciativa, resync, onMapa, sendMapa, partyUpdatedAt, partyLocalAt,
  } = useSala()
  const { mapa, tokens, niebla, zonas, regla, listo, aviso, mover, quitar, poner, avisarCambio, pintar, medir } = useMapaSala({ id, resync, onMapa, sendMapa })
  const [herr, setHerr] = useState(null)   // DM: null (mover tokens) | 'revelar' | 'tapar' | 'zona' | 'quitarZona' | 'medir'
  const [seleccion, setSeleccion] = useState(null)
  const [cuadricula, setCuadricula] = useState(true)
  const [biblioteca, setBiblioteca] = useState(false)
  const [verMapa, setVerMapa] = useState(true)   // jugador: el mapa o la mesa de siempre
  const [ocupada, setOcupada] = useState(null)   // { texto, at }: no se pudo soltar ahí
  const [viendo, setViendo] = useState(null)     // clave de la ficha ajena que se mira en grande
  const mapaId = mapa?.id ?? null
  // Solo en la sala del jugador: de ahí sale el atacar directo
  const jugador = useContext(JugadorContext)
  const atacar = !isMaster && personajeId != null && jugador?.atacarA
    ? (f) => {
        const o = jugador.partidaApiRef?.current?.getObjetivos?.().find(x => String(x.uid) === String(f.ref))
        if (o) jugador.atacarA(o)
      }
    : null

  const party = usePartyMapa({ id, activo: mapaId != null, resync, partyUpdatedAt, partyLocalAt, presentes })

  // A la sala le importa si el mapa se está VIENDO: con él a la vista, la
  // party y las tarjetas del DM sobran (ya están en el mapa)
  useEffect(() => { onPuesto?.(mapaId != null && (isMaster || verMapa)) }, [mapaId, isMaster, verMapa, onPuesto])
  // Mapa nuevo en la mesa: se muestra, y lo que estuviera elegido ya no vale
  useEffect(() => { setVerMapa(true); setSeleccion(null); setViendo(null) }, [mapaId])
  // DM: al elegir un token de lo suyo, su tarjeta se trae a la vista y parpadea
  useEffect(() => {
    if (!isMaster || !seleccion?.startsWith('campo:')) return
    const el = document.querySelector(`[data-campo="${seleccion.slice(6)}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const anim = el.animate?.([{ boxShadow: '0 0 0 3px #C77DFF' }, { boxShadow: '0 0 0 3px transparent' }], { duration: 1400 })
    return () => anim?.cancel()
  }, [isMaster, seleccion])

  const turno = participanteEnTurno(iniciativa)
  const todas = useMemo(() => fichasDelMapa({
    party, presentes, invocados, activePokemons, activeNpcs, tokens,
    isMaster, userId: user?.user_id, personajeId, pokemonInvocado, avatarPropio: user?.avatar_face_url || null, turno,
  }), [party, presentes, invocados, activePokemons, activeNpcs, tokens, isMaster, user?.user_id, user?.avatar_face_url, personajeId, pokemonInvocado, turno])

  // Niebla y zonas, ya en bits. El jugador no ve lo del DM que esté en lo tapado
  // ni puede soltar lo suyo ahí (las zonas prohibidas se las frena el servidor).
  const { cols: colsMapa = 0, filas: filasMapa = 0 } = mapa ? dimensiones(mapa) : {}
  const bitsNiebla = useMemo(() => leerCapa(niebla, colsMapa, filasMapa), [niebla, colsMapa, filasMapa])
  const bitsZonas = useMemo(() => leerCapa(zonas, colsMapa, filasMapa), [zonas, colsMapa, filasMapa])
  const fichas = useMemo(() => (isMaster ? todas : sinLoTapado(todas, bitsNiebla, colsMapa)), [isMaster, todas, bitsNiebla, colsMapa])
  const vedada = isMaster ? null
    : (col, fila, lado) => (huellaEnCapa(bitsNiebla, colsMapa, col, fila, lado, true) ? null : tm('sinRevelar'))
  const HERRAMIENTAS = {
    revelar:    { tipo: 'rect', color: '#30D158', onRect: r => pintar('niebla', true, r) },
    tapar:      { tipo: 'rect', color: '#8E8E93', onRect: r => pintar('niebla', false, r) },
    zona:       { tipo: 'rect', color: '#FF453A', onRect: r => pintar('zonas', true, r) },
    quitarZona: { tipo: 'rect', color: '#FF9F0A', onRect: r => pintar('zonas', false, r) },
    medir:      { tipo: 'regla', onRegla: medir },
  }
  const herramienta = isMaster && herr ? HERRAMIENTAS[herr] : null

  const elegida = fichas.find(f => f.clave === seleccion && f.mia) || null
  const bandeja = fichas.filter(f => f.mia && !f.token)
  const mirada = viendo ? fichas.find(f => f.clave === viendo && f.token) || null : null
  const combate = enCombate(iniciativa)

  // Avisos cortos: lo que rechazó el servidor, o una casilla ocupada
  const [cartel, setCartel] = useState(null)
  useEffect(() => { if (aviso) setCartel({ texto: aviso.texto, at: aviso.at }) }, [aviso])
  useEffect(() => { if (ocupada) setCartel(ocupada) }, [ocupada])
  useEffect(() => {
    if (!cartel) return
    const t = setTimeout(() => setCartel(null), 2200)
    return () => clearTimeout(t)
  }, [cartel])

  /** Doble toque en la bandeja: va a la casilla libre más cercana al centro */
  const colocarCerca = (f) => {
    const { cols, filas } = dimensiones(mapa)
    const libre = casillaLibreCerca(mapa, fichas.filter(x => x.token).map(x => ({ ...x.token, tipo: x.tipo, ref: x.ref, lado: x.lado })), Math.floor(cols / 2), Math.floor(filas / 2), f.lado)
    if (libre) { mover(f.tipo, f.ref, libre.col, libre.fila, f.lado); setSeleccion(null) }
  }

  const panel = isMaster && huecoPanel && listo
    ? createPortal(<PanelDm mapa={mapa} combate={combate} onMapas={() => setBiblioteca(true)} onQuitar={() => poner(null)} onPintar={pintar}
      onEspectador={() => window.open(`/master-partida/${id}/tv`, '_blank', 'noopener')} />, huecoPanel)
    : null
  // Al body: sin mapa en la mesa esta pieza vive en un hueco escondido
  const ventana = biblioteca && isMaster
    ? createPortal(<BibliotecaMapas idPartida={id} activoId={mapaId} onPoner={poner} onCambio={avisarCambio} onCerrar={() => setBiblioteca(false)} />, document.body)
    : null

  if (!mapa) return <>{panel}{ventana}</>

  const vista = (
    <VistaMapa mapa={mapa} fichas={fichas} seleccion={seleccion} onSeleccion={setSeleccion} cuadricula={cuadricula}
      golpeados={golpeados}
      onMover={(f, col, fila) => mover(f.tipo, f.ref, col, fila, f.lado)} onOcupada={(texto) => setOcupada({ texto: texto || tm('casillaOcupada'), at: Date.now() })}
      niebla={bitsNiebla} velo={isMaster ? 'parcial' : 'total'} zonas={isMaster ? bitsZonas : null} vedada={vedada}
      regla={regla} herramienta={herramienta} onVer={f => setViendo(f.clave)}
      controles={(v) => (
        <div className="absolute left-2 top-2 right-2 flex items-start justify-between gap-2 pointer-events-none">
          <div className={`${BARRA} pointer-events-auto`}>
            {isMaster && onTarjetas && (
              <BotonMapa title={tm('tarjetas')} activo={tarjetas} aria-pressed={tarjetas} onClick={() => onTarjetas(!tarjetas)} className="hidden lg:inline-flex"><PanelLeft size={16} /></BotonMapa>
            )}
            <BotonMapa title={tm('alejar')} onClick={() => v.zoom(1 / 1.3)}><ZoomOut size={16} /></BotonMapa>
            <BotonMapa title={tm('acercar')} onClick={() => v.zoom(1.3)}><ZoomIn size={16} /></BotonMapa>
            <BotonMapa title={tm('verTodo')} onClick={v.verTodo}><Maximize size={16} /></BotonMapa>
            <BotonMapa title={tm('cuadricula')} activo={cuadricula} aria-pressed={cuadricula} onClick={() => setCuadricula(c => !c)}><Grid3x3 size={16} /></BotonMapa>
            {/* DM: qué hace el arrastre sobre el mapa */}
            {isMaster && (
              <span className="flex items-center gap-0.5 ml-1 pl-1 border-l border-separador" title={tm('herrPista')}>
                {[[null, 'herrMover', MousePointer2], ['revelar', 'herrRevelar', Eye], ['tapar', 'herrTapar', EyeOff],
                  ['zona', 'herrZona', Ban], ['quitarZona', 'herrQuitarZona', Eraser], ['medir', 'herrMedir', Ruler]].map(([clave, texto, Icono]) => (
                  <BotonMapa key={texto} title={tm(texto)} activo={herr === clave} aria-pressed={herr === clave}
                    onClick={() => { setHerr(clave); setSeleccion(null) }}><Icono size={16} /></BotonMapa>
                ))}
              </span>
            )}
          </div>
          <div className={`${BARRA} pointer-events-auto max-w-[55%]`}>
            <span className="hidden sm:inline px-2 text-[13px] font-bold truncate">{mapa.nombre}</span>
            <span className="px-2 h-7 inline-flex items-center rounded-md bg-relleno text-[12px] font-bold text-tinte shrink-0">{combate ? tm('combate') : tm('exploracion')}</span>
            {!isMaster && <BotonMapa title={tm('verMesa')} onClick={() => setVerMapa(false)}><Layers size={16} /></BotonMapa>}
          </div>
        </div>
      )}>
      {/* Lo elegido y la bandeja de lo que falta por colocar. Abajo para el DM;
          arriba para el jugador, que abajo tiene a su Pokémon con su vida. */}
      <div className={`absolute left-2 right-2 flex items-center gap-2 pointer-events-none ${isMaster ? 'bottom-2 flex-col' : 'top-14 flex-col-reverse'}`}>
        {cartel && (
          <div role="status" aria-live="polite" key={cartel.at}
            className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#3A1512] border border-peligro/60 text-[13px] font-semibold text-white shadow-lg">
            {cartel.texto}
          </div>
        )}
        {elegida && (
          <div className={`${BARRA} pointer-events-auto max-w-full`}>
            <Mini ficha={elegida} />
            <span className="px-1.5 text-[13px] font-semibold truncate">{tm(elegida.token ? 'tocaDestino' : 'tocaCasilla', { nombre: elegida.nombre })}</span>
            {elegida.token && <BotonMapa title={tm('quitarToken')} onClick={() => { quitar(elegida.tipo, elegida.ref); setSeleccion(null) }}><Trash2 size={16} /></BotonMapa>}
            <BotonMapa title={tm('soltar')} onClick={() => setSeleccion(null)}><X size={16} /></BotonMapa>
          </div>
        )}
        {bandeja.length > 0 && (
          <div className={`${BARRA} pointer-events-auto max-w-full overflow-x-auto`}>
            <span className="px-2 text-[11px] font-black uppercase tracking-widest text-texto-2 shrink-0">{tm('sinColocar')}</span>
            {bandeja.map(f => (
              <button key={f.clave} type="button" onClick={() => setSeleccion(seleccion === f.clave ? null : f.clave)} onDoubleClick={() => colocarCerca(f)}
                aria-pressed={seleccion === f.clave}
                className={`shrink-0 h-9 pl-1 pr-2.5 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors
                            ${seleccion === f.clave ? 'bg-acento text-white' : 'hover:bg-relleno-2'}`}>
                <Mini ficha={f} /> <span className="max-w-28 truncate">{f.nombre}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {mirada && (
        <FichaGrande ficha={mirada} onCerrar={() => setViendo(null)} ballSprite={ballSprite}
          onAtacar={mirada.tipo === 'campo' ? atacar : null}
          onPokedex={onPokedex} onPokeball={onPokeball && capturaUid !== mirada.dato?.uid ? onPokeball : null} />
      )}
    </VistaMapa>
  )

  if (isMaster) return <>{panel}{ventana}<div className="absolute inset-2">{vista}</div></>

  // Jugador: el mapa tapa la mesa; con un toque vuelve a verla
  return verMapa
    // Deja libre la columna de iconos de la izquierda. El Pokémon propio (abajo,
    // con su vida y por donde se ataca) queda por encima del mapa.
    ? <div className="modo-oscuro absolute left-14 right-2 top-1 bottom-2 z-[26] text-texto">{vista}</div>
    : (
      <button type="button" onClick={() => setVerMapa(true)}
        className="absolute left-1/2 -translate-x-1/2 top-2 z-[26] h-10 px-4 inline-flex items-center gap-2 rounded-full bg-acento text-white text-[14px] font-bold shadow-lg">
        <IconoMapa size={16} /> {tm('verMapa')}
      </button>
    )
}
