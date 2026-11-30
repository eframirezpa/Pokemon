import { createContext, useContext } from 'react'

/**
 * Lo común de la sala para sus piezas (CentroSala, Ventanas*, BarraSuperior…):
 * todo lo del canal en tiempo real (usePartidaPresence: estado y send*), más
 * id, user, isMaster, personajeId y pokemonInvocado. Así esas piezas no
 * reciben decenas de props sueltos. Lo pone PartidaRoom.
 */
export const SalaContext = createContext(null)
export const useSala = () => useContext(SalaContext)
