// Acciones de la sala que usa el padre (TrainerPartida) a través de apiRef.
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { siluetaDe, SILUETA_NPC } from '../lib/siluetas'
import { useEffect } from 'react'

export function useApiSala({
  activeNpcs, activePokemons, apiRef, cambiarCasillas, gastarCasilla, loadPokeballs, ponerEfecto,
  presentes, sacarEfecto, sendActivity, sendAtaqueJugador, sendAttack, sendCaptura, sendFxMesa,
  sendMasterMessage, sendPartyUpdate, terminarTurno, user,
}) {
  // Expone acciones de la partida al componente padre (p. ej. TrainerPartida).
  // reloadPokeballs lo llama la mochila al cerrarse, para que el icono y el panel
  // reflejen al instante las pokébolas que se acaban de agregar.
  useEffect(() => {
    // apiRef es un ref que entrega el padre para llamar a la sala: escribirlo es su uso
    if (apiRef) apiRef.current = {
      sendPartyUpdate, sendAttack, reloadPokeballs: loadPokeballs, getPresentes: () => presentes,
      // Mecánicas de mesa: casillas de acción, efectos con duración, animaciones
      gastarCasilla, cambiarCasillas, ponerEfecto, sacarEfecto, sendFxMesa,
      // Anuncio de partida: el mensaje del DM, la línea de actividad y el aviso
      // central. Los tres juntos son lo que hace el máster al entregar un
      // Pokémon, y las acciones del trainer deben verse igual.
      // Solo la línea del log de actividad, sin el aviso central para toda la mesa
      registrar: (texto, tipo = null) => sendActivity(texto, 'master', tipo),
      // La barra de turno del entrenador vive en su columna (TrainerPartida)
      terminarTurno,
      // A quién se puede atacar: Pokémon del máster fuera de la pokébola y NPC.
      // Ocultos: sin nombre en el selector ni en el chat, pero con sus tipos,
      // que hacen falta para la efectividad del daño.
      getObjetivos: () => [
        ...activePokemons.filter(p => !p.inBall).map(p => ({
          clave: `pokemon-${p.uid}`, tipo: 'pokemon', uid: p.uid, hidden: !!p.hidden,
          nombre: p.hidden ? '???' : p.name, nombreChat: p.hidden ? 'el Pokémon' : p.name,
          // Oculto: silueta genérica, la del sprite real delataba la especie
          sprite: p.hidden ? siluetaDe(p.uid) : p.sprite, type1: p.type1, type2: p.type2,
          salvaje: p.salvaje !== false,
        })),
        ...activeNpcs.map(n => ({
          clave: `npc-${n.uid}`, tipo: 'npc', uid: n.uid, hidden: !!n.hidden,
          nombre: n.hidden ? '???' : n.name, nombreChat: n.hidden ? 'alguien' : n.name,
          // Como en su tarjeta del campo: el avatar es un archivo de /avatars, y
          // oculto no se muestra (silueta genérica, la de su tarjeta)
          sprite: n.hidden ? SILUETA_NPC : n.avatar ? `/avatars/${n.avatar}` : null,
        })),
      ],
      // Etapa 7: el resultado del ataque va a la pantalla del DM, que lo resuelve
      enviarAtaque: (p) => {
        if (!['pokemon', 'npc'].includes(p?.objetivo?.tipo)) return
        sendAtaqueJugador({ ...p, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, user_id: user?.user_id })
      },
      // textoLog: versión larga para el registro, si la hay
      anunciar: (texto, trainer, pokemon, tipo = null, textoLog = null) => {
        sendMasterMessage(texto)
        sendActivity(textoLog || texto, 'master', tipo)
        if (trainer) sendCaptura(trainer, pokemon, texto)
      },
    }
  }, [apiRef, gastarCasilla, cambiarCasillas, ponerEfecto, sacarEfecto, sendFxMesa, sendPartyUpdate, sendAttack, loadPokeballs, presentes, sendMasterMessage, sendActivity, sendCaptura, terminarTurno, activePokemons, activeNpcs, sendAtaqueJugador, user?.user_id])
}
