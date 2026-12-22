// Tipos con animación propia (FuegoFx para Fire, TipoFx para el resto) en vez de la bola de color.
// Lo que no esté aquí (Typeless: Struggle) sigue con la bola.
export const TIPOS_CON_LIENZO = ['Water', 'Ice', 'Electric', 'Grass', 'Poison', 'Ground', 'Rock', 'Psychic', 'Ghost', 'Dragon', 'Dark', 'Fairy', 'Steel', 'Fighting', 'Flying', 'Bug', 'Normal']
export const TIPOS_CON_FX = ['Fire', ...TIPOS_CON_LIENZO]

// El tinte de una zona que dura, por tipo del movimiento
export const COLOR_ZONA = {
  Fire: [255, 120, 40], Water: [60, 150, 255], Ice: [150, 225, 255], Electric: [255, 214, 10], Grass: [80, 200, 90], Poison: [175, 90, 220],
  Ground: [200, 160, 90], Rock: [170, 150, 110], Psychic: [248, 88, 136], Fairy: [255, 150, 210], Ghost: [120, 90, 190], Dragon: [110, 90, 250],
  Dark: [90, 80, 100], Steel: [170, 185, 200], Flying: [150, 190, 250], Bug: [160, 200, 40], Fighting: [220, 80, 60], Normal: [200, 200, 190], otro: [199, 125, 255],
}
