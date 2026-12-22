// Marcas que un ataque deja unos segundos sobre el terreno del mapa, según su
// tipo: quemadura (fuego), piso congelado (hielo), charco (agua), maticas
// (hierba), charco tóxico (veneno), chamusquina (eléctrico), grietas (tierra)
// cascotes (roca) y una runa dentro de un círculo (psíquico). Los demás tipos no dejan nada. Las animaciones de la sala (useFxSala) las
// anuncian aquí y el mapa, si está puesto, las pinta donde está la ficha
// golpeada. Sin mapa no pasa nada.
const oyentes = new Set()

/** Qué deja cada tipo de movimiento (los que no están, nada) */
export const MARCA_DE_TIPO = { Fire: 'fuego', Ice: 'hielo', Water: 'agua', Grass: 'hierba', Poison: 'veneno', Electric: 'rayo', Ground: 'tierra', Rock: 'roca', Psychic: 'runa' }

/** `marca`: { clave (la de la figura golpeada, lib/efectos.js), tipo: uno de MARCA_DE_TIPO } */
export const marcarMapa = (marca) => { oyentes.forEach(fn => { try { fn(marca) } catch { /* un oyente roto no frena a los demás */ } }) }
/** Suscribe al mapa; devuelve cómo darse de baja */
export const alMarcarMapa = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn) }
