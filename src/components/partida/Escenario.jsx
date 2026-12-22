import { etiquetaDeEstados } from '../../lib/etiquetaEstados'
import { useState, useEffect } from 'react'
import i18next from 'i18next'
import { Smartphone, Minimize2, Maximize2 } from 'lucide-react'
import { PokemonHpCard, NpcHpCard } from './PokemonHpCard'
import { POKEBALL_SPRITE, hpPct, hpColor } from '../../lib/partidaShared'
import { TypeBadge } from './TypeBadge'
import Silueta from './Silueta'
import NumerosFlotantes from '../NumerosFlotantes'
import { EstadosChips, EstadosAro } from '../EstadosControl'
import FlechaTurno from './FlechaTurno'
import EfectosChips from './EfectosChips'
import { ICONO_REDONDO } from '../../lib/trainerCombatShared'
import { ladoTalla } from '../../lib/tallas'
import { clavesEstados } from '../../lib/estados'
import EntradaTurno from './EntradaTurno'
import { lugarEntrada } from '../../lib/actorTurno'
import { repartirParty } from '../../lib/columnasDm'
import { claveCampo, clavePokemon, clavePersonaje } from '../../lib/efectos'

/* Clases del sprite según sus estados (tinte, temblor…) y si está caído */
const clasesFigura = ({ estados, caido, enTurno, golpeado }) => [
  'fig',
  ...clavesEstados(estados).map(c => `fig-estado-${c}`),
  caido ? 'fig-caido' : '',
  enTurno && !caido ? 'fig-en-turno' : '',
  golpeado ? 'fig-golpeado' : '',
].filter(Boolean).join(' ')

/* Placa bajo la figura: nombre, nivel y barra de vida (sin cifras: el jugador
   no ve los HP de lo ajeno) */
function Placa({ nombre, nivel = null, pct = null, oculto = false, ancho, children }) {
  return (
    <div className="cristal rounded-xl px-2 py-1 mt-1.5 text-center" style={{ width: ancho }}>
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[12px] font-bold text-white truncate">{oculto ? '???' : nombre}</span>
        {nivel != null && <span className="text-[12px] font-bold text-texto-2 shrink-0">Lv.{oculto ? '??' : nivel}</span>}
      </div>
      {pct != null && (
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-[12px] font-extrabold tracking-[.04em] text-[#FFD60A]">HP</span>
          {oculto ? <span className="text-[12px] font-bold text-texto-2">???</span> : (
            <div className="flex-1 h-1.5 bg-pista rounded-full overflow-hidden">
              <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: hpColor(pct) }} />
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  )
}

/* Un Pokémon del DM de pie en el campo */
function Enemigo({ p, lado, efectos, ronda, golpeado, onPokeball, ballSprite, onPokedex }) {
  const oculto = !!p.hidden
  const pct = hpPct(p)
  const px = ladoTalla(lado, p.talla)
  const ancho = Math.max(96, Math.min(150, px + 34))
  if (p.inBall) {
    return (
      <div className="fig" data-fig={claveCampo(p.uid)}>
        <img src={POKEBALL_SPRITE} alt={oculto ? i18next.t('sala:Escenario.pokemonEnLaPokebola') : i18next.t('sala:Escenario.enLaPokebola', { name: p.name })}
          style={{ width: lado * 0.6, height: lado * 0.6 }}
          className="object-contain animate-pokeball-wobble drop-shadow-lg" onError={e => { e.target.style.opacity = '0.3' }} />
        <Placa nombre={p.name} oculto={oculto} ancho={ancho} />
      </div>
    )
  }
  return (
    <div className={clasesFigura({ estados: oculto ? null : p.estados, caido: !oculto && pct <= 0, golpeado })} data-fig={claveCampo(p.uid)}>
      {/* El jugador no ve los HP del Pokémon del máster: solo ▼/▲ */}
      <NumerosFlotantes valor={oculto ? null : p.hp_current} mostrarNumero={false} />
      <div className="relative grid place-items-center" style={{ width: px, height: px }}>
        <span className="fig-plataforma" aria-hidden />
        {oculto ? (
          <div className="fig-sprite rounded-full bg-relleno grid place-items-center" style={{ width: px * 0.8, height: px * 0.8 }}>
            <Silueta uid={p.uid} />
          </div>
        ) : (
          <img src={p.sprite} alt={p.name} draggable={false} width={px} height={px}
            onClick={onPokedex ? () => onPokedex(p) : undefined}
            title={onPokedex ? i18next.t('sala:Escenario.verAEnLa', { name: p.name }) : undefined}
            className={`fig-sprite fig-reposo object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,.6)] ${onPokedex ? 'cursor-pointer' : ''}`}
            onError={e => { e.target.style.opacity = '0.2' }} />
        )}
        {!oculto && clavesEstados(p.estados).includes('dormido') && <span className="fig-zzz" aria-hidden>{i18next.t('sala:Escenario.zzz')}</span>}
        {/* Pokébola y Pokédex a los lados del sprite, no debajo: así el
            Pokémon ocupa el mismo alto que un NPC */}
        {onPokeball && (
          <button onClick={() => onPokeball(p)} title={`Lanzar pokébola a ${oculto ? i18next.t('sala:Escenario.estePokemon') : p.name}`}
            aria-label={`Lanzar pokébola a ${oculto ? i18next.t('sala:Escenario.estePokemon') : p.name}`} data-throw-target={p.uid}
            className="absolute right-full bottom-0 -mr-2 z-[2] w-7 h-7 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-tinte/50 rounded-full">
            <img src={ballSprite} alt="" className="block w-7 h-7 max-w-none object-contain animate-pokeball-idle drop-shadow-md"
              onError={e => { e.target.style.opacity = '0.3' }} />
          </button>
        )}
        {onPokedex && (
          <button onClick={() => onPokedex(p)} title={i18next.t('sala:Escenario.verAEnLa', { name: p.name })} aria-label={i18next.t('sala:Escenario.verAEnLa', { name: p.name })}
            className={`${ICONO_REDONDO} absolute left-full bottom-0 -ml-2 z-[2] w-7 h-7`}>
            <Smartphone size={14} />
          </button>
        )}
      </div>
      <Placa nombre={p.name} nivel={p.level} pct={pct} oculto={oculto} ancho={ancho}>
        {!oculto && (
          <div className="flex flex-wrap justify-center gap-1 mt-1 empty:hidden">
            <TypeBadge type={p.type1} /><TypeBadge type={p.type2} />
            <EstadosChips estados={p.estados} size="chico" />
          </div>
        )}
      </Placa>
      <EfectosChips efectos={efectos} ronda={ronda} className="mt-1" />
    </div>
  )
}

/* Un NPC del DM */
function Npc({ n, lado, efectos, ronda, golpeado }) {
  const oculto = !!n.hidden
  const pct = hpPct(n)
  const px = Math.round(lado * 0.82)
  return (
    <div className={clasesFigura({ estados: oculto ? null : n.estados, caido: !oculto && pct <= 0, golpeado })} data-fig={claveCampo(n.uid)}>
      <NumerosFlotantes valor={oculto ? null : n.hp_current} mostrarNumero={false} />
      <div className="relative grid place-items-center" style={{ width: px, height: px }}>
        <span className="fig-plataforma" aria-hidden />
        {oculto ? (
          <div className="fig-sprite rounded-full bg-relleno grid place-items-center" style={{ width: px * 0.85, height: px * 0.85 }}><Silueta uid={n.uid} npc /></div>
        ) : (
          <img src={`/avatars/${n.avatar}`} alt={n.name} draggable={false} width={px} height={px}
            className="fig-sprite object-cover rounded-full bg-relleno" onError={e => { e.currentTarget.style.opacity = '0.2' }} />
        )}
      </div>
      <Placa nombre={n.name} nivel={n.level} pct={pct} oculto={oculto} ancho={Math.max(96, px + 34)}>
        {!oculto && n.estados && <div className="flex justify-center mt-1"><EstadosChips estados={n.estados} size="chico" /></div>}
      </Placa>
      <EfectosChips efectos={efectos} ronda={ronda} className="mt-1" />
    </div>
  )
}

/* Un compañero: su entrenador y, si lo tiene fuera, su Pokémon. Los estados
   van en el aro alrededor de la figura, como en las propias. Quien tiene el
   turno (el entrenador o su Pokémon, si tira con él) lleva la flecha encima
   y su plataforma se tiñe de violeta. */
function Aliado({ a, lado, efectosPorClave, ronda, enTurno, turnoPokemonId, golpeados }) {
  const pxT = Math.round(lado * 0.72)
  const pk = a.pokemon
  const pxP = pk ? ladoTalla(lado, pk.talla) : 0
  const pctT = pctDe(a.hp, a.hpMax)
  const pctP = pk ? pctDe(pk.hp, pk.hpMax) : 100
  const turnoDelPk = enTurno && pk && turnoPokemonId != null && String(turnoPokemonId) === String(pk.id)
  const flecha = <FlechaTurno className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-[4]" />
  return (
    <div className={`flex items-end gap-2 ${enTurno ? 'z-[3]' : ''}`}>
      <div className={clasesFigura({ estados: a.estados, caido: a.hpMax > 0 && a.hp <= 0, enTurno: enTurno && !turnoDelPk, golpeado: golpeados.has(clavePersonaje(a.id)) })}
        data-fig={clavePersonaje(a.id)}>
        {/* Como en la party: de los demás se ve la flecha, no la cifra */}
        <NumerosFlotantes valor={a.hp} mostrarNumero={false} />
        <div className="relative grid place-items-center" style={{ width: pxT, height: pxT }} {...etiquetaDeEstados(a.estados)}>
          <span className="fig-plataforma" aria-hidden />
          {a.avatar
            ? <img src={a.avatar} alt={a.nombre} width={pxT} height={pxT} draggable={false} className="fig-sprite object-contain"
                onError={e => { e.target.style.opacity = '0.2' }} />
            : <div className="fig-sprite rounded-full bg-relleno grid place-items-center text-[18px] font-black text-texto-2"
                style={{ width: pxT, height: pxT }}>{String(a.nombre || '?').slice(0, 1).toUpperCase()}</div>}
          <EstadosAro estados={a.estados} px={pxT} />
          {enTurno && !turnoDelPk && flecha}
        </div>
        <Placa nombre={a.nombre} pct={pctT} ancho={Math.max(84, pxT + 30)} />
        <EfectosChips efectos={efectosPorClave[clavePersonaje(a.id)] || []} ronda={ronda} compacto className="mt-1" />
      </div>
      {pk && (
        <div className={clasesFigura({ estados: pk.estados, caido: pk.hpMax > 0 && pk.hp <= 0, enTurno: turnoDelPk, golpeado: golpeados.has(clavePokemon(pk.id)) })}
          data-fig={clavePokemon(pk.id)}>
          <NumerosFlotantes key={pk.id} valor={pk.hp} mostrarNumero={false} />
          <div className="relative grid place-items-center" style={{ width: pxP, height: pxP }} {...etiquetaDeEstados(pk.estados)}>
            <span className="fig-plataforma" aria-hidden />
            <img src={pk.sprite} alt={pk.nombre} width={pxP} height={pxP} draggable={false}
              className="fig-sprite fig-reposo object-contain drop-shadow-[0_5px_8px_rgba(0,0,0,.55)]" onError={e => { e.target.style.opacity = '0.2' }} />
            {clavesEstados(pk.estados).includes('dormido') && <span className="fig-zzz" aria-hidden>{i18next.t('sala:Escenario.zzz')}</span>}
            <EstadosAro estados={pk.estados} px={pxP} />
            {turnoDelPk && flecha}
          </div>
          <Placa nombre={pk.nombre} pct={pctP} ancho={Math.max(84, pxP + 30)} />
          <EfectosChips efectos={efectosPorClave[clavePokemon(pk.id)] || []} ronda={ronda} compacto className="mt-1" />
        </div>
      )}
    </div>
  )
}

// Media anchura que ocupan en el centro el entrenador propio y su Pokémon
const HUECO_PROPIO = 152

const pctDe = (hp, max) => (max > 0 ? Math.max(0, Math.min(100, Math.round((hp / max) * 100))) : 100)

/* Celular: un icono redondo con el aro de vida, como las tarjetas plegadas
   del DM, pero sin fondo propio: cada imagen conserva el suyo. Los estados,
   encima del borde de abajo. */
function IconoAro({ src, nombre, hp, pct, estados, caido, golpeado, clave, efectos, ronda, sprite = false }) {
  const px = 29
  return (
    <div className={clasesFigura({ estados, caido, golpeado })} data-fig={clave} title={nombre}>
      <NumerosFlotantes valor={hp} mostrarNumero={false} />
      {/* La columna no recibe toques; con estados, el icono sí: mantenerlo
          pulsado dice cuáles son */}
      <span className={`relative grid place-items-center ${estados ? 'pointer-events-auto' : ''}`} style={{ width: px, height: px }} {...etiquetaDeEstados(estados)}>
        {src
          ? <img src={src} alt={nombre} draggable={false} width={px} height={px}
              className={`fig-sprite relative object-contain ${sprite ? 'scale-125' : 'rounded-full'}`}
              onError={e => { e.target.style.opacity = '0.2' }} />
          : <span className="relative text-[12px] font-black text-texto-2">{String(nombre || '?').slice(0, 1).toUpperCase()}</span>}
        <svg viewBox="0 0 100 100" aria-hidden className="absolute -inset-[3px] w-[35px] h-[35px] -rotate-90 pointer-events-none">
          <circle cx="50" cy="50" r="46" fill="none" strokeWidth="6" className="stroke-pista" />
          <circle cx="50" cy="50" r="46" fill="none" strokeWidth="6" strokeLinecap="round" pathLength="100"
            strokeDasharray={`${pct} 100`} style={{ stroke: hpColor(pct), transition: 'stroke-dasharray .3s' }} />
        </svg>
        {estados && (
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-10"><EstadosChips estados={estados} iconPx={10} /></span>
        )}
      </span>
      <EfectosChips efectos={efectos} ronda={ronda} compacto className="mt-2" />
    </div>
  )
}

/* Celular: una fila por compañero (entrenador y su Pokémon) a la izquierda.
   A la de quien tiene el turno la señala la flecha. */
function ParejaCelular({ a, enTurno, efectosPorClave, ronda, golpeados }) {
  const pk = a.pokemon
  return (
    <div className="relative flex items-start gap-1.5">
      <IconoAro src={a.avatar} nombre={a.nombre} hp={a.hp} pct={pctDe(a.hp, a.hpMax)} estados={a.estados}
        caido={a.hpMax > 0 && a.hp <= 0} golpeado={golpeados.has(clavePersonaje(a.id))} clave={clavePersonaje(a.id)}
        efectos={efectosPorClave[clavePersonaje(a.id)] || []} ronda={ronda} />
      {pk && (
        <IconoAro key={pk.id} src={pk.sprite} nombre={pk.nombre} hp={pk.hp} pct={pctDe(pk.hp, pk.hpMax)} estados={pk.estados} sprite
          caido={pk.hpMax > 0 && pk.hp <= 0} golpeado={golpeados.has(clavePokemon(pk.id))} clave={clavePokemon(pk.id)}
          efectos={efectosPorClave[clavePokemon(pk.id)] || []} ronda={ronda} />
      )}
      {enTurno && <FlechaTurno hacia="izquierda" px={20} className="absolute left-full top-[14px] -translate-y-1/2 ml-2" />}
    </div>
  )
}

/**
 * El campo de la sala para jugadores y espectadores (el DM conserva su panel).
 *
 * Toda la mesa ve la misma escena: los Pokémon y NPC del DM de pie arriba,
 * los compañeros abajo, y quien tiene el turno de pie en su óvalo. El
 * entrenador propio y su Pokémon los pinta TrainerPartida en el centro de
 * abajo (son los que se pueden controlar): aquí se les deja el hueco.
 *
 *   actor              — quién sale al óvalo en este turno (lib/actorTurno.js)
 *   enemigos / npcs    — el campo del DM (lo oculto sale como una silueta genérica)
 *   aliados            — [{ id, userId, nombre, avatar, hp, hpMax, estados, pokemon: { id, nombre, sprite, talla, hp, hpMax, estados } }]
 *   turnoUserId        — de quién es el turno (null sin combate)
 *   turnoPokemonId     — si en ese turno juega su Pokémon, cuál
 *   efectosPorClave    — efectos con duración por objetivo
 *   golpeados          — Set de claves que acaban de recibir un golpe
 *   conFondo           — false si detrás ya hay un terreno o la imagen de un evento
 *   resumido / onResumido — el campo del DM como iconos apilados a la derecha
 *                        (para cuando hay muchos, sobre todo en el celular);
 *                        tocar un icono abre su tarjeta
 */
export default function Escenario({ actor = null, enemigos = [], npcs = [], aliados = [], clima = null, turnoUserId = null, turnoPokemonId = null, turnoDelDm = false,
                                    efectosPorClave = {}, ronda = null, golpeados = new Set(), huecoPropio = true,
                                    esCelular = false, onPokeball = null, ballSprite = null, onPokedex = null, capturaUid = null,
                                    resumido = false, onResumido = null, conFondo = true }) {
  // Resumido: qué tarjetas están abiertas (el resto, solo el icono)
  const [abiertas, setAbiertas] = useState(() => new Set())
  const abrir = (k) => (plegar) => setAbiertas(s => {
    const n = new Set(s)
    if (plegar) n.delete(k); else n.add(k)
    return n
  })
  const totalEnemigos = enemigos.length + npcs.length
  // Cuantos más hay, más pequeños; en el celular parten de un tamaño menor
  const base = esCelular ? 84 : 144
  const ladoE = totalEnemigos > 12 ? Math.round(base * 0.55) : totalEnemigos > 6 ? Math.round(base * 0.72) : totalEnemigos > 3 ? Math.round(base * 0.86) : base
  const ladoA = esCelular ? 40 : (aliados.length > 4 ? 52 : 64)
  // Todos a la izquierda del propio (que va al centro), alineados al borde
  // izquierdo: se llena la fila de abajo y, sin sitio, a una de arriba. Quedan los márgenes y el hueco del propio; si la pila sale muy alta
  // (tablets), se encoge.
  const [pantalla, setPantalla] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const f = () => setPantalla({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const { porFila, escala } = repartirParty(aliados.length,
    huecoPropio ? pantalla.w / 2 - HUECO_PROPIO - 72 : pantalla.w - 160, (pantalla.h - 56) * 0.62)
  const filas = Array.from({ length: Math.ceil(aliados.length / porFila) }, (_, i) => aliados.slice(i * porFila, i * porFila + porFila))
  const filaAliados = (lista) => lista.map(a => (
    <Aliado key={a.id} a={a} lado={ladoA} efectosPorClave={efectosPorClave} ronda={ronda}
      enTurno={turnoUserId != null && String(a.userId) === String(turnoUserId)} turnoPokemonId={turnoPokemonId} golpeados={golpeados} />
  ))

  // El campo empieza 56 px por debajo de la ventana (el hueco de la barra)
  const l = lugarEntrada({ w: pantalla.w, h: pantalla.h, esCelular, total: aliados.length, porFila, escala })

  return (
    <>
      {conFondo && <div className="escenario-fondo" data-clima={clima || undefined} aria-hidden />}
      <EntradaTurno actor={actor} lugar={{ ...l, arriba: l.arriba - 56 }} />
      {/* Resumir o desplegar el campo del DM */}
      {totalEnemigos > 0 && onResumido && (
        <button type="button" onClick={() => onResumido(!resumido)} aria-pressed={resumido}
          data-etiqueta={resumido ? i18next.t('sala:Escenario.verElCampoCompleto') : i18next.t('sala:Escenario.resumirElCampoDel')} data-lado="izq"
          aria-label={resumido ? i18next.t('sala:Escenario.verElCampoCompleto') : i18next.t('sala:Escenario.resumirElCampoDel')}
          className={`modo-oscuro cristal absolute z-[11] right-2 grid place-items-center w-9 h-9 rounded-full text-texto
                      active:scale-95 transition-transform ${esCelular ? 'top-[5.5rem]' : 'top-3'}`}>
          {resumido ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
        </button>
      )}
      {/* Resumido: iconos con su aro de vida apilados a la derecha; al tocar
          uno se abre su tarjeta. No le quita sitio al resto del campo. */}
      {totalEnemigos > 0 && resumido && (
        <div className={`absolute z-10 right-2 flex flex-col items-end gap-2 overflow-y-auto overflow-x-hidden pb-2 ${
          esCelular ? 'top-[8.25rem] max-h-[calc(100%-18rem)]' : 'top-14 max-h-[calc(100%-5rem)]'} ${turnoDelDm ? 'escenario-turno-dm' : ''}`}>
          {/* El zoom va dentro: en el contenedor encogería también su posición */}
          <div className="flex flex-col items-end gap-2" style={{ zoom: esCelular ? 0.65 : 0.8 }}>
          {enemigos.map(p => (
            <div key={p.uid} data-fig={claveCampo(p.uid)} className="flex flex-col items-end">
              <PokemonHpCard p={p} ballSprite={ballSprite}
                onPokeball={onPokeball && !p.inBall && capturaUid !== p.uid ? onPokeball : null}
                onPokedex={onPokedex && !p.hidden && !p.inBall ? onPokedex : null}
                plegada={!abiertas.has(p.uid)} onPlegar={p.inBall ? null : abrir(p.uid)} />
              <EfectosChips efectos={efectosPorClave[claveCampo(p.uid)] || []} ronda={ronda} compacto className="mt-1" />
            </div>
          ))}
          {npcs.map(n => (
            <div key={n.uid} data-fig={claveCampo(n.uid)} className="flex flex-col items-end">
              <NpcHpCard n={n} plegada={!abiertas.has(n.uid)} onPlegar={abrir(n.uid)} />
              <EfectosChips efectos={efectosPorClave[claveCampo(n.uid)] || []} ronda={ronda} compacto className="mt-1" />
            </div>
          ))}
          </div>
        </div>
      )}
      {/* Enemigos: arriba, a la derecha en escritorio y centrados en el celular */}
      {totalEnemigos > 0 && !resumido && (
        <div className={`absolute z-10 flex flex-wrap items-end content-start gap-x-5 gap-y-4 ${
          esCelular ? 'top-[5.5rem] left-14 right-14 justify-center max-h-[40%] overflow-y-auto pb-2'
                    : 'top-[9%] right-[5%] left-[30%] justify-center max-h-[52%] overflow-y-auto pb-3'} ${turnoDelDm ? 'escenario-turno-dm' : ''}`}>
          {enemigos.map(p => (
            <Enemigo key={p.uid} p={p} lado={ladoE} efectos={efectosPorClave[claveCampo(p.uid)] || []} ronda={ronda}
              golpeado={golpeados.has(claveCampo(p.uid))}
              onPokeball={onPokeball && !p.inBall && capturaUid !== p.uid ? onPokeball : null} ballSprite={ballSprite}
              onPokedex={onPokedex && !p.hidden && !p.inBall ? onPokedex : null} />
          ))}
          {npcs.map(n => (
            <Npc key={n.uid} n={n} lado={ladoE} efectos={efectosPorClave[claveCampo(n.uid)] || []} ronda={ronda}
              golpeado={golpeados.has(claveCampo(n.uid))} />
          ))}
        </div>
      )}
      {/* Compañeros: abajo, a la izquierda del propio. En el celular, una pareja
          (entrenador y Pokémon) por fila a la izquierda del campo; el margen de
          la derecha deja sitio a la flecha y al paso adelante. */}
      {aliados.length > 0 && (esCelular ? (
        // Por debajo de las tarjetas del DM (z-10) y sin capturar clics: el margen
        // de la derecha (para el paso y la flecha) tapaba su botón de Pokédex
        <div className="absolute z-[9] pointer-events-none left-[4.125rem] top-[5.5rem] max-h-[calc(100%-15rem)] overflow-y-auto overflow-x-hidden pl-1 pr-28 pb-3 pt-1
                        flex flex-col items-start gap-3">
          {aliados.map(a => (
            <ParejaCelular key={a.id} a={a} efectosPorClave={efectosPorClave} ronda={ronda} golpeados={golpeados}
              enTurno={turnoUserId != null && String(a.userId) === String(turnoUserId)} />
          ))}
        </div>
      ) : (
        <div className={`absolute z-10 bottom-4 pointer-events-none ${huecoPropio ? 'left-[4.5rem]' : 'left-20 right-20'}`}>
          {/* El zoom va dentro: en el contenedor encogería también su posición */}
          <div className={`flex flex-col-reverse gap-y-16 ${huecoPropio ? 'items-start' : 'items-center'}`} style={{ zoom: escala }}>
            {filas.map((fila, i) => <div key={i} className="flex items-end gap-6 pointer-events-auto">{filaAliados(fila)}</div>)}
          </div>
        </div>
      ))}
    </>
  )
}
