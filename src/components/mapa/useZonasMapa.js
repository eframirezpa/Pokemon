// Las zonas que duran (lib/zonasMapa.js) listas para pintar: las usan la sala (MapaSala) y la pantalla del televisor (MapaTv).
import { useMemo } from 'react'
import { capaDeCasillas } from '../../lib/mapa'
import { textoRestante } from '../../lib/efectos'
import { casillasDeZona, zonasDeEfectos } from '../../lib/zonasMapa'
import { txt } from '../../lib/txt'

/**
 * `efectos`: la lista de efectos de la mesa. Devuelve:
 *   zonasVivas — cada zona con sus casillas y su capa de bits
 *   nubes      — lo que pinta VistaMapa: { id, bits, tipo, nombre, resta, descripcion, col, fila }
 */
export function useZonasMapa({ efectos, mapaId, cols, filas, ronda }) {
  const listaZonas = useMemo(() => zonasDeEfectos(efectos, mapaId), [efectos, mapaId])
  const firma = listaZonas.map(z => `${z.id}=${z.efecto.objetivo_clave}`).join('|')
  const zonasVivas = useMemo(
    () => listaZonas.map(z => { const casillas = casillasDeZona(z, cols, filas); return { ...z, casillas, bits: capaDeCasillas(casillas, cols, filas) } }).filter(z => z.casillas.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la geometría solo cambia con las claves, no con cada relectura de los efectos
    [firma, cols, filas])
  const nubes = useMemo(() => zonasVivas.map(z => {
    const efecto = listaZonas.find(x => x.id === z.id)?.efecto || z.efecto
    return {
      id: z.id, bits: z.bits, tipo: z.tipo, nombre: z.nombre, origenNombre: z.origenNombre,
      resta: textoRestante(efecto, ronda),
      descripcion: txt(efecto.movimiento, 'move_description') ?? z.descripcion,
      // la etiqueta va en el borde de arriba, para no tapar a quien esté dentro
      col: z.casillas.reduce((a, c) => a + c.col, 0) / z.casillas.length, fila: Math.max(0, Math.min(...z.casillas.map(c => c.fila)) - 0.9),
    }
  }), [zonasVivas, listaZonas, ronda])
  return { zonasVivas, nubes }
}
