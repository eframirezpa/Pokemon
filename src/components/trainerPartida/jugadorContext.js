import { createContext, useContext } from 'react'

/**
 * Lo que comparten las piezas de la sala del jugador (CampoPropio,
 * PanelesControl, Ventanas*): quién es, su personaje y su Pokémon, sus estados
 * y las ventanas que se abren desde la columna de iconos. Lo pone TrainerPartida.
 */
export const JugadorContext = createContext(null)
export const useJugador = () => useContext(JugadorContext)
