import { leerEstados } from './estados'

/**
 * Atributos para que EtiquetasIconos muestre el nombre de los estados al pasar
 * el ratón o al mantener pulsado. Sin estados, nada: el elemento queda igual.
 *   data-solo-al-pasar     fuera del botón "?", que muestra todas a la vez
 *   data-etiqueta-encima   también se lee dentro de una ventana (la party)
 */
export const etiquetaDeEstados = (estados) => {
  const lista = leerEstados(estados)
  if (!lista.length) return {}
  return { 'data-etiqueta': lista.map(e => e.label).join(' · '), 'data-solo-al-pasar': '', 'data-etiqueta-encima': '' }
}
