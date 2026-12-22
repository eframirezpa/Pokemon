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
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Map as IconoMapa, Tv, ZoomIn, ZoomOut, Maximize, Grid3x3, PanelLeft, Layers, X, Trash2, Smartphone, CircleDot, Swords, MousePointer2, Eye, EyeOff, Ban, Eraser, Ruler, Undo2, Mountain, Footprints, BrickWall, Waves, Flame, Sprout, ChevronsDown, DoorOpen, ArrowUpFromLine, ScanEye, Shapes, Sparkles, Star, Triangle, Circle, Square, PaintBucket } from 'lucide-react'
import PokeballIcon from '../PokeballIcon'
import { useSala } from '../partidaRoom/salaContext'
import { JugadorContext } from '../trainerPartida/jugadorContext'
import { enCombate, participanteEnTurno } from '../../lib/turno'
import { alcance, cabe, capaDeAlcance, capaDeCasillas, casillaLibreCerca, casillasDeArea, casillasEntre, claveTurno, dimensiones, direccionHacia, enCapa, huellaEnCapa, leerCapa, lineaLibre, MODOS_AEREOS, MODOS_AGUA, piesDeTurno, seSolapan } from '../../lib/mapa'
import { ponerTablero, quitarTablero } from '../../lib/alcance'
import { velocidadAMitad } from '../../lib/estados'
import { casillasDe, claveCampo, clavePersonaje, clavePokemon } from '../../lib/efectos'
import { claveZona, pisaZona, reglaDeZona, rondasDeZona, zonaAfecta } from '../../lib/zonasMapa'
import { useZonasMapa } from './useZonasMapa'
import { txt } from '../../lib/txt'
import { apiFetch } from '../../api'
import EfectosChips from '../partida/EfectosChips'

// La clave con la que la sala nombra a cada figura (la de sus efectos)
const claveFigura = (f) => (f.tipo === 'campo' ? claveCampo(f.ref) : f.tipo === 'pokemon' ? clavePokemon(f.ref) : clavePersonaje(f.ref))
import { fichasDelMapa, sinLoTapado } from '../../lib/mapaFichas'
import Boton from '../ui/Boton'
import { PokemonHpCard, NpcHpCard } from '../partida/PokemonHpCard'
import { colorTerreno } from '../../lib/terrenoColor'
import { ClimaEfecto } from '../partida/WeatherEffects'
import { useMapaSala, usePartyMapa } from './useMapaSala'
import VistaMapa from './VistaMapa'
import Revelacion from './Revelacion'
import { useRevelacion } from './useRevelacion'
import BibliotecaMapas from './BibliotecaMapas'
import { BotonMapa, EstadosFicha, RetratoFicha } from './piezas'

// Hasta dónde se invoca un Pokémon desde su entrenador (lo mismo que valida el servidor)
const RANGO_INVOCAR = 30
const ICONO_FORMA = { circulo: Circle, cuadrado: Square, triangulo: Triangle, estrella: Star }
import { BARRA, COLOR_TERRENO, COLORES_FIGURA, FORMAS_FIGURA, urlImagen } from './utiles'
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
function FichaGrande({ ficha, onCerrar, onPokedex, onPokeball, onAtacar, atacantes = null, bloqueo = null, ballSprite, efectos = null, ronda = null, onQuitarEfecto = null }) {
  // Con un Pokémon fuera hay dos que pueden atacar: se pregunta con cuál
  const [eligiendo, setEligiendo] = useState(false)
  const abierta = useRef(0)
  useEffect(() => { abierta.current = performance.now() }, [])
  const delDm = ficha.tipo === 'campo' && ficha.especie === 'pokemon'
  const deCampo = ficha.tipo === 'campo' && !!ficha.dato
  const hacer = (fn) => () => { onCerrar(); fn(ficha.dato) }
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/60" onClick={onCerrar}
      // En el celular, el mismo toque que la abre llega después como «clic» y caía sobre el fondo (o un botón): se ignora
      onClickCapture={(e) => { if (performance.now() - abierta.current < 450) { e.stopPropagation(); e.preventDefault() } }}>
      <div role="dialog" aria-label={ficha.nombre} className="flex flex-col items-center gap-3 p-4" onClick={e => e.stopPropagation()}>
        {deCampo ? (
          // Lo del DM, con su tarjeta de siempre: nombre, nivel, tipos, estados y barra de vida
          <div className="rounded-[20px] bg-[#1B1B22] shadow-2xl" style={{ '--ancho-tarjeta': 'min(86vw, 19rem)' }}>
            {ficha.especie === 'pokemon' ? <PokemonHpCard p={ficha.dato} /> : <NpcHpCard n={ficha.dato} />}
          </div>
        ) : (<>
        <span className="relative" style={{ width: 'min(46vmin, 13rem)', height: 'min(46vmin, 13rem)', containerType: 'inline-size' }}>
          <RetratoFicha ficha={ficha} />
        </span>
        <div className="text-center">
          <p className="text-xl font-black text-white drop-shadow">{ficha.nombre}</p>
          {/* Sin cifras: de lo ajeno el jugador ve cuánta vida queda (el aro), no los HP */}
          {!ficha.vida && <p className="text-[15px] font-bold text-white/85">HP ???</p>}
        </div>
        {ficha.terreno && <p className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/70 text-[13px] font-bold text-white"><span aria-hidden className="w-3 h-3 rounded-full" style={{ backgroundColor: colorTerreno(ficha.terreno) }} /> {ficha.terreno}</p>}
        <EstadosFicha ficha={ficha} />
        </>)}
        {/* Lo que tiene encima con duración (Fire Spin, Growl…): al tocarlo dice qué hace */}
        {efectos?.length > 0 && <EfectosChips efectos={efectos} ronda={ronda} onQuitar={onQuitarEfecto} />}
        {eligiendo && (
          <div role="group" aria-label={tm('conQuien')} className="flex flex-col items-center gap-2">
            <p className="text-[13px] font-bold text-white/85">{tm('conQuien')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {atacantes.map(a => (
                <Boton key={a.con} tamano="sm" disabled={!!a.bloqueo} title={a.bloqueo || undefined} onClick={() => { onCerrar(); onAtacar(ficha, a.con) }}><Swords size={14} /> {a.nombre}</Boton>
              ))}
            </div>
          </div>
        )}
        {/* Por qué ahora no se le puede atacar (no es tu turno, acción gastada) */}
        {onAtacar && bloqueo && <p role="status" className="px-3 py-1 rounded-full bg-black/70 text-[13px] font-semibold text-[#FF9F0A]">{bloqueo}</p>}
        <div className="flex items-center gap-3">
          {/* Atacar directo: abre el panel de quien ataca con este objetivo ya puesto */}
          {onAtacar && (
            <button type="button" disabled={!!bloqueo} onClick={() => { if (atacantes?.length > 1) return setEligiendo(v => !v); onCerrar(); onAtacar(ficha) }} aria-expanded={atacantes?.length > 1 ? eligiendo : undefined} title={bloqueo || tm('atacar')} aria-label={tm('atacar')}
              className="w-14 h-14 grid place-items-center rounded-full bg-acento text-white border border-separador shadow-lg hover:bg-acento-hover active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100">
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
              <Smartphone size={26} />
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

// Los terrenos que pinta el DM, en el orden de su barra
const TIPOS_TERRENO = [['dificil', Mountain], ['muro', BrickWall], ['agua', Waves], ['peligro', Flame], ['cobertura', Sprout], ['abismo', ChevronsDown]]

function PanelDm({ mapa, visible, combate, onMapas, onQuitar, onEspectador, onPintar, onMostrar, onRevelar }) {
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
        {/* El mapa entra oculto: se prepara con calma y se muestra cuando esté listo */}
        {mapa && (
          <div className={`flex items-center justify-between gap-2 mt-2 px-2.5 py-2 rounded-lg ${visible ? 'bg-relleno' : 'bg-[#3A2A12] border border-[#FF9F0A]/50'}`}>
            <span className="flex items-center gap-1.5 text-[13px] font-semibold min-w-0">
              {visible ? <Eye size={15} className="shrink-0" /> : <EyeOff size={15} className="shrink-0 text-[#FF9F0A]" />}
              <span className="truncate">{tm(visible ? 'mapaALaVista' : 'mapaOculto')}</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              {/* La entrada del mapa, otra vez y para todos */}
              {visible && <Boton tamano="sm" variante="tintado" onClick={onRevelar} title={tm('revelacion.repetir')} aria-label={tm('revelacion.repetir')}><Sparkles size={14} /></Boton>}
              <Boton tamano="sm" variante={visible ? 'tintado' : 'relleno'} onClick={() => onMostrar(!visible)}>{tm(visible ? 'ocultarMapa' : 'mostrarMapa')}</Boton>
            </span>
          </div>
        )}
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
    iniciativa, resync, onMapa, sendMapa, partyUpdatedAt, partyLocalAt, clima, setEstadoCampo, esconderIconos, atacarOportunidadDm, danoTerreno,
    efectosPorClave = null, rondaActual = null, sacarEfecto = null, ponerEfecto = null, resolverZona = null,
  } = useSala()
  const { mapa, visible, tokens, niebla, zonas, dificil, muro, agua, peligro, cobertura, abismo, figuras, dibujar, regla, areaAjena, areaFx, rematarArea, mostrarArea, listo, aviso, revelacion, revelar, mover, correr, accionToken, quitar, soltar, deshacer, poner, mostrar, avisarCambio, pintar, medir } = useMapaSala({ id, resync, onMapa, sendMapa, onOportunidad: (token, lista) => alOportunidadRef.current?.(token, lista), onPeligro: (token) => alPeligroRef.current?.(token) })
  const alOportunidadRef = useRef(null)
  const alPeligroRef = useRef(null)
  // Jugador: su Pokémon volvió a la pokébola (o lo relevó otro): su ficha se va del mapa de todos.
  // Al invocarlo de nuevo se coloca otra vez, cerca del entrenador.
  const invocadoAntes = useRef(pokemonInvocado)
  useEffect(() => {
    const antes = invocadoAntes.current
    invocadoAntes.current = pokemonInvocado
    if (!isMaster && antes != null && String(antes) !== String(pokemonInvocado ?? '')) soltar('pokemon', antes)
  }, [pokemonInvocado, isMaster, soltar])
  // DM: quién está en terreno peligroso y espera que decida el daño ([{ clave, nombre, tipo, ref }]) y el último daño que puso
  const [peligros, setPeligros] = useState([])
  const [danoPeligro, setDanoPeligro] = useState(5)
  // DM: qué terreno pinta la herramienta de terrenos, y si lo pone o lo borra
  const [terreno, setTerreno] = useState({ tipo: 'dificil', borrar: false })
  const [oport, setOport] = useState(null)   // { turno, quien, nombre, ref, con: [{ clave, tipo, ref, nombre }] }: alguien se aleja de lo mío
  // DM: la figura que pinta al arrastrar con la herramienta de figuras
  const [figura, setFigura] = useState({ forma: 'circulo', color: COLORES_FIGURA[0], relleno: false })
  const [herr, setHerr] = useState(null)   // DM: null (mover tokens) | 'revelar' | 'tapar' | 'zona' | 'quitarZona' | 'medir'
  const [seleccion, setSeleccion] = useState(null)
  const [cuadricula, setCuadricula] = useState(true)
  const [biblioteca, setBiblioteca] = useState(false)
  const [verMapa, setVerMapa] = useState(true)   // jugador: el mapa o la mesa de siempre
  // La revelación: cada vez que el DM muestra el mapa, y cuando la repite
  const rev = useRevelacion({ partida: id, mapa, visible, listo, senal: revelacion })
  useEffect(() => { if (rev.tanda != null) setVerMapa(true) }, [rev.tanda])
  const [ocupada, setOcupada] = useState(null)   // { texto, at }: no se pudo soltar ahí
  const avisar = (texto) => setOcupada(o => ({ texto, at: (o?.at || 0) + 1 }))
  const [viendo, setViendo] = useState(null)     // clave de la ficha ajena que se mira en grande
  const mapaId = mapa?.id ?? null
  // Solo en la sala del jugador: de ahí sale el atacar directo
  const jugador = useContext(JugadorContext)
  const atacar = !isMaster && personajeId != null && jugador?.atacarA
    ? (f, con = null, extra = undefined) => {
        const o = jugador.partidaApiRef?.current?.getObjetivos?.().find(x => String(x.uid) === String(f.ref))
        if (o) jugador.atacarA(o, con, extra)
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
  const bitsDificil = useMemo(() => (dificil ? leerCapa(dificil, colsMapa, filasMapa) : null), [dificil, colsMapa, filasMapa])
  // Muros: no se pasa ni se ve a través
  const bitsMuro = useMemo(() => (muro ? leerCapa(muro, colsMapa, filasMapa) : null), [muro, colsMapa, filasMapa])
  // Agua (el doble a quien no nada ni vuela), peligro (el DM decide el daño), cobertura (desventaja a distancia) y abismo (solo volando)
  const bitsAgua = useMemo(() => (agua ? leerCapa(agua, colsMapa, filasMapa) : null), [agua, colsMapa, filasMapa])
  const bitsPeligro = useMemo(() => (peligro ? leerCapa(peligro, colsMapa, filasMapa) : null), [peligro, colsMapa, filasMapa])
  const bitsCobertura = useMemo(() => (cobertura ? leerCapa(cobertura, colsMapa, filasMapa) : null), [cobertura, colsMapa, filasMapa])
  const bitsAbismo = useMemo(() => (abismo ? leerCapa(abismo, colsMapa, filasMapa) : null), [abismo, colsMapa, filasMapa])
  const terrenos = useMemo(() => ({ agua: bitsAgua, peligro: bitsPeligro, cobertura: bitsCobertura, abismo: bitsAbismo }), [bitsAgua, bitsPeligro, bitsCobertura, bitsAbismo])
  // Con qué modo se mueve cada ficha que tiene varios (caminar, volar…): por defecto, el más rápido
  const [modos, setModos] = useState({})
  const fichas = useMemo(() => (isMaster ? todas : sinLoTapado(todas, bitsNiebla, colsMapa)), [isMaster, todas, bitsNiebla, colsMapa])

  // ── Movimiento por turno (lo mismo que valida el servidor) ──
  // En combate, quien está en la iniciativa solo mueve en su turno y hasta
  // donde le alcanza la velocidad; el camino pasa por los compañeros pero no
  // por lo del DM. El alcance del jugador no cuenta con las zonas prohibidas,
  // que no ve: si suelta en una, se lo dice el servidor. Al DM no se le frena:
  // en el turno de alguien ve hasta dónde llegaría.
  const combate = enCombate(iniciativa)
  const turnoClave = combate ? claveTurno(iniciativa) : null
  const yo = user?.user_id
  const participo = combate && (iniciativa.participantes || []).some(p => !p.es_master && String(p.user_id) === String(yo))
  const miTurno = combate && !!turno && !turno.es_master && String(turno.user_id) === String(yo)
  const reglasDe = useCallback((f) => {
    const revelada = (c, r) => huellaEnCapa(bitsNiebla, colsMapa, c, r, f.lado, true)
    const enMuro = (c, r) => !!bitsMuro && huellaEnCapa(bitsMuro, colsMapa, c, r, f.lado, false)
    const enAbismo = (c, r) => !!bitsAbismo && huellaEnCapa(bitsAbismo, colsMapa, c, r, f.lado, false)
    // Sobre un abismo solo se queda lo que vuela
    const vuela = (f.vels || []).some(v => MODOS_AEREOS.includes(v.modo))
    const niebla = isMaster ? () => null : (c, r) => (!revelada(c, r) ? tm('sinRevelar') : enMuro(c, r) ? tm('muro') : enAbismo(c, r) && !vuela ? tm('abismo') : null)
    // Invocar: el Pokémon aparece a 30 ft o menos de su entrenador (ya colocado) y a su vista
    if (!isMaster && f.tipo === 'pokemon' && !f.token) {
      const ent = fichas.find(x => x.mia && x.tipo === 'personaje' && x.token)
      if (!ent) return { veto: () => tm('primeroEntrenador') }
      const a = { ...ent.token, lado: ent.lado }, max = Math.floor(RANGO_INVOCAR / (mapa.ftCelda || 5))
      const cerca = (c, r) => casillasEntre(a, { col: c, fila: r, lado: f.lado }) <= max && lineaLibre(bitsMuro, colsMapa, a, { col: c, fila: r, lado: f.lado })
      const lista = []
      for (let r = Math.max(0, a.fila - max - f.lado); r < Math.min(filasMapa, a.fila + a.lado + max + 1); r++) {
        for (let c = Math.max(0, a.col - max - f.lado); c < Math.min(colsMapa, a.col + a.lado + max + 1); c++) {
          if (cabe(mapa, c, r, f.lado) && cerca(c, r) && !niebla(c, r)) for (let y = r; y < r + f.lado; y++) for (let x = c; x < c + f.lado; x++) lista.push({ col: x, fila: y })
        }
      }
      return { alcance: capaDeCasillas(lista, colsMapa, filasMapa), veto: (c, r) => niebla(c, r) || (cerca(c, r) ? null : tm('lejosDelEntrenador', { ft: RANGO_INVOCAR })) }
    }
    const limitado = isMaster ? combate && f.enTurno : participo
    if (!limitado || !f.token || f.vel == null) return isMaster ? null : { veto: niebla }
    if (!isMaster && !miTurno) return { veto: () => tm('noEsTuTurno'), resto: 0 }
    if (f.inmovil && !isMaster) return { veto: () => tm('inmovil'), resto: 0 }
    if (f.derribado && !isMaster) return { veto: () => tm('derribado'), resto: 0 }
    const ft = mapa.ftCelda || 5
    // El modo elegido (o el más rápido); Paralizado a la mitad; si corrió este turno, el doble
    const modo = (f.vels.find(v => v.modo === modos[f.clave]) || f.vels.reduce((a, b) => (b.ft > (a?.ft ?? 0) ? b : a), null))?.modo ?? null
    const vel = f.vels.length
      ? piesDeTurno(f.vels, modo, { mitad: velocidadAMitad(f.estados), corrio: f.corrio && f.turnoMov === turnoClave })
      : (velocidadAMitad(f.estados) ? Math.floor(f.vel / 2) : f.vel)
    const resto = Math.max(0, vel - (f.turnoMov === turnoClave ? f.usado : 0))
    const aereo = MODOS_AEREOS.includes(modo)
    const lento = bitsDificil && !aereo
    const mojado = bitsAgua && !MODOS_AGUA.includes(modo)
    // Cortan el paso los del otro bando: al jugador, lo del DM; a lo del DM, los jugadores.
    // Quien va por el aire pasa por encima de todos (los muros sí lo paran)
    const rivales = MODOS_AEREOS.includes(modo) ? [] : fichas.filter(x => x.token && x.clave !== f.clave && (x.tipo === 'campo') !== (f.tipo === 'campo'))
      .map(x => ({ col: x.token.col, fila: x.token.fila, lado: x.lado }))
    const dist = alcance({
      cols: colsMapa, filas: filasMapa, desde: f.token, max: Math.floor(resto / ft),
      // Diagonales 5-10-5: lo que ya lleva este turno
      diag: f.turnoMov === turnoClave ? f.diag : 0,
      paso: (c, r) => cabe(mapa, c, r, f.lado) && (isMaster || revelada(c, r)) && !enMuro(c, r) && (aereo || !enAbismo(c, r)) && !rivales.some(o => seSolapan({ col: c, fila: r, lado: f.lado }, o)),
      costo: lento || mojado ? (c, r) => ((lento && huellaEnCapa(bitsDificil, colsMapa, c, r, f.lado, false)) || (mojado && huellaEnCapa(bitsAgua, colsMapa, c, r, f.lado, false)) ? 2 : 1) : null,
    })
    // Los muros que caen dentro de lo que puede moverse: al jugador solo esos se le pintan enteros
    let muroCerca = null
    if (!isMaster && bitsMuro) {
      const max = Math.floor(resto / ft), a = { ...f.token, lado: f.lado }, lista = []
      for (let r = Math.max(0, a.fila - max); r < Math.min(filasMapa, a.fila + a.lado + max); r++) {
        for (let c = Math.max(0, a.col - max); c < Math.min(colsMapa, a.col + a.lado + max); c++) {
          if (enCapa(bitsMuro, colsMapa, c, r) && casillasEntre(a, { col: c, fila: r }) <= max) lista.push({ col: c, fila: r })
        }
      }
      if (lista.length) muroCerca = capaDeCasillas(lista, colsMapa, filasMapa)
    }
    return {
      resto, modo, muroCerca, alcance: capaDeAlcance(dist, colsMapa, filasMapa, f.lado),
      veto: isMaster ? () => null : (c, r) => niebla(c, r) || (dist[r * colsMapa + c] < 0 ? tm('noAlcanza') : null),
    }
  }, [isMaster, combate, participo, miTurno, turnoClave, mapa, fichas, bitsNiebla, bitsDificil, bitsMuro, bitsAgua, bitsAbismo, modos, colsMapa, filasMapa])
  // ── Fuera de tu turno no se ataca (solo con mapa y en combate, a quien está en la iniciativa) ──
  const setBloqueoAtaque = jugador?.setBloqueoAtaque
  const frenado = !isMaster && mapaId != null && participo && !miTurno
  useEffect(() => {
    if (!setBloqueoAtaque) return
    setBloqueoAtaque(frenado ? tm('noEsTuTurno') : null)
    return () => setBloqueoAtaque(null)
  }, [setBloqueoAtaque, frenado])

  // …ni con la casilla ya gastada: en mi turno, la sala del jugador sabe cuáles llevo marcadas
  const setCasillasMapa = jugador?.setCasillasMapa
  const misCasillas = !isMaster && mapaId != null && participo && miTurno ? casillasDe(iniciativa, `u${yo}`) : null
  const gastadas = misCasillas ? ['accion', 'adicional', 'reaccion'].filter(k => misCasillas[k]).join(',') : ''
  useEffect(() => {
    if (!setCasillasMapa) return
    setCasillasMapa(gastadas)
    return () => setCasillasMapa('')
  }, [setCasillasMapa, gastadas])
  // Desde el icono del mapa: el entrenador ataca con la acción; el Pokémon, con la acción o la adicional
  const sinAccion = gastadas.split(',').includes('accion'), sinAdicional = gastadas.split(',').includes('adicional')
  const motivoTrainer = frenado ? tm('noEsTuTurno') : sinAccion ? tm('sinAccion') : null
  const motivoPokemon = frenado ? tm('noEsTuTurno') : sinAccion && sinAdicional ? tm('sinAccion') : null

  // La sala del jugador sabe si el mapa se está viendo (para su ojito de esconder los iconos propios)
  const setMapaALaVista = jugador?.setMapaALaVista
  useEffect(() => {
    if (!setMapaALaVista || isMaster) return
    setMapaALaVista(mapaId != null && verMapa)
    // El mapa ocupa toda la pantalla: al abrirse, los iconos de los lados se esconden (él decide si los saca)
    if (mapaId != null && verMapa) esconderIconos?.()
    return () => setMapaALaVista(false)
  }, [setMapaALaVista, isMaster, mapaId, verMapa, esconderIconos])

  // ── Sin movimiento: la casilla «Mov.» de arriba se marca sola ──
  // Cuando a todo lo mío que está en el mapa (entrenador y Pokémon) no le queda ni una casilla.
  const mias = isMaster ? [] : fichas.filter(f => f.mia && f.token && f.vel != null)
  const restoMejor = (f) => (f.inmovil ? 0 : Math.max(0, piesDeTurno(f.vels, null, { mitad: velocidadAMitad(f.estados), corrio: f.corrio && f.turnoMov === turnoClave }) - (f.turnoMov === turnoClave ? f.usado : 0)))
  const agotado = miTurno && mias.length > 0 && mias.every(f => restoMejor(f) < (mapa?.ftCelda || 5))
  const movMarcado = useRef(null)
  useEffect(() => {
    if (!agotado || movMarcado.current === turnoClave) return
    movMarcado.current = turnoClave
    if (!casillasDe(iniciativa, `u${yo}`).movimiento) jugador?.partidaApiRef?.current?.gastarCasilla?.('movimiento', tm('sinMovimiento'))
  }, [agotado, turnoClave, iniciativa, yo, jugador])

  // ── Ataque de oportunidad: alguien del otro bando se aleja de lo mío ──
  // Al jugador se le ofrece si le queda la reacción; al DM, siempre (él lleva la cuenta de lo suyo).
  useEffect(() => {
    alOportunidadRef.current = (token, lista) => {
      if (!combate) return
      const quien = todas.find(f => f.tipo === token.tipo && String(f.ref) === String(token.ref))
      if (!quien) return
      const con = lista.map(o => todas.find(f => f.tipo === o.tipo && String(f.ref) === String(o.ref)))
        .filter(f => f && (isMaster ? f.tipo === 'campo' : f.mia && f.tipo !== 'campo'))
        .map(f => ({ clave: f.clave, tipo: f.tipo, ref: f.ref, nombre: f.nombre }))
      if (!con.length) return
      if (!isMaster && (!participo || casillasDe(iniciativa, `u${yo}`).reaccion)) return
      setVerMapa(true)   // si estaba mirando la mesa, que lo vea
      setOport({ turno: turnoClave, quien, con })
    }
  })
  const oportunidad = oport && oport.turno === turnoClave ? oport : null

  // ── Terreno peligroso: al DM se le avisa cuando alguien entra, y al empezar su turno dentro; él pone el daño ──
  const enPeligro = (f) => !!f?.token && !!bitsPeligro && huellaEnCapa(bitsPeligro, colsMapa, f.token.col, f.token.fila, f.lado, false)
  const apuntarPeligro = (f) => setPeligros(l => (l.some(x => x.clave === f.clave) ? l : [...l, { clave: f.clave, nombre: f.nombre, tipo: f.tipo, ref: f.ref }]))
  useEffect(() => {
    alPeligroRef.current = (token) => {
      if (!isMaster) return
      const f = todas.find(x => x.tipo === token.tipo && String(x.ref) === String(token.ref))
      if (f) apuntarPeligro(f)
    }
  })
  const enTurnoDentro = isMaster && combate ? todas.filter(f => f.enTurno && enPeligro(f)).map(f => f.clave).join(',') : ''
  useEffect(() => {
    if (!enTurnoDentro || !turnoClave) return
    for (const clave of enTurnoDentro.split(',')) { const f = todas.find(x => x.clave === clave); if (f) apuntarPeligro(f) }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar el turno (o quién está dentro al empezarlo)
  }, [turnoClave])
  const peligroActual = isMaster ? peligros[0] || null : null

  // ── Zonas que duran (lib/zonasMapa.js): el área de un movimiento con duración, pintada mientras le queden rondas ──
  const efectosLista = useMemo(() => Object.values(efectosPorClave || {}).flat(), [efectosPorClave])
  const { zonasVivas, nubes } = useZonasMapa({ efectos: efectosLista, mapaId, cols: colsMapa, filas: filasMapa, ronda: rondaActual })
  // Al DM se le avisa cuando la zona le hace algo a alguien: al entrar, al empezar su turno dentro o al terminarlo,
  // según lo que diga el movimiento (lib/zonasMapa.js › reglaDeZona). Una zona sin nada de eso solo se pinta.
  const [avisosZona, setAvisosZona] = useState([])   // [{ clave, ficha, nombre, zona, motivo: 'entra' | 'turno' | 'fin' }]
  // El movimiento entero de cada zona (para saber cómo se resuelve): solo el DM, una vez por movimiento
  const [movesZona, setMovesZona] = useState({})
  const idsMoveZona = isMaster ? [...new Set(zonasVivas.map(z => z.efecto.movimiento?.move_id).filter(x => x != null))].join(',') : ''
  useEffect(() => {
    for (const idMove of idsMoveZona ? idsMoveZona.split(',') : []) {
      if (movesZona[idMove]) continue
      apiFetch(`/moves/${idMove}`).then(r => (r.ok ? r.json() : null)).then(m => { if (m?.move_name) setMovesZona(x => ({ ...x, [idMove]: m })) }).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar qué zonas hay
  }, [idsMoveZona])
  const moveDeZona = (z) => movesZona[z.efecto.movimiento?.move_id] || null
  const reglaZona = (z) => reglaDeZona(moveDeZona(z) || { move_name: z.nombre, move_description: z.descripcion })
  // Una vez por turno a cada quien: lo avisado en este turno y en el anterior (para el «al terminar su turno»)
  const avisadoTurno = useRef({ ahora: new Set(), antes: new Set() })
  const avisarZona = (f, z, motivo) => {
    const k = `${z.id}:${f.clave}`
    const visto = avisadoTurno.current
    if ((motivo === 'fin' ? visto.antes : visto.ahora).has(k)) return
    const regla = reglaZona(z)
    if (!(motivo === 'entra' ? regla.cuando.entra : motivo === 'fin' ? regla.cuando.fin : regla.cuando.inicio)) return
    // A quién no le toca: los del bando que el movimiento deja fuera, los del tipo inmune y, si sale de quien la lanzó, él mismo
    const ent = f.tipo === 'campo' ? activePokemons.find(x => String(x.uid) === String(f.ref)) : null
    const suyo = f.tipo === 'pokemon' ? (party || []).flatMap(c => c.pokemons || []).find(pk => String(pk.id_personaje_pokemon) === String(f.ref)) : null
    if (!zonaAfecta(regla, z.datos?.bando, f.tipo === 'campo' ? 'd' : 'j', ent ? [ent.type1, ent.type2] : suyo ? [suyo.pokemon_type_1, suyo.pokemon_type_2] : [])) return
    if (z.area.forma === 'radio' && regla.quienes !== 'aliados' && z.origenNombre && f.nombre === z.origenNombre) return
    ;(motivo === 'fin' ? visto.antes : visto.ahora).add(k)
    setAvisosZona(l => (l.some(x => x.clave === k) ? l : [...l, { clave: k, ficha: { tipo: f.tipo, ref: f.ref, nombre: f.nombre }, nombre: f.nombre, zona: z, motivo }]))
  }
  const dondeAntes = useRef(new Map())   // clave de ficha → 'col,fila' de la última vez
  useEffect(() => {
    const antes = dondeAntes.current, ahora = new Map()
    for (const f of todas) {
      if (!f.token) continue
      ahora.set(f.clave, `${f.token.col},${f.token.fila}`)
      const previa = antes.get(f.clave)
      if (!isMaster || !combate || !previa || previa === ahora.get(f.clave)) continue
      const [col, fila] = previa.split(',').map(Number)
      for (const z of zonasVivas) if (pisaZona(z.casillas, f.token, f.lado) && !pisaZona(z.casillas, { col, fila }, f.lado)) avisarZona(f, z, 'entra')
    }
    dondeAntes.current = ahora
  // eslint-disable-next-line react-hooks/exhaustive-deps -- al moverse alguien
  }, [todas])
  // De quién es el turno en curso: se anota cada vez (las fichas llegan después que el turno) y al cambiar el turno se compara
  const turnoVisto = useRef({ clave: null, deQuien: new Set() })
  useEffect(() => {
    const previo = turnoVisto.current
    turnoVisto.current = { clave: turnoClave, deQuien: new Set(todas.filter(f => f.enTurno).map(f => f.clave)) }
    if (previo.clave === turnoClave) return
    avisadoTurno.current = { ahora: new Set(), antes: avisadoTurno.current.ahora }
    // (al entrar a la sala no se avisa: solo cuando el turno cambia de verdad)
    if (!isMaster || !combate || !turnoClave || previo.clave == null) return
    for (const f of todas) {
      if (!f.token) continue
      for (const z of zonasVivas) {
        if (!pisaZona(z.casillas, f.token, f.lado)) continue
        if (previo.deQuien.has(f.clave) && !f.enTurno) avisarZona(f, z, 'fin')
        if (f.enTurno && !previo.deQuien.has(f.clave)) avisarZona(f, z, 'turno')
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- al cambiar el turno o las fichas
  }, [turnoClave, todas])
  // (una zona que ya se acabó no avisa)
  const avisoZona = isMaster ? avisosZona.find(a => zonasVivas.some(z => z.id === a.zona.id)) || null : null
  const reglaAviso = avisoZona ? reglaZona(avisoZona.zona) : null
  const cerrarAvisoZona = () => setAvisosZona(l => l.filter(a => a.clave !== avisoZona.clave))
  const atacarOportunidad = (c) => {
    setOport(null)
    // DM: gasta la reacción de esa criatura (una por ronda) y ataca con ella
    if (isMaster) {
      accionToken('reaccion', 'campo', c.ref)
      const q = oportunidad.quien
      // Se abre su ataque ya apuntado a quien se alejó; si no se pudo (sin ficha), queda su tarjeta a la vista
      if (!atacarOportunidadDm?.(c.ref, { tipo: q.tipo, ref: q.ref, nombre: q.nombre })) setSeleccion(c.clave)
      return
    }
    jugador?.partidaApiRef?.current?.gastarCasilla?.('reaccion', tm('oportunidad'))
    atacar?.(oportunidad.quien, c.tipo === 'pokemon' ? 'pokemon' : 'trainer', { oportunidad: tm('soloMelee') })
  }
  // Con quién se ataca desde el icono: el Pokémon que está fuera o el entrenador
  const atacantes = !isMaster && pokemonInvocado
    ? [{ con: 'pokemon', nombre: todas.find(f => f.mia && f.tipo === 'pokemon')?.nombre || tm('pokemon'), bloqueo: motivoPokemon },
       { con: 'trainer', nombre: todas.find(f => f.mia && f.tipo === 'personaje')?.nombre || tm('entrenador'), bloqueo: motivoTrainer }]
    : null
  const bloqueoAtacar = isMaster ? null : pokemonInvocado ? (motivoPokemon && motivoTrainer) : motivoTrainer

  // ── Alcance de los ataques y áreas (lib/alcance.js: los paneles de ataque preguntan aquí) ──
  // De quién se habla: 'pokemon' | 'trainer' (lo propio del jugador) o { campo: uid } (lo del DM)
  const fichaDe = (con) => (con?.campo != null
    ? todas.find(f => f.tipo === 'campo' && String(f.ref) === String(con.campo))
    : todas.find(f => f.mia && f.tipo === (con === 'pokemon' ? 'pokemon' : 'personaje'))) || null
  // Y a quién: lo del DM (uid) visto por el jugador, o el entrenador / Pokémon de un jugador visto por el DM
  const fichaObjetivo = (o) => (o.tipo === 'trainer' ? todas.find(f => f.tipo === 'personaje' && String(f.ref) === String(o.id_personaje))
    : o.id_personaje_pokemon != null ? todas.find(f => f.tipo === 'pokemon' && String(f.ref) === String(o.id_personaje_pokemon))
    : todas.find(f => f.tipo === 'campo' && String(f.ref) === String(o.uid))) || null
  // `libre`: quien lanza no tiene ficha en el mapa, así que primero se toca desde dónde sale (`origen`)
  const [apunta, setApunta] = useState(null)   // { quien, libre, origen, alcance, titulo, dir, fuera: Set de claves desmarcadas, resolver }
  const tableroRef = useRef(null)
  const areaLanzada = useRef(null)   // el área confirmada, hasta que el ataque termina y se remata con su animación
  useEffect(() => {
    tableroRef.current = {
      rematar: (tipo, zona = null) => {
        const a = areaLanzada.current; areaLanzada.current = null
        if (!a) return
        rematarArea(a, tipo)
        // Con iniciativa, lo que dura (Hail, Smog, un terreno…) deja su área pintada hasta que se le acaben las rondas
        const rondas = combate && zona?.move ? rondasDeZona(zona.move) : null
        const clave = rondas ? claveZona(mapaId, a, tipo, { ...(zona.datos || {}), bando: isMaster ? 'd' : 'j' }) : null
        if (clave) ponerEfecto?.({ nombre: zona.move.move_name, descripcion: zona.move.move_description || null, rondas, objetivo_clave: clave, objetivo_nombre: tm('zona.titulo'), origen_nombre: zona.quien || null })
      },
      puesto: (con) => !!fichaDe(con)?.token,
      // Varios objetivos sin área: un tiro a cada uno, desde quien lanza
      rematarVarios: (con, claves, tipo) => { const q = fichaDe(con); if (q?.token && claves?.length) rematarArea({ varios: true, origen: { ...q.token, lado: q.lado }, claves }, tipo) },
      veto: (con, objetivo, al) => {
        const a = fichaDe(con), b = fichaObjetivo(objetivo)
        if (!a?.token || !b?.token) return null
        const ha = { ...a.token, lado: a.lado }, hb = { ...b.token, lado: b.lado }
        // Un muro en medio no deja, llegue o no llegue
        if (!lineaLibre(bitsMuro, colsMapa, ha, hb)) return tm('sinVision')
        if (!al) return null
        const ft = casillasEntre(ha, hb) * (mapa?.ftCelda || 5)
        return ft > al.ft ? tm('fueraDeAlcance', { ft, max: al.ft }) : null
      },
      // Más allá del alcance normal del arma (pero dentro del largo): se ataca con desventaja
      lejos: (con, objetivo, al) => {
        const a = fichaDe(con), b = fichaObjetivo(objetivo)
        if (!a?.token || !b?.token) return null
        const ft = casillasEntre({ ...a.token, lado: a.lado }, { ...b.token, lado: b.lado }) * (mapa?.ftCelda || 5)
        return ft > al.normal && ft <= al.ft ? tm('largaDistancia', { ft, normal: al.normal }) : null
      },
      // Cobertura (hierba alta, humo): a quien está dentro, los ataques a distancia le van con desventaja
      cubierto: (objetivo) => {
        const b = fichaObjetivo(objetivo)
        return b?.token && bitsCobertura && huellaEnCapa(bitsCobertura, colsMapa, b.token.col, b.token.fila, b.lado, false) ? tm('aCubierto', { nombre: b.nombre }) : null
      },
      // DM: de una lista de objetivos (entrenadores y sus Pokémon), cuáles cubrió el área que acaba de apuntar
      enArea: (o, cubiertos) => { const f = fichaObjetivo(o); return !!f && cubiertos.includes(f.clave) },
      // Con el mapa a la vista del jugador, de lo del DM solo se ataca lo que tiene token visible
      // (lo que está bajo la niebla ni siquiera le llega). El DM ve y ataca todo.
      ve: (o) => isMaster || !verMapa || o.tipo === 'otro' || o.uid == null || fichas.some(f => f.tipo === 'campo' && f.token && String(f.ref) === String(o.uid)),
      apuntar: (con, al, titulo) => {
        const quien = fichaDe(con)
        // Sin ficha en el mapa se apunta igual: se elige a mano desde dónde sale (o se sigue «sin mapa»)
        const libre = !quien?.token
        if (libre && !isMaster && !visible) return undefined   // el jugador no ve el mapa: sigue como siempre
        setVerMapa(true); setSeleccion(null); setViendo(null)
        return new Promise(resolver => setApunta({ quien: quien?.clave ?? null, libre, origen: null, alcance: al, titulo, dir: null, fuera: new Set(), resolver }))
      },
    }
  })
  useEffect(() => {
    if (mapaId == null) return
    const t = { veto: (...a) => tableroRef.current.veto(...a), apuntar: (...a) => tableroRef.current.apuntar(...a), ve: (o) => tableroRef.current.ve(o), lejos: (...a) => tableroRef.current.lejos?.(...a), cubierto: (o) => tableroRef.current.cubierto?.(o) ?? null, enArea: (...a) => tableroRef.current.enArea?.(...a) ?? true, rematar: (...a) => tableroRef.current.rematar?.(...a), puesto: (con) => !!tableroRef.current.puesto?.(con), rematarVarios: (...a) => tableroRef.current.rematarVarios?.(...a) }
    ponerTablero(t)
    return () => quitarTablero(t)
  }, [mapaId])
  // Lo que cubre el área que se apunta, y a quién
  const quienApunta = apunta && !apunta.libre ? fichas.find(f => f.clave === apunta.quien && f.token) || null : null
  // Desde dónde sale: la ficha de quien lanza o, sin ficha, la casilla que se tocó
  const origenApunta = !apunta ? null : apunta.libre ? apunta.origen : quienApunta ? { ...quienApunta.token, lado: quienApunta.lado } : null
  const areaPropia = origenApunta
    ? { forma: apunta.alcance.forma, casillas: Math.floor(apunta.alcance.ft / (mapa?.ftCelda || 5)), origen: origenApunta, dir: apunta.dir, cuadro: !!apunta.alcance.cuadro }
    : null
  const casillasArea = areaPropia ? casillasDeArea({ ...areaPropia, cols: colsMapa, filas: filasMapa }) : null
  const cubiertos = casillasArea
    // Lo que queda detrás de un muro no lo alcanza
    // A todos los que caen dentro, del bando que sean (menos quien lo lanza): al aliado se le puede desmarcar
    ? fichas.filter(f => f.token && f.clave !== apunta.quien && casillasArea.some(c => seSolapan(c, { ...f.token, lado: f.lado }))
        // (lo que cae en un punto se mide desde ese punto, no desde quien lo lanza)
        && lineaLibre(bitsMuro, colsMapa, areaPropia.forma === 'punto' ? { col: apunta.dir.col, fila: apunta.dir.fila, lado: 1 } : origenApunta, { ...f.token, lado: f.lado }))
    : []
  const areaVista = areaPropia || areaAjena
  const bitsArea = useMemo(
    () => (areaVista ? capaDeCasillas(casillasDeArea({ ...areaVista, cols: colsMapa, filas: filasMapa }), colsMapa, filasMapa) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el área cambia con su dirección y su origen, no con el objeto
    [areaVista?.forma, areaVista?.casillas, areaVista?.cuadro, areaVista?.origen?.col, areaVista?.origen?.fila, areaVista?.origen?.lado, areaVista?.dir?.dx, areaVista?.dir?.dy, areaVista?.dir?.col, areaVista?.dir?.fila, colsMapa, filasMapa])
  // Los demás ven hacia dónde se apunta
  const claveArea = areaPropia ? `${areaPropia.dir?.dx},${areaPropia.dir?.dy},${areaPropia.dir?.col},${areaPropia.dir?.fila}` : null
  useEffect(() => {
    if (!areaPropia) return
    mostrarArea(areaPropia)
    return () => mostrarArea(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar de dirección o al terminar
  }, [claveArea, mostrarArea])
  const cerrarApunta = (confirma) => {
    const a = apunta
    setApunta(null)
    if (!a) return
    areaLanzada.current = confirma === true ? areaPropia : null
    // «Sin mapa»: no se apunta; quien lanza elige a sus objetivos de la lista, como cuando no hay tablero
    if (confirma === 'lista') return a.resolver({ sinMapa: true })
    if (!confirma) return a.resolver(null)
    const dentro = cubiertos.filter(f => !a.fuera.has(f.clave))
    // DM: le sirve saber a quién cubrió, para atacarlos uno por uno desde su ventana
    if (isMaster) return a.resolver({ cubiertos: dentro.map(f => f.clave), nombres: dentro.map(f => f.nombre) })
    const lista = jugador?.partidaApiRef?.current?.getObjetivos?.() || []
    // Lo del DM va como siempre; a los de la mesa (fuego amigo) los resuelve el DM con la ficha de cada uno
    const objetivos = dentro.map(f => (f.tipo === 'campo'
      ? lista.find(o => String(o.uid) === String(f.ref))
      : { clave: `aliado-${f.clave}`, tipo: 'aliado', de: f.tipo === 'pokemon' ? 'pokemon' : 'trainer', id_personaje: f.dueno, id_personaje_pokemon: f.tipo === 'pokemon' ? f.ref : null,
          nombre: f.nombre, nombreChat: f.tipo === 'pokemon' && f.duenoNombre ? `${f.nombre} (de ${f.duenoNombre})` : f.nombre, sprite: f.imagen || null, uid: null })).filter(Boolean)
    a.resolver({ objetivos, nota: null })
  }
  // Si quien apunta desaparece del mapa (o el mapa se va), se cancela
  useEffect(() => { if (apunta && !apunta.libre && !quienApunta) { apunta.resolver(null); setApunta(null) } }, [apunta, quienApunta])
  useEffect(() => () => { tableroRef.current = { veto: () => null, apuntar: () => undefined, ve: () => true } }, [])

  const HERRAMIENTAS = {
    revelar:    { tipo: 'rect', color: '#30D158', onRect: r => pintar('niebla', true, r) },
    tapar:      { tipo: 'rect', color: '#8E8E93', onRect: r => pintar('niebla', false, r) },
    zona:       { tipo: 'rect', color: '#FF453A', onRect: r => pintar('zonas', true, r) },
    quitarZona: { tipo: 'rect', color: '#FF9F0A', onRect: r => pintar('zonas', false, r) },
    terreno:    { tipo: 'rect', color: terreno.borrar ? '#FF453A' : COLOR_TERRENO[terreno.tipo], onRect: r => pintar(terreno.tipo, !terreno.borrar, r) },
    figura:     { tipo: 'rect', color: figura.color, onRect: r => dibujar([...figuras, { ...figura, ...r }]) },
    borrarFigura: { tipo: 'rect', color: '#FF453A', onRect: r => dibujar(figuras.filter(g => !(g.col < r.col + r.ancho && r.col < g.col + g.ancho && g.fila < r.fila + r.alto && r.fila < g.fila + g.alto))) },
    medir:      { tipo: 'regla', onRegla: medir },
  }
  const herramienta = isMaster && herr ? HERRAMIENTAS[herr] : null

  const elegida = fichas.find(f => f.clave === seleccion && f.mia) || null
  const reglasElegida = elegida ? reglasDe(elegida) : null
  const restoElegida = reglasElegida?.resto ?? null
  const modoElegida = reglasElegida?.modo ?? null
  // Correr: en combate, con token, sin haber corrido ya este turno; el jugador solo en su turno
  const puedeCorrer = !!elegida?.token && combate && !elegida.inmovil && !(elegida.corrio && elegida.turnoMov === turnoClave)
    && (isMaster ? elegida.enTurno : miTurno && participo)
  // Retirarse: igual que correr, una vez por turno; ese turno no provoca ataques de oportunidad
  const puedeRetirar = !!elegida?.token && combate && !elegida.inmovil && !(elegida.retiro && elegida.turnoMov === turnoClave)
    && (isMaster ? elegida.enTurno : miTurno && participo)
  // Levantarse de Derribado (media velocidad): el jugador lo suyo, el DM lo suyo
  const puedeLevantar = !!elegida?.token && elegida.derribado && (isMaster ? elegida.tipo === 'campo' : true)
  // Al DM no le salen los jugadores ni sus Pokémon: cada uno se coloca donde quiera
  const bandeja = fichas.filter(f => f.mia && !f.token && (!isMaster || f.tipo === 'campo'))
  const mirada = viendo ? fichas.find(f => f.clave === viendo && f.token) || null : null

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
    // Un Pokémon aparece junto a su entrenador; lo demás, hacia el centro del mapa
    const ent = !isMaster && f.tipo === 'pokemon' ? fichas.find(x => x.mia && x.tipo === 'personaje' && x.token) : null
    const libre = casillaLibreCerca(mapa, fichas.filter(x => x.token).map(x => ({ ...x.token, tipo: x.tipo, ref: x.ref, lado: x.lado })), ent ? ent.token.col : Math.floor(cols / 2), ent ? ent.token.fila : Math.floor(filas / 2), f.lado)
    if (libre) { mover(f.tipo, f.ref, libre.col, libre.fila, f.lado); setSeleccion(null) }
  }

  const panel = isMaster && huecoPanel && listo
    ? createPortal(<PanelDm mapa={mapa} visible={visible} onMostrar={mostrar} onRevelar={revelar} combate={combate} onMapas={() => setBiblioteca(true)} onQuitar={() => poner(null)} onPintar={pintar}
      onEspectador={() => window.open(`/master-partida/${id}/tv`, '_blank', 'noopener')} />, huecoPanel)
    : null
  // Al body: sin mapa en la mesa esta pieza vive en un hueco escondido
  const ventana = biblioteca && isMaster
    ? createPortal(<BibliotecaMapas idPartida={id} activoId={mapaId} onPoner={poner} onCambio={avisarCambio} onCerrar={() => setBiblioteca(false)} />, document.body)
    : null

  if (!mapa) return <>{panel}{ventana}</>

  const vista = (
    <VistaMapa nubes={nubes} onQuitarNube={isMaster ? sacarEfecto : null} areaFx={areaFx} mapa={mapa} fichas={fichas} seleccion={seleccion} onSeleccion={setSeleccion} cuadricula={isMaster && cuadricula}
      golpeados={golpeados}
      onMover={(f, col, fila) => mover(f.tipo, f.ref, col, fila, f.lado, reglasDe(f)?.modo ?? null)} dificil={bitsDificil} muro={bitsMuro} terrenos={terrenos} figuras={figuras} onOcupada={(texto) => setOcupada({ texto: texto || tm('casillaOcupada'), at: Date.now() })}
      muroTenue={!isMaster} sinCasillas={!isMaster} revelando={rev.estallo} niebla={bitsNiebla} velo={isMaster ? 'parcial' : 'total'} zonas={isMaster ? bitsZonas : null} reglasDe={reglasDe}
      regla={regla} herramienta={herramienta} onVer={f => setViendo(f.clave)} pinPropias={!isMaster} area={bitsArea} efectosPorClave={efectosPorClave} ronda={rondaActual}
      // Jugador: dejar presionado su entrenador o su Pokémon abre su panel de combate
      onMantener={!isMaster && jugador?.openTrainerControl ? (f) => (f.tipo === 'pokemon' ? jugador.openPokemonControl : jugador.openTrainerControl)?.() : null}
      // `paso`: el ratón solo pasa por encima (adelanta cómo quedaría). El clic o el toque lo deja fijo, y
      // desde ahí el ratón ya no lo mueve: se puede ir tranquilo al botón de lanzar. Otro clic lo cambia.
      onApuntar={apunta && apunta.libre && !apunta.origen ? (celda, paso = false) => {
        // Sin ficha: el primer toque dice desde dónde sale
        if (paso) return
        if (!isMaster && !huellaEnCapa(bitsNiebla, colsMapa, celda.col, celda.fila, 1, true)) return avisar(tm('sinRevelar'))
        setApunta(a => (a ? { ...a, origen: { col: celda.col, fila: celda.fila, lado: 1 } } : a))
      } : apunta && apunta.alcance.forma === 'punto' && origenApunta ? (celda, paso = false) => {
        if (paso && apunta.fijo) return
        // El punto donde cae: dentro del alcance, a la vista de quien lo lanza y (el jugador) en lo revelado
        const desde = origenApunta, p = { col: celda.col, fila: celda.fila, lado: 1 }
        const ft = casillasEntre(desde, p) * (mapa?.ftCelda || 5)
        const motivo = ft > apunta.alcance.alcance ? tm('area.lejos', { max: apunta.alcance.alcance })
          : !lineaLibre(bitsMuro, colsMapa, desde, p) ? tm('sinVision')
          : !isMaster && !huellaEnCapa(bitsNiebla, colsMapa, celda.col, celda.fila, 1, true) ? tm('sinRevelar') : null
        if (motivo) { if (!paso) avisar(motivo); return }
        if (!paso || celda.col !== apunta.dir?.col || celda.fila !== apunta.dir?.fila) setApunta(a => (a ? { ...a, dir: { col: celda.col, fila: celda.fila }, fijo: a.fijo || !paso } : a))
      } : apunta && apunta.alcance.forma !== 'radio' && origenApunta ? (celda, paso = false) => {
        if (paso && apunta.fijo) return
        const d = direccionHacia(origenApunta, celda)
        if (d && (!paso || d.dx !== apunta.dir?.dx || d.dy !== apunta.dir?.dy)) setApunta(a => (a ? { ...a, dir: d, fijo: a.fijo || !paso } : a))
      } : apunta ? () => {} : null}
      controles={(v) => (
        // Jugador: a pantalla completa, sus controles dejan libres las esquinas (aviso del DM y Salir, cuando se muestran)
        <div className={`absolute top-2 flex items-start justify-between gap-2 pointer-events-none ${isMaster ? 'left-2 right-2' : 'left-[4.25rem] right-[4.25rem]'}`}>
          <div className={`${BARRA} pointer-events-auto`}>
            {isMaster && onTarjetas && (
              <BotonMapa title={tm('tarjetas')} activo={tarjetas} aria-pressed={tarjetas} onClick={() => onTarjetas(!tarjetas)} className="hidden lg:inline-flex"><PanelLeft size={16} /></BotonMapa>
            )}
            <BotonMapa title={tm('alejar')} onClick={() => v.zoom(1 / 1.3)}><ZoomOut size={16} /></BotonMapa>
            <BotonMapa title={tm('acercar')} onClick={() => v.zoom(1.3)}><ZoomIn size={16} /></BotonMapa>
            <BotonMapa title={tm('verTodo')} onClick={v.verTodo}><Maximize size={16} /></BotonMapa>
            {/* La cuadrícula es solo del DM: los jugadores no miden distancias (si hace falta, él mide con la regla y se les muestra) */}
            {isMaster && <BotonMapa title={tm('cuadricula')} activo={cuadricula} aria-pressed={cuadricula} onClick={() => setCuadricula(c => !c)}><Grid3x3 size={16} /></BotonMapa>}
            {/* DM: qué hace el arrastre sobre el mapa */}
            {isMaster && (
              <span className="flex items-center gap-0.5 ml-1 pl-1 border-l border-separador" title={tm('herrPista')}>
                {[[null, 'herrMover', MousePointer2], ['revelar', 'herrRevelar', Eye], ['tapar', 'herrTapar', EyeOff],
                  ['zona', 'herrZona', Ban], ['quitarZona', 'herrQuitarZona', Eraser],
                  ['terreno', 'herrTerreno', Mountain], ['figura', 'herrFigura', Shapes], ['medir', 'herrMedir', Ruler]].map(([clave, texto, Icono]) => (
                  <BotonMapa key={texto} title={tm(texto)} activo={herr === clave} aria-pressed={herr === clave}
                    onClick={() => { setHerr(clave); setSeleccion(null) }}><Icono size={16} /></BotonMapa>
                ))}
              </span>
            )}
          </div>
          <div className={`${BARRA} pointer-events-auto max-w-[55%]`}>
            <span className="hidden sm:inline px-2 text-[13px] font-bold truncate">{mapa.nombre}</span>
            <span className="px-2 h-7 inline-flex items-center rounded-md bg-relleno text-[12px] font-bold text-tinte shrink-0">{combate ? tm('combate') : tm('exploracion')}</span>
            {isMaster && !visible && <span className="px-2 h-7 inline-flex items-center gap-1 rounded-md bg-[#3A2A12] text-[12px] font-bold text-[#FF9F0A] shrink-0"><EyeOff size={13} /> {tm('oculto')}</span>}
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
        {/* DM pintando terrenos: cuál, y si lo pone o lo borra */}
        {isMaster && herr === 'terreno' && (
          <div role="toolbar" aria-label={tm('herrTerreno')} className={`${BARRA} pointer-events-auto max-w-full flex-wrap justify-center`}>
            {TIPOS_TERRENO.map(([tipo, Icono]) => (
              <BotonMapa key={tipo} title={tm(`terreno.${tipo}`)} activo={terreno.tipo === tipo} aria-pressed={terreno.tipo === tipo} onClick={() => setTerreno(t => ({ ...t, tipo }))}>
                <Icono size={16} style={{ color: terreno.tipo === tipo ? undefined : COLOR_TERRENO[tipo] }} />
              </BotonMapa>
            ))}
            <span className="mx-1 pl-1.5 border-l border-separador flex items-center gap-0.5">
              <BotonMapa title={tm('terreno.borrar')} activo={terreno.borrar} aria-pressed={terreno.borrar} onClick={() => setTerreno(t => ({ ...t, borrar: !t.borrar }))}><Eraser size={16} /></BotonMapa>
              <BotonMapa title={tm('terreno.quitarTodo', { terreno: tm(`terreno.${terreno.tipo}`) })} onClick={() => pintar(terreno.tipo, false)}><Trash2 size={16} /></BotonMapa>
            </span>
            <span className="px-1.5 text-[12px] font-semibold text-texto-2 max-w-[18rem] truncate">{tm(`terreno.${terreno.tipo}Ayuda`)}</span>
          </div>
        )}
        {/* DM pintando figuras: cuál, de qué color, con o sin relleno; y borrarlas */}
        {isMaster && (herr === 'figura' || herr === 'borrarFigura') && (
          <div role="toolbar" aria-label={tm('herrFigura')} className={`${BARRA} pointer-events-auto max-w-full flex-wrap justify-center`}>
            {FORMAS_FIGURA.map(forma => {
              const Icono = ICONO_FORMA[forma]
              const activa = herr === 'figura' && figura.forma === forma
              return <BotonMapa key={forma} title={tm(`figura.${forma}`)} activo={activa} aria-pressed={activa} onClick={() => { setHerr('figura'); setFigura(g => ({ ...g, forma })) }}><Icono size={16} /></BotonMapa>
            })}
            <span className="flex items-center gap-1 mx-1 px-1.5 border-x border-separador">
              {COLORES_FIGURA.map(color => (
                <button key={color} type="button" title={color} aria-label={color} aria-pressed={figura.color === color} onClick={() => { setHerr('figura'); setFigura(g => ({ ...g, color })) }}
                  className={`w-6 h-6 rounded-full border ${figura.color === color ? 'border-white ring-2 ring-acento' : 'border-separador'}`} style={{ backgroundColor: color }} />
              ))}
            </span>
            <BotonMapa title={tm('figura.relleno')} activo={figura.relleno} aria-pressed={figura.relleno} onClick={() => { setHerr('figura'); setFigura(g => ({ ...g, relleno: !g.relleno })) }}><PaintBucket size={16} /></BotonMapa>
            <BotonMapa title={tm('figura.borrar')} activo={herr === 'borrarFigura'} aria-pressed={herr === 'borrarFigura'} onClick={() => setHerr(herr === 'borrarFigura' ? 'figura' : 'borrarFigura')}><Eraser size={16} /></BotonMapa>
            <BotonMapa title={tm('figura.quitarTodas')} disabled={!figuras.length} onClick={() => dibujar([])}><Trash2 size={16} /></BotonMapa>
          </div>
        )}
        {apunta && (apunta.libre || quienApunta) && (
          <div role="dialog" aria-label={apunta.titulo} className={`${BARRA} pointer-events-auto max-w-full flex-wrap justify-center gap-1.5 py-1.5`}>
            <span className="px-1 text-[13px] font-semibold">
              <b>{apunta.titulo}</b> · {tm(`area.${apunta.alcance.forma}`, { ft: apunta.alcance.ft, alcance: apunta.alcance.alcance })}
              {!origenApunta ? <span className="text-tinte"> · {tm('area.tocaOrigen')}</span>
                : apunta.alcance.forma !== 'radio' && <span className="text-tinte"> · {tm(apunta.fijo ? 'area.fijado' : apunta.alcance.forma === 'punto' ? 'area.tocaDonde' : 'area.tocaHacia')}</span>}
            </span>
            {/* A quién cubre: todos marcados; se puede sacar a alguno antes de confirmar */}
            {cubiertos.map(f => {
              const dentro = !apunta.fuera.has(f.clave)
              return (
                <button key={f.clave} type="button" aria-pressed={dentro}
                  onClick={() => setApunta(a => { const fuera = new Set(a.fuera); if (dentro) fuera.add(f.clave); else fuera.delete(f.clave); return { ...a, fuera } })}
                  className={`shrink-0 h-8 pl-1 pr-2 inline-flex items-center gap-1 rounded-lg text-[12px] font-bold ${!dentro ? 'bg-relleno text-texto-2 line-through' : (isMaster ? f.tipo === 'campo' : f.tipo !== 'campo') ? 'bg-[#0A84FF]/30 text-white' : 'bg-[#FF9F0A]/25 text-white'}`}
                  title={(isMaster ? f.tipo === 'campo' : f.tipo !== 'campo') ? tm('area.aliado') : undefined}>
                  <Mini ficha={f} lado={22} /> <span className="max-w-24 truncate">{f.nombre}</span>
                </button>
              )
            })}
            {origenApunta && (apunta.alcance.forma === 'radio' || apunta.fijo) && cubiertos.length === 0 && <span className="px-1 text-[12px] text-texto-2">{tm('area.nadie')}</span>}
            <Boton tamano="sm" disabled={!origenApunta || (apunta.alcance.forma !== 'radio' && !apunta.fijo)} onClick={() => cerrarApunta(true)}>{tm('area.confirmar')}</Boton>
            {/* Quien lanza no está en el mapa: también puede seguir sin apuntar */}
            {apunta.libre && <Boton tamano="sm" variante="tintado" onClick={() => cerrarApunta('lista')}>{tm('area.sinMapa')}</Boton>}
            <Boton tamano="sm" variante="tintado" onClick={() => cerrarApunta(false)}>{tm('cancelar')}</Boton>
          </div>
        )}
        {elegida && (
          <div className={`${BARRA} pointer-events-auto max-w-full`}>
            <Mini ficha={elegida} />
            <span className="px-1.5 text-[13px] font-semibold truncate">{tm(elegida.token ? 'tocaDestino' : 'tocaCasilla', { nombre: elegida.nombre })}</span>
            {/* En combate: lo que le queda de movimiento este turno */}
            {/* Con varias formas de moverse, se elige con cuál */}
            {combate && elegida.token && elegida.vels.length > 1 && (
              <span role="radiogroup" aria-label={tm('modo.titulo')} className="flex items-center gap-0.5 shrink-0">
                {elegida.vels.map(v => (
                  <button key={v.modo} type="button" role="radio" aria-checked={modoElegida === v.modo} onClick={() => setModos(m => ({ ...m, [elegida.clave]: v.modo }))}
                    className={`h-7 px-2 rounded-md text-[12px] font-bold ${modoElegida === v.modo ? 'bg-acento text-white' : 'bg-relleno text-texto-2 hover:text-texto'}`}>
                    {tm(`modo.${v.modo}`, { defaultValue: v.modo })} {v.ft}
                  </button>
                ))}
              </span>
            )}
            {puedeCorrer && (
              <BotonMapa title={tm('correrAyuda')} onClick={async () => {
                if (!isMaster && casillasDe(iniciativa, `u${yo}`).accion) return setOcupada({ texto: tm('sinAccion'), at: Date.now() })
                if (await correr(elegida.tipo, elegida.ref) && !isMaster) jugador?.partidaApiRef?.current?.gastarCasilla?.('accion', tm('correr'))
              }}><Footprints size={16} /></BotonMapa>
            )}
            {puedeRetirar && (
              <BotonMapa title={tm('retirarseAyuda')} onClick={async () => {
                if (!isMaster && casillasDe(iniciativa, `u${yo}`).accion) return setOcupada({ texto: tm('sinAccion'), at: Date.now() })
                if (await accionToken('retirarse', elegida.tipo, elegida.ref) && !isMaster) jugador?.partidaApiRef?.current?.gastarCasilla?.('accion', tm('retirarse'))
              }}><DoorOpen size={16} /></BotonMapa>
            )}
            {elegida.retiro && elegida.turnoMov === turnoClave && <span className="px-2 h-7 inline-flex items-center rounded-md bg-relleno text-[12px] font-bold text-texto-2 shrink-0">{tm('retirado')}</span>}
            {puedeLevantar && <BotonMapa title={tm('levantarseAyuda')} onClick={async () => {
              const f = elegida
              if (!isMaster && combate && participo && !miTurno) return setOcupada({ texto: tm('noEsTuTurno'), at: Date.now() })
              if (!(await accionToken('levantarse', f.tipo, f.ref))) return
              // Cobrado el movimiento, se le quita el estado: lo del DM por su campo; lo del jugador, por su ficha
              if (f.tipo === 'campo') setEstadoCampo?.(f.especie === 'pokemon' ? 'pokemon' : 'npc', f.dato?.uid, f.estados.filter(c => c !== 'derribado'))
              else jugador?.quitarEstado?.(f.tipo === 'personaje' ? 'trainer' : 'pokemon', 'derribado')
            }}><ArrowUpFromLine size={16} /> <span className="hidden sm:inline">{tm('levantarse')}</span></BotonMapa>}
            {restoElegida != null && <span className="px-2 h-7 inline-flex items-center rounded-md bg-relleno text-[12px] font-bold text-tinte shrink-0 tabular-nums">{tm('quedanFt', { n: restoElegida })}</span>}
            {isMaster && elegida.prev && <BotonMapa title={tm('deshacer')} onClick={() => { deshacer(elegida.tipo, elegida.ref); setSeleccion(null) }}><Undo2 size={16} /></BotonMapa>}
            {/* Lo propio también se puede ver en grande (tocarlo lo elige para moverlo) */}
            {isMaster && elegida.token && <BotonMapa title={tm('verFicha')} onClick={() => { setViendo(elegida.clave); setSeleccion(null) }}><ScanEye size={16} /></BotonMapa>}
            {isMaster && elegida.token && <BotonMapa title={tm('quitarToken')} onClick={() => { quitar(elegida.tipo, elegida.ref); setSeleccion(null) }}><Trash2 size={16} /></BotonMapa>}
            {/* El jugador: el ojo abre su panel de combate; no se borra del mapa, y a su Pokémon lo regresa a la Pokébola */}
            {!isMaster && elegida.token && <BotonMapa title={tm('abrirPanel')} onClick={() => { (elegida.tipo === 'pokemon' ? jugador?.openPokemonControl : jugador?.openTrainerControl)?.(); setSeleccion(null) }}><Eye size={16} /></BotonMapa>}
            {!isMaster && elegida.token && elegida.tipo === 'pokemon' && <BotonMapa title={tm('regresarPokebola')} onClick={() => { jugador?.returnPokemon?.(); setSeleccion(null) }}><PokeballIcon size={16} /></BotonMapa>}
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
      {/* DM: alguien pisa terreno peligroso; él decide cuánto daño (o ninguno) */}
      {avisoZona && !peligroActual && !oportunidad && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/45 p-4">
          <div role="alertdialog" aria-label={avisoZona.zona.nombre} className="w-full max-w-sm rounded-2xl bg-superficie border border-acento shadow-2xl p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-[17px] font-black text-white"><Flame size={20} className="text-tinte" /> {avisoZona.zona.nombre}</p>
            <p className="mt-1 text-[14px] text-texto">{tm(avisoZona.motivo === 'entra' ? 'zona.entra' : avisoZona.motivo === 'fin' ? 'zona.fin' : 'zona.turno', { nombre: avisoZona.nombre, zona: avisoZona.zona.nombre })}</p>
            {avisoZona.zona.descripcion && <p className="mt-2 max-h-40 overflow-y-auto rounded-xl bg-relleno px-3 py-2 text-left text-[13px] leading-relaxed text-texto-2 whitespace-pre-line">{txt(avisoZona.zona.efecto.movimiento, 'move_description') ?? avisoZona.zona.descripcion}</p>}
            <div className="mt-3 flex flex-col gap-2">
              {reglaAviso?.resolver && resolverZona && moveDeZona(avisoZona.zona) && (
                <Boton onClick={() => { resolverZona({ clave: `${avisoZona.clave}:${turnoClave}`, zona: avisoZona.zona, move: moveDeZona(avisoZona.zona), regla: reglaAviso, ficha: avisoZona.ficha, motivo: avisoZona.motivo === 'turno' ? 'turno' : avisoZona.motivo }); cerrarAvisoZona() }}>
                  {tm(reglaAviso.resolver.cura ? 'zona.resolverCura' : reglaAviso.resolver.salvacion ? 'zona.resolverSalvacion' : 'zona.resolverDano', { attr: String(moveDeZona(avisoZona.zona).move_save_attribute || '').toUpperCase() })}
                </Boton>
              )}
              <Boton variante={reglaAviso?.resolver ? 'tintado' : undefined} onClick={cerrarAvisoZona}>{tm(reglaAviso?.resolver ? 'zona.sinEfecto' : 'zona.entendido')}</Boton>
              <Boton variante="plano" tamano="sm" onClick={() => { sacarEfecto?.(avisoZona.zona.id); setAvisosZona(l => l.filter(a => a.zona.id !== avisoZona.zona.id)) }}>{tm('zona.quitar')}</Boton>
            </div>
          </div>
        </div>
      )}
      {peligroActual && !oportunidad && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/45 p-4">
          <div role="alertdialog" aria-label={tm('peligro.titulo')} className="w-full max-w-sm rounded-2xl bg-superficie border border-[#EB4619] shadow-2xl p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-[17px] font-black text-white"><Flame size={20} className="text-[#FF9F0A]" /> {tm('peligro.titulo')}</p>
            <p className="mt-1 text-[14px] text-texto">{tm('peligro.quien', { nombre: peligroActual.nombre })}</p>
            <label className="mt-3 flex items-center justify-center gap-2 text-[14px] font-semibold">
              {tm('peligro.dano')}
              <input type="number" min="0" max="999" inputMode="numeric" value={danoPeligro} onChange={e => setDanoPeligro(Math.max(0, Math.min(999, Math.floor(Number(e.target.value) || 0))))}
                className="w-20 h-10 rounded-lg bg-relleno border border-separador text-center text-[16px] font-bold text-texto" />
            </label>
            <div className="mt-3 flex flex-col gap-2">
              <Boton disabled={!danoPeligro} onClick={() => { danoTerreno?.(peligroActual, danoPeligro, tm('peligro.registro', { nombre: peligroActual.nombre, dano: danoPeligro })); setPeligros(l => l.slice(1)) }}>{tm('peligro.aplicar', { dano: danoPeligro })}</Boton>
              <Boton variante="tintado" onClick={() => setPeligros(l => l.slice(1))}>{tm('peligro.ignorar')}</Boton>
            </div>
          </div>
        </div>
      )}
      {/* Ataque de oportunidad: al centro, para que no pase desapercibido */}
      {oportunidad && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/45 p-4">
          <div role="alertdialog" aria-label={tm('oportunidad')} className="w-full max-w-sm rounded-2xl bg-superficie border border-acento shadow-2xl p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-[17px] font-black text-white"><Swords size={20} className="text-tinte" /> {tm('oportunidad')}</p>
            <p className="mt-1 text-[14px] text-texto">{tm('oportunidadDe', { quien: oportunidad.quien.nombre, de: oportunidad.con.map(c => c.nombre).join(', ') })}</p>
            <div className="mt-3 flex flex-col gap-2">
              {oportunidad.con.map(c => (
                <Boton key={c.clave} onClick={() => atacarOportunidad(c)}>{tm('atacarCon', { nombre: c.nombre })}</Boton>
              ))}
              <Boton variante="tintado" onClick={() => setOport(null)}>{tm('dejarPasar')}</Boton>
            </div>
          </div>
        </div>
      )}
      {mirada && (
        <FichaGrande ficha={mirada} onCerrar={() => setViendo(null)} ballSprite={ballSprite}
          efectos={efectosPorClave?.[claveFigura(mirada)] || null} ronda={rondaActual} onQuitarEfecto={isMaster ? sacarEfecto : null}
          onAtacar={mirada.tipo === 'campo' ? atacar : null} atacantes={atacantes} bloqueo={bloqueoAtacar}
          onPokedex={onPokedex} onPokeball={onPokeball && capturaUid !== mirada.dato?.uid ? onPokeball : null} />
      )}
      {rev.tanda != null && <Revelacion key={rev.tanda} imagen={urlImagen(mapa.imagen)} nombre={mapa.nombre} onEstallido={rev.alEstallar} onFin={rev.terminar} pantalla={!isMaster} />}
    </VistaMapa>
  )

  if (isMaster) return <>{panel}{ventana}<div className="absolute inset-2">{vista}</div></>

  // Jugador: el mapa tapa la mesa; con un toque vuelve a verla
  return verMapa
    // Toda la pantalla, por detrás de los iconos de los lados y de arriba (que se esconden al abrirlo).
    // El Pokémon propio (abajo, con su vida y por donde se ataca) queda por encima del mapa.
    ? <div className="modo-oscuro fixed inset-0 z-[26] text-texto">
        {vista}
        {/* El clima cae sobre el mapa (el de la mesa queda detrás) */}
        {clima && <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none [&>div]:absolute!"><ClimaEfecto key={clima} clima={clima} /></div>}
      </div>
    : (
      <button type="button" onClick={() => setVerMapa(true)}
        className="absolute left-1/2 -translate-x-1/2 top-2 z-[26] h-10 px-4 inline-flex items-center gap-2 rounded-full bg-acento text-white text-[14px] font-bold shadow-lg">
        <IconoMapa size={16} /> {tm('verMapa')}
      </button>
    )
}
