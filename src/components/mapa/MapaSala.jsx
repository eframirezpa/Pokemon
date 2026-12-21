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
import { Map as IconoMapa, Tv, ZoomIn, ZoomOut, Maximize, Grid3x3, PanelLeft, Layers, X, Trash2, BookOpen, CircleDot, Swords, MousePointer2, Eye, EyeOff, Ban, Eraser, Ruler, Undo2, Mountain, MountainSnow, Footprints } from 'lucide-react'
import { useSala } from '../partidaRoom/salaContext'
import { JugadorContext } from '../trainerPartida/jugadorContext'
import { enCombate, participanteEnTurno } from '../../lib/turno'
import { alcance, cabe, capaDeAlcance, capaDeCasillas, casillaLibreCerca, casillasDeArea, casillasEntre, claveTurno, dimensiones, direccionHacia, huellaEnCapa, leerCapa, MODOS_AEREOS, piesDeTurno, seSolapan } from '../../lib/mapa'
import { ponerTablero, quitarTablero } from '../../lib/alcance'
import { velocidadAMitad } from '../../lib/estados'
import { casillasDe } from '../../lib/efectos'
import { fichasDelMapa, sinLoTapado } from '../../lib/mapaFichas'
import Boton from '../ui/Boton'
import { PokemonHpCard, NpcHpCard } from '../partida/PokemonHpCard'
import { colorTerreno } from '../../lib/terrenoColor'
import { ClimaEfecto } from '../partida/WeatherEffects'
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
function FichaGrande({ ficha, onCerrar, onPokedex, onPokeball, onAtacar, atacantes = null, ballSprite }) {
  // Con un Pokémon fuera hay dos que pueden atacar: se pregunta con cuál
  const [eligiendo, setEligiendo] = useState(false)
  const delDm = ficha.tipo === 'campo' && ficha.especie === 'pokemon'
  const deCampo = ficha.tipo === 'campo' && !!ficha.dato
  const hacer = (fn) => () => { onCerrar(); fn(ficha.dato) }
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/60" onClick={onCerrar}>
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
        {eligiendo && (
          <div role="group" aria-label={tm('conQuien')} className="flex flex-col items-center gap-2">
            <p className="text-[13px] font-bold text-white/85">{tm('conQuien')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {atacantes.map(a => (
                <Boton key={a.con} tamano="sm" onClick={() => { onCerrar(); onAtacar(ficha, a.con) }}><Swords size={14} /> {a.nombre}</Boton>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          {/* Atacar directo: abre el panel de quien ataca con este objetivo ya puesto */}
          {onAtacar && (
            <button type="button" onClick={() => { if (atacantes?.length > 1) return setEligiendo(v => !v); onCerrar(); onAtacar(ficha) }} aria-expanded={atacantes?.length > 1 ? eligiendo : undefined} title={tm('atacar')} aria-label={tm('atacar')}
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

function PanelDm({ mapa, visible, combate, onMapas, onQuitar, onEspectador, onPintar, onMostrar }) {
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
            <Boton tamano="sm" variante={visible ? 'tintado' : 'relleno'} onClick={() => onMostrar(!visible)}>{tm(visible ? 'ocultarMapa' : 'mostrarMapa')}</Boton>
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
    iniciativa, resync, onMapa, sendMapa, partyUpdatedAt, partyLocalAt, clima,
  } = useSala()
  const { mapa, visible, tokens, niebla, zonas, dificil, regla, areaAjena, mostrarArea, listo, aviso, mover, correr, quitar, deshacer, poner, mostrar, avisarCambio, pintar, medir } = useMapaSala({ id, resync, onMapa, sendMapa, onOportunidad: (token, lista) => alOportunidadRef.current?.(token, lista) })
  const alOportunidadRef = useRef(null)
  const [oport, setOport] = useState(null)   // { turno, quien, nombre, ref, con: [{ clave, tipo, ref, nombre }] }: alguien se aleja de lo mío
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
    const niebla = isMaster ? () => null : (c, r) => (revelada(c, r) ? null : tm('sinRevelar'))
    const limitado = isMaster ? combate && f.enTurno : participo
    if (!limitado || !f.token || f.vel == null) return isMaster ? null : { veto: niebla }
    if (!isMaster && !miTurno) return { veto: () => tm('noEsTuTurno'), resto: 0 }
    if (f.inmovil && !isMaster) return { veto: () => tm('inmovil'), resto: 0 }
    const ft = mapa.ftCelda || 5
    // El modo elegido (o el más rápido); Paralizado a la mitad; si corrió este turno, el doble
    const modo = (f.vels.find(v => v.modo === modos[f.clave]) || f.vels.reduce((a, b) => (b.ft > (a?.ft ?? 0) ? b : a), null))?.modo ?? null
    const vel = f.vels.length
      ? piesDeTurno(f.vels, modo, { mitad: velocidadAMitad(f.estados), corrio: f.corrio && f.turnoMov === turnoClave })
      : (velocidadAMitad(f.estados) ? Math.floor(f.vel / 2) : f.vel)
    const resto = Math.max(0, vel - (f.turnoMov === turnoClave ? f.usado : 0))
    const lento = bitsDificil && !MODOS_AEREOS.includes(modo)
    // Cortan el paso los del otro bando: al jugador, lo del DM; a lo del DM, los jugadores
    const rivales = fichas.filter(x => x.token && x.clave !== f.clave && (x.tipo === 'campo') !== (f.tipo === 'campo'))
      .map(x => ({ col: x.token.col, fila: x.token.fila, lado: x.lado }))
    const dist = alcance({
      cols: colsMapa, filas: filasMapa, desde: f.token, max: Math.floor(resto / ft),
      paso: (c, r) => cabe(mapa, c, r, f.lado) && (isMaster || revelada(c, r)) && !rivales.some(o => seSolapan({ col: c, fila: r, lado: f.lado }, o)),
      costo: lento ? (c, r) => (huellaEnCapa(bitsDificil, colsMapa, c, r, f.lado, false) ? 2 : 1) : null,
    })
    return {
      resto, modo, alcance: capaDeAlcance(dist, colsMapa, filasMapa, f.lado),
      veto: isMaster ? () => null : (c, r) => niebla(c, r) || (dist[r * colsMapa + c] < 0 ? tm('noAlcanza') : null),
    }
  }, [isMaster, combate, participo, miTurno, turnoClave, mapa, fichas, bitsNiebla, bitsDificil, modos, colsMapa, filasMapa])
  // ── Fuera de tu turno no se ataca (solo con mapa y en combate, a quien está en la iniciativa) ──
  const setBloqueoAtaque = jugador?.setBloqueoAtaque
  const frenado = !isMaster && mapaId != null && participo && !miTurno
  useEffect(() => {
    if (!setBloqueoAtaque) return
    setBloqueoAtaque(frenado ? tm('noEsTuTurno') : null)
    return () => setBloqueoAtaque(null)
  }, [setBloqueoAtaque, frenado])

  // La sala del jugador sabe si el mapa se está viendo (para su ojito de esconder los iconos propios)
  const setMapaALaVista = jugador?.setMapaALaVista
  useEffect(() => {
    if (!setMapaALaVista || isMaster) return
    setMapaALaVista(mapaId != null && verMapa)
    return () => setMapaALaVista(false)
  }, [setMapaALaVista, isMaster, mapaId, verMapa])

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
  const atacarOportunidad = (c) => {
    setOport(null)
    if (isMaster) return setSeleccion(c.clave)   // su tarjeta se trae a la vista: desde ahí ataca
    jugador?.partidaApiRef?.current?.gastarCasilla?.('reaccion', tm('oportunidad'))
    atacar?.(oportunidad.quien, c.tipo === 'pokemon' ? 'pokemon' : 'trainer', { oportunidad: tm('soloMelee') })
  }
  // Con quién se ataca desde el icono: el Pokémon que está fuera o el entrenador
  const atacantes = !isMaster && pokemonInvocado
    ? [{ con: 'pokemon', nombre: todas.find(f => f.mia && f.tipo === 'pokemon')?.nombre || tm('pokemon') },
       { con: 'trainer', nombre: todas.find(f => f.mia && f.tipo === 'personaje')?.nombre || tm('entrenador') }]
    : null

  // ── Alcance de los ataques y áreas (lib/alcance.js: los paneles de ataque preguntan aquí) ──
  // De quién se habla: 'pokemon' | 'trainer' (lo propio del jugador) o { campo: uid } (lo del DM)
  const fichaDe = (con) => (con?.campo != null
    ? todas.find(f => f.tipo === 'campo' && String(f.ref) === String(con.campo))
    : todas.find(f => f.mia && f.tipo === (con === 'pokemon' ? 'pokemon' : 'personaje'))) || null
  // Y a quién: lo del DM (uid) visto por el jugador, o el entrenador / Pokémon de un jugador visto por el DM
  const fichaObjetivo = (o) => (o.tipo === 'trainer' ? todas.find(f => f.tipo === 'personaje' && String(f.ref) === String(o.id_personaje))
    : o.id_personaje_pokemon != null ? todas.find(f => f.tipo === 'pokemon' && String(f.ref) === String(o.id_personaje_pokemon))
    : todas.find(f => f.tipo === 'campo' && String(f.ref) === String(o.uid))) || null
  const [apunta, setApunta] = useState(null)   // { quien, alcance, titulo, dir, fuera: Set de claves desmarcadas, resolver }
  const tableroRef = useRef(null)
  useEffect(() => {
    tableroRef.current = {
      veto: (con, objetivo, al) => {
        const a = fichaDe(con), b = fichaObjetivo(objetivo)
        if (!a?.token || !b?.token) return null
        const ft = casillasEntre({ ...a.token, lado: a.lado }, { ...b.token, lado: b.lado }) * (mapa?.ftCelda || 5)
        return ft > al.ft ? tm('fueraDeAlcance', { ft, max: al.ft }) : null
      },
      // Con el mapa a la vista del jugador, de lo del DM solo se ataca lo que tiene token visible
      // (lo que está bajo la niebla ni siquiera le llega). El DM ve y ataca todo.
      ve: (o) => isMaster || !verMapa || o.tipo === 'otro' || o.uid == null || fichas.some(f => f.tipo === 'campo' && f.token && String(f.ref) === String(o.uid)),
      apuntar: (con, al, titulo) => {
        const quien = fichaDe(con)
        if (isMaster || !quien?.token) return undefined   // sin token no hay desde dónde: sigue como siempre
        setVerMapa(true); setSeleccion(null); setViendo(null)
        return new Promise(resolver => setApunta({ quien: quien.clave, alcance: al, titulo, dir: null, fuera: new Set(), resolver }))
      },
    }
  })
  useEffect(() => {
    if (mapaId == null) return
    const t = { veto: (...a) => tableroRef.current.veto(...a), apuntar: (...a) => tableroRef.current.apuntar(...a), ve: (o) => tableroRef.current.ve(o) }
    ponerTablero(t)
    return () => quitarTablero(t)
  }, [mapaId])
  // Lo que cubre el área que se apunta, y a quién
  const quienApunta = apunta ? fichas.find(f => f.clave === apunta.quien && f.token) || null : null
  const areaPropia = quienApunta
    ? { forma: apunta.alcance.forma, casillas: Math.floor(apunta.alcance.ft / (mapa?.ftCelda || 5)), origen: { ...quienApunta.token, lado: quienApunta.lado }, dir: apunta.dir }
    : null
  const casillasArea = areaPropia ? casillasDeArea({ ...areaPropia, cols: colsMapa, filas: filasMapa }) : null
  const cubiertos = casillasArea
    ? fichas.filter(f => f.token && f.clave !== apunta.quien && casillasArea.some(c => seSolapan(c, { ...f.token, lado: f.lado })))
    : []
  const areaVista = areaPropia || areaAjena
  const bitsArea = useMemo(
    () => (areaVista ? capaDeCasillas(casillasDeArea({ ...areaVista, cols: colsMapa, filas: filasMapa }), colsMapa, filasMapa) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el área cambia con su dirección y su origen, no con el objeto
    [areaVista?.forma, areaVista?.casillas, areaVista?.origen?.col, areaVista?.origen?.fila, areaVista?.origen?.lado, areaVista?.dir?.dx, areaVista?.dir?.dy, colsMapa, filasMapa])
  // Los demás ven hacia dónde se apunta
  const claveArea = areaPropia ? `${areaPropia.dir?.dx},${areaPropia.dir?.dy}` : null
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
    if (!confirma) return a.resolver(null)
    const dentro = cubiertos.filter(f => !a.fuera.has(f.clave))
    const lista = jugador?.partidaApiRef?.current?.getObjetivos?.() || []
    const objetivos = dentro.filter(f => f.tipo === 'campo').map(f => lista.find(o => String(o.uid) === String(f.ref))).filter(Boolean)
    const otros = dentro.filter(f => f.tipo !== 'campo').map(f => f.nombre)
    a.resolver({ objetivos, nota: otros.length ? tm('areaCubreTambien', { titulo: a.titulo, nombres: otros.join(', ') }) : null })
  }
  // Si quien apunta desaparece del mapa (o el mapa se va), se cancela
  useEffect(() => { if (apunta && !quienApunta) { apunta.resolver(null); setApunta(null) } }, [apunta, quienApunta])
  useEffect(() => () => { tableroRef.current = { veto: () => null, apuntar: () => undefined, ve: () => true } }, [])

  const HERRAMIENTAS = {
    revelar:    { tipo: 'rect', color: '#30D158', onRect: r => pintar('niebla', true, r) },
    tapar:      { tipo: 'rect', color: '#8E8E93', onRect: r => pintar('niebla', false, r) },
    zona:       { tipo: 'rect', color: '#FF453A', onRect: r => pintar('zonas', true, r) },
    quitarZona: { tipo: 'rect', color: '#FF9F0A', onRect: r => pintar('zonas', false, r) },
    dificil:    { tipo: 'rect', color: '#A06E28', onRect: r => pintar('dificil', true, r) },
    quitarDificil: { tipo: 'rect', color: '#D9B36C', onRect: r => pintar('dificil', false, r) },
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
    const libre = casillaLibreCerca(mapa, fichas.filter(x => x.token).map(x => ({ ...x.token, tipo: x.tipo, ref: x.ref, lado: x.lado })), Math.floor(cols / 2), Math.floor(filas / 2), f.lado)
    if (libre) { mover(f.tipo, f.ref, libre.col, libre.fila, f.lado); setSeleccion(null) }
  }

  const panel = isMaster && huecoPanel && listo
    ? createPortal(<PanelDm mapa={mapa} visible={visible} onMostrar={mostrar} combate={combate} onMapas={() => setBiblioteca(true)} onQuitar={() => poner(null)} onPintar={pintar}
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
      onMover={(f, col, fila) => mover(f.tipo, f.ref, col, fila, f.lado, reglasDe(f)?.modo ?? null)} dificil={bitsDificil} onOcupada={(texto) => setOcupada({ texto: texto || tm('casillaOcupada'), at: Date.now() })}
      niebla={bitsNiebla} velo={isMaster ? 'parcial' : 'total'} zonas={isMaster ? bitsZonas : null} reglasDe={reglasDe}
      regla={regla} herramienta={herramienta} onVer={f => setViendo(f.clave)} pinPropias={!isMaster} area={bitsArea}
      onApuntar={apunta && apunta.alcance.forma !== 'radio' && quienApunta ? (celda) => {
        const d = direccionHacia({ ...quienApunta.token, lado: quienApunta.lado }, celda)
        if (d && (d.dx !== apunta.dir?.dx || d.dy !== apunta.dir?.dy)) setApunta(a => (a ? { ...a, dir: d } : a))
      } : apunta ? () => {} : null}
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
                  ['zona', 'herrZona', Ban], ['quitarZona', 'herrQuitarZona', Eraser],
                  ['dificil', 'herrDificil', Mountain], ['quitarDificil', 'herrQuitarDificil', MountainSnow], ['medir', 'herrMedir', Ruler]].map(([clave, texto, Icono]) => (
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
        {apunta && quienApunta && (
          <div role="dialog" aria-label={apunta.titulo} className={`${BARRA} pointer-events-auto max-w-full flex-wrap justify-center gap-1.5 py-1.5`}>
            <span className="px-1 text-[13px] font-semibold">
              <b>{apunta.titulo}</b> · {tm(`area.${apunta.alcance.forma}`, { ft: apunta.alcance.ft })}
              {apunta.alcance.forma !== 'radio' && !apunta.dir && <span className="text-tinte"> · {tm('area.tocaHacia')}</span>}
            </span>
            {/* A quién cubre: todos marcados; se puede sacar a alguno antes de confirmar */}
            {cubiertos.map(f => {
              const dentro = !apunta.fuera.has(f.clave)
              return (
                <button key={f.clave} type="button" aria-pressed={dentro}
                  onClick={() => setApunta(a => { const fuera = new Set(a.fuera); if (dentro) fuera.add(f.clave); else fuera.delete(f.clave); return { ...a, fuera } })}
                  className={`shrink-0 h-8 pl-1 pr-2 inline-flex items-center gap-1 rounded-lg text-[12px] font-bold ${dentro ? 'bg-[#FF9F0A]/25 text-white' : 'bg-relleno text-texto-2 line-through'}`}>
                  <Mini ficha={f} lado={22} /> <span className="max-w-24 truncate">{f.nombre}</span>
                </button>
              )
            })}
            {(apunta.alcance.forma === 'radio' || apunta.dir) && cubiertos.length === 0 && <span className="px-1 text-[12px] text-texto-2">{tm('area.nadie')}</span>}
            <Boton tamano="sm" disabled={apunta.alcance.forma !== 'radio' && !apunta.dir} onClick={() => cerrarApunta(true)}>{tm('area.confirmar')}</Boton>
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
            {restoElegida != null && <span className="px-2 h-7 inline-flex items-center rounded-md bg-relleno text-[12px] font-bold text-tinte shrink-0 tabular-nums">{tm('quedanFt', { n: restoElegida })}</span>}
            {isMaster && elegida.prev && <BotonMapa title={tm('deshacer')} onClick={() => { deshacer(elegida.tipo, elegida.ref); setSeleccion(null) }}><Undo2 size={16} /></BotonMapa>}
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
          onAtacar={mirada.tipo === 'campo' ? atacar : null} atacantes={atacantes}
          onPokedex={onPokedex} onPokeball={onPokeball && capturaUid !== mirada.dato?.uid ? onPokeball : null} />
      )}
    </VistaMapa>
  )

  if (isMaster) return <>{panel}{ventana}<div className="absolute inset-2">{vista}</div></>

  // Jugador: el mapa tapa la mesa; con un toque vuelve a verla
  return verMapa
    // Deja libre la columna de iconos de la izquierda. El Pokémon propio (abajo,
    // con su vida y por donde se ataca) queda por encima del mapa.
    ? <div className="modo-oscuro absolute left-14 right-2 top-1 bottom-2 z-[26] text-texto">
        {vista}
        {/* El clima cae sobre el mapa (el de la mesa queda detrás) */}
        {clima && <div aria-hidden className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none [&>div]:absolute!"><ClimaEfecto key={clima} clima={clima} /></div>}
      </div>
    : (
      <button type="button" onClick={() => setVerMapa(true)}
        className="absolute left-1/2 -translate-x-1/2 top-2 z-[26] h-10 px-4 inline-flex items-center gap-2 rounded-full bg-acento text-white text-[14px] font-bold shadow-lg">
        <IconoMapa size={16} /> {tm('verMapa')}
      </button>
    )
}
