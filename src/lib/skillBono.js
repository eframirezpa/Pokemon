// Lo que la proficiencia suma a una prueba de skill.
//
//   competente → prof · experto → prof dos veces
//   sin proficiencia → 0, o la mitad redondeada abajo con Generalist
//   (Hobbyist nv 9: "add half your Proficiency Bonus, round down, to any
//   ability check ... that uses a skill proficiency you lack")
//
// Una sola función para el entrenador y los Pokémon, en la ficha y en la mesa.
export const bonoProfSkill = ({ pref = false, expert = false, prof = 0, mediaProf = false } = {}) => {
  const p = Number(prof) || 0
  if (pref) return expert ? p * 2 : p
  return mediaProf ? Math.floor(p / 2) : 0
}
