// La pantalla del espectador (plan-mapas-combate.md, etapa 2): solo el mapa, a
// pantalla completa, para proyectarlo en el televisor de la mesa. La abre el
// DM en otra pestaña desde su panel del mapa.
//
// Muestra lo que vería un jugador —lo oculto del DM sale como silueta, sin
// vida ni estados— y no deja mover nada: solo zoom y arrastre del mapa. Sin
// cuadrícula, como los jugadores: las distancias las mide el DM con su regla.
//
// Se conecta al canal de la partida SIN anunciarse (`pasivo`): no figura entre
// los presentes y, aunque la abre el DM, entra con otro rol, así que no
// reenvía el estado de la mesa a nadie (eso lo hace la pestaña del DM).
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Crown, Maximize, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePartidaPresence } from '../../hooks/usePartidaPresence'
import { useRehidratarCampo } from '../../hooks/useRehidratarCampo'
import { useDatosGuardadosSala } from '../../hooks/useDatosGuardadosSala'
import { useFxSala } from '../../hooks/useFxSala'
import { silenciarPestana } from '../../lib/preferencias'
import { enCombate, participanteEnTurno } from '../../lib/turno'
import { fichasDelMapa, sinLoTapado } from '../../lib/mapaFichas'
import { capaDeCasillas, casillasDeArea, dimensiones, leerCapa } from '../../lib/mapa'
import { CLIMAS } from '../../lib/clima'
import { listarEfectos } from '../../lib/efectosApi'
import { COLOR_ZONA } from '../../lib/tiposFx'
import { ClimaEfecto } from '../partida/WeatherEffects'
import CapasFx from '../partida/CapasFx'
import AtaqueCentroFx from '../partida/AtaqueCentroFx'
import CapturaFx from '../CapturaFx'
import { useMapaSala, usePartyMapa } from './useMapaSala'
import { useZonasMapa } from './useZonasMapa'
import VistaMapa from './VistaMapa'
import Revelacion from './Revelacion'
import { useRevelacion } from './useRevelacion'
import { BotonMapa } from './piezas'
import { BARRA, urlImagen } from './utiles'
import { tm } from './textos'

const nada = () => {}

/** Lo último que llegó (`algo`, con su `marca` de cuándo) durante `ms`; después, null */
function usePasajero(algo, marca, ms) {
  const [visto, setVisto] = useState(null)
  useEffect(() => {
    if (!marca) return
    const t = setTimeout(() => setVisto(marca), ms)
    return () => clearTimeout(t)
  }, [marca, ms])
  return marca && visto !== marca ? algo : null
}

/** El orden de iniciativa, con quien tiene el turno resaltado */
function OrdenTurno({ iniciativa }) {
  const ps = iniciativa.participantes || []
  const turno = Number(iniciativa.turno) || 0
  return (
    <ol className="absolute right-3 top-3 z-20 w-56 max-h-[80vh] overflow-hidden rounded-xl bg-black/70 border border-white/15 backdrop-blur p-1.5 space-y-0.5 pointer-events-none">
      <li className="px-2 pb-1 text-[12px] font-black uppercase tracking-widest text-white/70">{tm('tv.ronda', { n: iniciativa.ronda ?? 1 })}</li>
      {ps.map((p, i) => (
        <li key={p.clave ?? i} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-[15px] ${i === turno ? 'bg-acento text-white font-bold' : 'text-white/85'}`}>
          <span className="w-5 text-center text-[13px] tabular-nums opacity-70">{i + 1}</span>
          {p.es_master && <Crown size={14} className="shrink-0 text-[#FFD60A]" />}
          <span className="flex-1 min-w-0 truncate">{p.es_master ? tm('tv.dm') : p.nombre}</span>
        </li>
      ))}
    </ol>
  )
}

export default function MapaTv() {
  const { id } = useParams()
  const { user } = useAuth()
  const [conMapas, setConMapas] = useState(null)   // null: aún no se sabe

  // El DM ya suena en su pestaña: esta no repite los sonidos
  useEffect(() => { silenciarPestana(true); return () => silenciarPestana(false) }, [])
  useEffect(() => { const antes = document.title; document.title = tm('espectador'); return () => { document.title = antes } }, [])

  const [yo] = useState(() => ({ user_id: user?.user_id, user_name: user?.user_name, role: 'espectador', pasivo: true }))
  const sala = usePartidaPresence(id, yo)
  const {
    resync, presentes, invocados, activePokemons, activeNpcs, iniciativa, clima, lastAttack, log, masterMessage, fxMesa,
    ultimaTirada, captura, capturaFx, setCapturaFx, partyUpdatedAt, onMapa, sendMapa, efectosAt,
    setNpcsLocal, setPokemonsLocal, setCapturaAuto, setClima, setClimaMeta, setIniciativaLocal, setLogLocal, setMapaPin, removePokemonLocal,
  } = sala

  useRehidratarCampo({ id, resync, setNpcsLocal, setPokemonsLocal })
  useDatosGuardadosSala({
    id, resync, sendIniciativa: nada, setCapturaAuto, setClima, setClimaMeta, setIniciativaLocal, setLogLocal, setMapaPin,
    setTurnoBusy: nada, setConMapas,
  })

  // Mientras el DM lo prepara (oculto), aquí tampoco se ve: esta pestaña se proyecta
  const { mapa: mapaPuesto, visible, tokens, niebla, dificil, muro, agua, peligro, cobertura, abismo, figuras, regla, areaAjena, areaFx, revelacion, listo } = useMapaSala({ id, resync, onMapa, sendMapa })
  const mapa = visible ? mapaPuesto : null
  const rev = useRevelacion({ partida: id, mapa, visible, listo, senal: revelacion })
  const party = usePartyMapa({ id, activo: mapa != null, resync, partyUpdatedAt, presentes })
  const turno = participanteEnTurno(iniciativa)
  // Como un jugador: lo del DM que está bajo la niebla no sale
  const { cols = 0, filas = 0 } = mapa ? dimensiones(mapa) : {}
  const bitsNiebla = useMemo(() => leerCapa(niebla, cols, filas), [niebla, cols, filas])
  const bitsDificil = useMemo(() => (dificil ? leerCapa(dificil, cols, filas) : null), [dificil, cols, filas])
  // Agua, peligro, cobertura y abismo: también se proyectan
  const terrenos = useMemo(() => {
    const leer = (x) => (x ? leerCapa(x, cols, filas) : null)
    return { agua: leer(agua), peligro: leer(peligro), cobertura: leer(cobertura), abismo: leer(abismo) }
  }, [agua, peligro, cobertura, abismo, cols, filas])
  const bitsMuro = useMemo(() => (muro ? leerCapa(muro, cols, filas) : null), [muro, cols, filas])
  const bitsArea = useMemo(() => (areaAjena ? capaDeCasillas(casillasDeArea({ ...areaAjena, cols, filas }), cols, filas) : null), [areaAjena, cols, filas])
  const fichas = useMemo(() => sinLoTapado(fichasDelMapa({ party, presentes, invocados, activePokemons, activeNpcs, tokens, turno }), bitsNiebla, cols),
    [party, presentes, invocados, activePokemons, activeNpcs, tokens, turno, bitsNiebla, cols])

  // Las zonas que duran (Hail, Smog, un terreno…): se leen como en la sala, al cambiar los efectos y al pasar el turno
  const [efectos, setEfectos] = useState([])
  const turnoClave = iniciativa ? `${iniciativa.estado}-${iniciativa.ronda}-${iniciativa.turno}` : 'sin'
  useEffect(() => {
    if (!id || conMapas !== true) return
    let vigente = true
    listarEfectos(id).then(l => { if (vigente) setEfectos(l || []) })
    return () => { vigente = false }
  }, [id, conMapas, resync, efectosAt, turnoClave])
  const rondaActual = iniciativa?.estado === 'activa' ? (Number(iniciativa.ronda) || 1) : null
  const { nubes } = useZonasMapa({ efectos, mapaId: mapa?.id ?? null, cols, filas, ronda: rondaActual })

  const [sinUsuario] = useState(() => ({ user_id: null }))
  const { proyectil, golpeados, rotuloGolpe, rotulo, fuego, apagarFuego } = useFxSala({
    lastAttack, isMaster: false, iniciativa, user: sinUsuario, log, masterMessage, fxMesa, resultadoAtaque: null, sendActivity: nada,
  })

  // Avisos que pasan y se van: el ataque, la tirada, la captura y el mensaje del DM
  const ataque = usePasajero(lastAttack, lastAttack?.id, lastAttack?.critico ? 5600 : (lastAttack?.sprite || lastAttack?.arma) ? 3000 : 1200)
  const tirada = usePasajero(ultimaTirada, ultimaTirada?.at, 5000)
  const atrapado = usePasajero(captura, captura?.at, 6000)
  // El mensaje con el que se entra no se anuncia: solo los que lleguen después
  const [mensajeBase] = useState(masterMessage)
  const mensajeDm = usePasajero(masterMessage, masterMessage !== mensajeBase ? masterMessage : null, 12000)

  if (conMapas === false) return <Navigate to="/" replace />

  const combate = enCombate(iniciativa)
  const infoClima = clima ? CLIMAS.find(c => c.clave === clima) : null

  return (
    <div className="modo-oscuro fixed inset-0 bg-[#08080B] text-white overflow-hidden">
      {mapa ? (
        <VistaMapa nubes={nubes} areaFx={areaFx} mapa={mapa} fichas={fichas} cuadricula={false} golpeados={golpeados} tamNombre={15} niebla={bitsNiebla} regla={regla} area={bitsArea} dificil={bitsDificil} terrenos={terrenos} muro={bitsMuro} muroTenue sinCasillas revelando={rev.estallo} figuras={figuras}
          controles={(v) => (
            <div className={`${BARRA} absolute left-3 bottom-3 z-20 opacity-25 hover:opacity-100 focus-within:opacity-100 transition-opacity`}>
              <BotonMapa title={tm('alejar')} onClick={() => v.zoom(1 / 1.3)}><ZoomOut size={16} /></BotonMapa>
              <BotonMapa title={tm('acercar')} onClick={() => v.zoom(1.3)}><ZoomIn size={16} /></BotonMapa>
              <BotonMapa title={tm('verTodo')} onClick={v.verTodo}><Maximize size={16} /></BotonMapa>
              <BotonMapa title={tm('tv.pantallaCompleta')}
                onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(nada)}>
                <Maximize2 size={16} />
              </BotonMapa>
            </div>
          )}>
          {rev.tanda != null && <Revelacion key={rev.tanda} imagen={urlImagen(mapa.imagen)} nombre={mapa.nombre} onEstallido={rev.alEstallar} onFin={rev.terminar} />}
        </VistaMapa>
      ) : (
        conMapas && listo && <p className="absolute inset-0 grid place-items-center text-2xl font-bold text-white/50">{tm('tv.esperando')}</p>
      )}

      {/* El clima cae sobre el mapa */}
      {mapa && clima && <ClimaEfecto key={clima} clima={clima} />}

      {/* Arriba a la izquierda: en qué se está y de quién es el turno */}
      {mapa && (
        <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2 max-w-[60vw] pointer-events-none">
          <span className="h-10 px-4 inline-flex items-center rounded-full bg-black/70 border border-white/15 backdrop-blur text-[17px] font-black">
            {combate ? (turno?.es_master ? tm('tv.turnoDm') : tm('tv.turnoDe', { nombre: turno?.nombre ?? '' })) : tm('tv.exploracion')}
          </span>
          {infoClima && (
            <span className="h-10 px-4 inline-flex items-center gap-2 rounded-full bg-black/70 border border-white/15 backdrop-blur text-[16px] font-bold">
              <span aria-hidden>{infoClima.icono}</span> {infoClima.nombre}
            </span>
          )}
        </div>
      )}
      {mapa && combate && <OrdenTurno iniciativa={iniciativa} />}

      {/* Las zonas que hay en el mapa y de qué se trata cada una */}
      {mapa && nubes.length > 0 && (
        <ul data-zonas-tv className="absolute left-3 bottom-16 z-20 w-[26rem] max-w-[36vw] space-y-1.5 pointer-events-none">
          {nubes.slice(0, 3).map(n => {
            const [r, g, b] = COLOR_ZONA[n.tipo] || COLOR_ZONA.otro
            return (
              <li key={n.id} className="rounded-xl bg-black/75 backdrop-blur px-3 py-2" style={{ border: `2px solid rgb(${r},${g},${b})` }}>
                <p className="flex items-baseline gap-2 text-[16px] font-black leading-tight">
                  <span className="min-w-0 truncate">{n.nombre}</span>
                  {n.resta && <span className="ml-auto shrink-0 text-[13px] font-bold text-white/70">{n.resta}</span>}
                </p>
                {n.origenNombre && <p className="text-[12px] font-semibold text-white/60 truncate">{tm('zona.de', { nombre: n.origenNombre })}</p>}
                {n.descripcion && <p className="mt-1 text-[13px] leading-snug text-white/85 line-clamp-4 whitespace-pre-line">{n.descripcion}</p>}
              </li>
            )
          })}
        </ul>
      )}

      {/* El ataque, como lo ven los jugadores: quien ataca salta al centro y sale el estallido */}
      <AtaqueCentroFx attackFx={ataque} className="z-30" />

      {/* Abajo: la tirada de dados (derecha) y el mensaje del DM (centro) */}
      {tirada && (
        <div key={tirada.at} className="mapa-aviso absolute right-3 bottom-3 z-30 max-w-[40vw] flex items-center gap-3 pl-4 pr-3 py-2 rounded-2xl bg-black/80 border border-white/20 backdrop-blur pointer-events-none" style={{ '--dura': '5s' }}>
          <span className="min-w-0 text-[16px] font-semibold leading-snug">{tirada.texto}</span>
          {tirada.total != null && <span className="shrink-0 min-w-12 h-12 px-2 grid place-items-center rounded-xl bg-acento text-[24px] font-black tabular-nums">{tirada.total}</span>}
        </div>
      )}
      {mensajeDm && (
        <div key={mensajeDm} className="mapa-aviso absolute inset-x-0 bottom-[9%] z-30 flex justify-center px-6 pointer-events-none" style={{ '--dura': '12s' }}>
          <div className="max-w-[70vw] px-6 py-3 rounded-2xl bg-black/85 border-2 border-acento text-center">
            <p className="text-[12px] font-black uppercase tracking-widest text-[#D9A1FF]">{tm('tv.mensajeDm')}</p>
            <p className="text-[24px] font-bold leading-snug">{mensajeDm}</p>
          </div>
        </div>
      )}

      {/* Capturas: la animación de la automática y el anuncio de la que entró */}
      {capturaFx && (
        <CapturaFx key={capturaFx.at} fx={capturaFx} onFin={() => {
          if (capturaFx.exito) removePokemonLocal?.(capturaFx.uid)
          setCapturaFx(null)
        }} />
      )}
      {atrapado?.trainer && (
        <div key={atrapado.at} className="mapa-aviso absolute inset-x-0 top-[38%] z-30 flex justify-center px-6 pointer-events-none" style={{ '--dura': '6s' }}>
          <p className="px-8 py-4 rounded-3xl bg-black/85 border-4 border-[#FFD60A] text-[30px] font-black text-center">
            {atrapado.texto || (atrapado.pokemon ? tm('tv.atrapo', { trainer: atrapado.trainer, pokemon: atrapado.pokemon }) : tm('tv.atrapoAlgo', { trainer: atrapado.trainer }))}
          </p>
        </div>
      )}

      <CapasFx proyectil={proyectil} rotuloGolpe={rotuloGolpe} rotulo={rotulo} fuego={fuego} apagarFuego={apagarFuego} />
    </div>
  )
}
