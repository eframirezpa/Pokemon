// El entrenador propio y su Pokémon en el campo, la columna de iconos y la barra de turno.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useJugador } from './jugadorContext'
import i18next from 'i18next'
import { ExhaustMarca, FichaCampo } from './MarcasFigura'
import { IdCard, User, Backpack, Shield, Sword, Monitor, Pencil, PencilOff, BedDouble, UserX, UserCheck } from 'lucide-react'
import GrupoIconos from '../partidaRoom/GrupoIconos'
import BotonBandejaDados from '../dados/BotonBandejaDados'
import NumerosFlotantes from '../NumerosFlotantes'
import CasillasAccion from '../partida/CasillasAccion'
import EfectosChips from '../partida/EfectosChips'
import { clavesEstados } from '../../lib/estados'
import { clavePokemon, clavePersonaje } from '../../lib/efectos'
import PokeballsIcon from '../PokeballsIcon'
import { EstadosAro } from '../EstadosControl'
import FlechaTurno from '../partida/FlechaTurno'
import { etiquetaDeEstados } from '../../lib/etiquetaEstados'
import { AuraInspirado } from '../InspiradoAura'
import TerrenoPiso from '../TerrenoPiso'
import { ClimaIcono } from '../partida/ClimaChip'
import { TurnoIcono } from '../partida/TurnoIcono'
import { ladoTalla } from '../../lib/tallas'

const IconoEquipo = ({ size }) => (
  <span className="relative inline-flex items-center justify-center" aria-hidden>
    <Shield size={size} />
    <Sword size={11} className="absolute -bottom-1 -right-1.5" />
  </span>
)

export default function CampoPropio({ sinTop = false, abrirDescanso, alternarPartyCampo, avatarPx, efectosMesa, escena, exhaustInvocado, exhaustTrainer, hideBottomIcons, iniciativa, invocadoParty, invocadoTalla, ladoBase, miParty, miTurno, partyOculta, sideBtn, terminarTurno, terrenoPokemon, terrenoTrainer, turnoBusy, vidaInvocado }) {
  const { charEstados, clima, id, invocadoSprite, isEditable, isInspirado, nombrePj, openPokemonControl, openTrainerControl, partidaApiRef, personajeId, pokeEstados, pokemonInvocado, setAvisoEditar, setShowBelt, setShowChar, setShowEquip, setShowMochila, setShowPC, turnoDelPokemon, user } = useJugador()
  return (
    <>
      {/* Zona inferior: sprite del jugador + sprite del Pokémon invocado */}
      {/* fixed y no absolute: con muchos Pokémon invocados el contenedor crece
          y el bottom-4 quedaba anclado al final del contenido, no al de la
          pantalla, así que al hacer scroll los iconos se iban al medio.
          z-[48] los deja por encima de todo el campo -- las tarjetas de los
          invocados van en z-10 y llegaban a taparlos hasta impedir el clic --
          y por debajo de los modales, que empiezan en z-50. */}
      {!hideBottomIcons && (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[48] flex items-end justify-center gap-10">
        {/* Los estados puestos van en un aro alrededor de cada avatar; el
            botón para cambiarlos vive en el panel de combate, junto al de fórmula. */}
        {user?.avatar_face_url && (
          <div className="flex items-end gap-1.5">
            <div className={`fig gap-1 ${Number(miParty?.personaje_hp) > 0 && Number(miParty?.personaje_current_hp) <= 0 ? 'fig-caido' : ''}`}
              data-fig={clavePersonaje(personajeId)}>
              <div className="relative fig-sprite" {...etiquetaDeEstados(charEstados)}>
                {/* Plataforma bajo el avatar (el terreno, si hay, pinta su propio suelo) */}
                {!terrenoTrainer && <span aria-hidden className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-[130%] h-3.5 rounded-[50%] bg-[#1F1F27] border-2 border-[#3A3A47] -z-10" />}
                <EstadosAro estados={charEstados} px={avatarPx} />
                {/* Flecha de quien tiene el turno, la misma que ven los demás */}
                {miTurno && !turnoDelPokemon && <FlechaTurno className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-20" />}
                {/* El aviso (el signo de información) vive en el panel de
                    combate, junto al botón de fórmula; aquí solo queda el
                    aura, que se ve tanto en este icono como en la party. */}
                {isInspirado && <AuraInspirado size={ladoBase} />}
                {/* Daño y curación propios: aquí sí se ve la cifra */}
                <NumerosFlotantes valor={miParty?.personaje_current_hp ?? null} />
                <button onClick={openTrainerControl} title={i18next.t('sala:CampoPropio.controlarJugador')}
                  className="relative transition-transform hover:scale-105">
                  {/* data-throw-origin: PartidaRoom lo mide para lanzar la pokébola desde aquí */}
                  <img src={user.avatar_face_url} alt={i18next.t('sala:CampoPropio.jugador')} data-throw-origin="1"
                    className="object-contain" style={{ width: ladoBase, height: ladoBase }} onError={e => { e.target.style.opacity = '0.2' }} />
                </button>
                <ExhaustMarca nivel={exhaustTrainer} />
              </div>
              <TerrenoPiso terreno={terrenoTrainer} width={avatarPx} reservar={!!(terrenoTrainer || terrenoPokemon)} />
              <FichaCampo nombre={nombrePj} cur={miParty?.personaje_current_hp} max={miParty?.personaje_hp} />
              <EfectosChips efectos={efectosMesa.filter(e => e.objetivo_clave === clavePersonaje(personajeId))} ronda={escena.ronda}
                onQuitar={(idE) => partidaApiRef.current?.sacarEfecto?.(idE)} />
            </div>
          </div>
        )}
        {pokemonInvocado && invocadoSprite && (
          <div className="flex items-end gap-1.5">
            <div className={`fig gap-1 ${clavesEstados(pokeEstados).map(c => `fig-estado-${c}`).join(' ')} ${
                Number(invocadoParty?.pokemon_hp) > 0 && Number(vidaInvocado) <= 0 ? 'fig-caido' : ''}`}
              data-fig={clavePokemon(pokemonInvocado)}>
              <button onClick={openPokemonControl} title={i18next.t('sala:CampoPropio.controlarPokemon')} {...etiquetaDeEstados(pokeEstados)}
                className={`relative transition-transform hover:scale-105 ${turnoDelPokemon ? 'animate-turno-anillo' : ''}`}>
                {!terrenoPokemon && <span aria-hidden className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-[130%] h-3.5 rounded-[50%] bg-[#1F1F27] border-2 border-[#3A3A47] -z-10" />}
                <EstadosAro estados={pokeEstados} px={ladoTalla(avatarPx, invocadoTalla)} />
                {turnoDelPokemon && <FlechaTurno className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-20" />}
                {/* key: al cambiar de Pokémon invocado se empieza de cero; si no,
                    la diferencia de vida entre uno y otro salía como daño o curación */}
                <NumerosFlotantes key={pokemonInvocado} valor={vidaInvocado} />
                <img src={invocadoSprite} alt={i18next.t('sala:CampoPropio.pokemonInvocado')}
                  width={ladoTalla(ladoBase, invocadoTalla)} height={ladoTalla(ladoBase, invocadoTalla)}
                  className={`fig-sprite object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,.6)] ${Number(vidaInvocado) > 0 ? 'animate-poke-hop-idle' : ''}`}
                  onError={e => { e.target.style.opacity = '0.2' }} />
                <ExhaustMarca nivel={exhaustInvocado} />
              </button>
              <TerrenoPiso terreno={terrenoPokemon} width={avatarPx} reservar={!!(terrenoTrainer || terrenoPokemon)} />
              <FichaCampo nombre={invocadoParty?.pokemon_apodo} cur={invocadoParty?.pokemon_current_hp} max={invocadoParty?.pokemon_hp} />
              <EfectosChips efectos={efectosMesa.filter(e => e.objetivo_clave === clavePokemon(pokemonInvocado))} ronda={escena.ronda}
                onQuitar={(idE) => partidaApiRef.current?.sacarEfecto?.(idE)} />
            </div>
          </div>
        )}
      </div>
      )}

      {/* Arriba al centro, entre el aviso del master y "Salir": turno en
          curso (icono que se despliega en la barra; con halo si me toca) y
          clima. Los márgenes dejan sitio a esos dos botones; la barra se
          recorta si no cabe. El bloque no captura clics, solo sus piezas. */}
      {/* Con lo de arriba escondido (el ojito del mapa), en mi turno queda solo el botón de terminarlo */}
      {sinTop && miTurno && (
        <button type="button" onClick={terminarTurno} disabled={turnoBusy}
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[46] h-10 px-4 rounded-full bg-acento text-white text-[14px] font-bold shadow-lg hover:bg-acento-hover disabled:opacity-50">
          {i18next.t('sala:BarraTurno.terminar')} {i18next.t('sala:BarraTurno.turno')}
        </button>
      )}
      <div className={`fixed top-3 left-[4.5rem] right-[4rem] z-[46] flex items-start justify-center gap-2 pointer-events-none ${sinTop ? 'hidden' : ''}`}>
        <div className="min-w-0 flex flex-col items-center gap-1.5">
          <TurnoIcono iniciativa={iniciativa} userId={user?.user_id} onTerminar={terminarTurno} busy={turnoBusy} partidaId={id} />
          {/* Tus casillas del turno: se marcan solas al actuar y se pueden tocar */}
          <CasillasAccion iniciativa={iniciativa} clave={`u${user?.user_id}`} editable
            onCambiar={(patch) => partidaApiRef.current?.cambiarCasillas?.(patch)} />
        </div>
        {clima && (
          <div className="shrink-0 pointer-events-auto">
            <ClimaIcono clima={clima} />
          </div>
        )}
      </div>

      {/* Debajo del icono Mesa la columna de botones (el z-[47] es para que su bandeja quede sobre el campo) */}
      <div className="icono-izq fixed left-3 top-28 z-[47] pointer-events-none">

      <div className="pointer-events-auto flex flex-col gap-2">
          {personajeId && <BotonBandejaDados />}
          {/* Lo del personaje, agrupado. Editar: activo solo si el master lo permite a este jugador */}
          {personajeId && (
            <GrupoIconos titulo={i18next.t('sala:CampoPropio.jugador')} Icono={IdCard} className="relative" opciones={[
              { nombre: i18next.t('sala:CampoPropio.ficha'), Icono: User, onClick: () => setShowChar(true) },
              { nombre: i18next.t('sala:CampoPropio.mochila'), Icono: Backpack, onClick: () => setShowMochila(true) },
              { nombre: i18next.t('comun:nombres.equipo'), Icono: IconoEquipo, onClick: () => setShowEquip(true) },
              { nombre: i18next.t('comun:nombres.cinturon'), Icono: PokeballsIcon, onClick: () => setShowBelt(true) },
              { nombre: i18next.t('comun:nombres.pc'), Icono: Monitor, onClick: () => setShowPC(true), ayuda: i18next.t('comun:nombres.femputadora') },
              { nombre: i18next.t('sala:CampoPropio.editar'), Icono: isEditable ? Pencil : PencilOff, onClick: () => setAvisoEditar(true),
                inactivo: !isEditable, ayuda: isEditable ? i18next.t('sala:CampoPropio.editarPersonaje') : i18next.t('sala:CampoPropio.editarPersonajeElDm') },
            ]} />
          )}

          {/* Descansos: el visto bueno del DM se pide dentro de la ventana */}
          {personajeId && (
            <button onClick={abrirDescanso} className={sideBtn} data-etiqueta={i18next.t('sala:CampoPropio.descanso')} aria-label={i18next.t('sala:CampoPropio.tomarUnDescanso')}>
              <BedDouble size={18} />
            </button>
          )}

          {/* Mostrar u ocultar a los compañeros en el campo */}
          <button onClick={alternarPartyCampo} className={sideBtn} aria-pressed={partyOculta}
            data-etiqueta={partyOculta ? i18next.t('sala:CampoPropio.mostrarLaPartyEn') : i18next.t('sala:CampoPropio.ocultarLaPartyDel')}
            aria-label={partyOculta ? i18next.t('sala:CampoPropio.mostrarLaPartyEn') : i18next.t('sala:CampoPropio.ocultarLaPartyDel')}>
            {/* El icono dice lo que hará: ocultar (X) o volver a mostrar (✓) */}
            {partyOculta ? <UserCheck size={18} /> : <UserX size={18} />}
          </button>
      </div>
      </div>
    </>
  )
}
