// Siglas y términos que aparecen en la sala, con su nombre completo y qué
// significan. Una sola lista: la usan <Sigla> (al tocar una sigla) y la
// ayuda de la sala.
export const GLOSARIO = {
  HP:   { nombre: 'Puntos de vida', texto: 'Cuánto aguanta. Al llegar a 0 queda debilitado.' },
  AC:   { nombre: 'Clase de armadura', texto: 'El número que tiene que igualar o superar una tirada de ataque para acertar.' },
  PROF: { nombre: 'Bono de proficiencia', texto: 'Se suma a lo que se le da bien: ataques, salvaciones y habilidades competentes. Sube con el nivel.' },
  SR:   { nombre: 'Rango de la especie', texto: 'Qué tan fuerte es la especie. Cuenta para la dificultad de atraparlo y para la experiencia que da.' },
  STAB: { nombre: 'Bono por mismo tipo', texto: 'Daño extra cuando el movimiento es de uno de los tipos del Pokémon.' },
  INIT: { nombre: 'Iniciativa', texto: 'Lo que se suma al d20 para decidir el orden de los turnos.' },
  EXH:  { nombre: 'Agotamiento', texto: 'Niveles de cansancio. Cada nivel penaliza habilidades, ataques y salvaciones.' },
  DSTS: { nombre: 'Salvaciones de muerte superadas', texto: 'Con 0 de vida se tira al empezar el turno: con tres superadas se estabiliza.' },
  DSTF: { nombre: 'Salvaciones de muerte falladas', texto: 'Con tres falladas, muere.' },
  PP:   { nombre: 'Puntos de poder', texto: 'Las veces que se puede usar un movimiento antes de descansar.' },
  DC:   { nombre: 'Dificultad', texto: 'El número que hay que igualar o superar en una salvación o una prueba.' },
  XP:   { nombre: 'Experiencia', texto: 'Lo que hace subir de nivel a un Pokémon.' },
  LV:   { nombre: 'Nivel', texto: 'El nivel del Pokémon o del entrenador.' },
  'HIT DICE': { nombre: 'Dados de golpe', texto: 'Dados que se gastan en un descanso corto para recuperar vida.' },
  'POKE LVS': { nombre: 'Niveles de Pokémon', texto: 'La suma de niveles de tus Pokémon más altos. De ella sale el nivel del entrenador.' },
  STR:  { nombre: 'Fuerza', texto: 'Característica: fuerza física.' },
  DEX:  { nombre: 'Destreza', texto: 'Característica: agilidad y reflejos.' },
  CON:  { nombre: 'Constitución', texto: 'Característica: aguante.' },
  INT:  { nombre: 'Inteligencia', texto: 'Característica: razonamiento y memoria.' },
  WIS:  { nombre: 'Sabiduría', texto: 'Característica: percepción e intuición.' },
  CHA:  { nombre: 'Carisma', texto: 'Característica: presencia y trato.' },
}

const limpiar = (s) => String(s || '').trim().toUpperCase().replace(/\.$/, '')

/** La entrada de una sigla ("EXH", "Hit Dice", "poke lvs"), o null. */
export const terminoDe = (sigla) => GLOSARIO[limpiar(sigla)] || null

/** Texto para un tooltip: "Agotamiento: niveles de cansancio…" */
export const tituloDe = (sigla) => {
  const t = terminoDe(sigla)
  return t ? `${t.nombre}: ${t.texto}` : undefined
}

/** El glosario como lista ordenada para la ayuda. */
export const listaGlosario = () => Object.entries(GLOSARIO).map(([sigla, t]) => ({ sigla, ...t }))
