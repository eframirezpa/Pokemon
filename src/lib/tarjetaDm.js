// Clases comunes de las tarjetas del DM (Pokémon y NPC del campo).

export const ICONO_DM = 'shrink-0 w-9 h-9 rounded-lg grid place-items-center transition-colors hover:bg-relleno-2'

/* Los jugadores no lo ven: se distingue de un vistazo por la etiqueta, el
   borde punteado y el fondo apagado */
export const claseTarjetaDm = (hidden) => `relative border rounded-xl p-3 shadow-lg self-start ${
  hidden ? 'border-dashed border-tinte/50 bg-superficie/45' : 'border-separador bg-superficie'}`
