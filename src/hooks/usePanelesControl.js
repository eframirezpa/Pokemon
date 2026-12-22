// Abrir los paneles de combate del entrenador y del Pokémon (cargan su ficha) y lo que pasa tras curar, aprender una MT, evolucionar o mejorar.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { txt } from '../lib/txt'
import { bonoProfSkill } from '../lib/skillBono'
import i18next from 'i18next'
import { useEffect, useRef } from 'react'
import { apiFetch } from '../api'
import { hpValues } from '../lib/hp'
import { buildProfs } from '../lib/profs'
import { construirSkillsTrainer } from '../lib/trainerStats'
import { acDelTrainer } from '../lib/trainerCombatShared'

export function usePanelesControl({
  nombrePj, openControl, partidaApiRef, partyVersion, personajeId, pokemonInvocado,
  setCargandoPanel, setCharData, setCharEstados, setCharEstadosMeta, setCharNombre, setCharProfs,
  setCharSkills, setEspecialidades, setEvoAuto, setHdPoke, setHdTrainer, setInvocadoSprite,
  setInvocadoTalla, setOpenControl, setPokeData, setPokeEstados, setPokeEstadosMeta, setRecursos,
  setRecursosFeat, setRecursosRasgos, setRecursosTitulo, setTickParty, trasEventoPokemon,
}) {
  const openTrainerControl = async () => {
    setCargandoPanel('trainer')
    try {
      // /full trae stats, feats y especialidades: el HP se calcula con sus bonos
      const d = await apiFetch(`/personaje/${personajeId}/full`).then(r => r.json())
      const { max, cur } = hpValues(d)
      // Rasgos de la ruta que ya alcanzó: los de nivel <= su nivel actual
      const nivel = Number(d.personaje_level) || 1
      const rasgos = d.path
        ? [2, 5, 9, 15]
            .filter(n => nivel >= n && (d.path[`path_level_${n}_feature_name`] || d.path[`path_level_${n}_description`]))
            .map(n => ({
              nivel: n,
              nombre: d.path[`path_level_${n}_feature_name`],
              descripcion: txt(d.path, `path_level_${n}_description`),
              bonos: (d.path.bonos_catalogo || []).filter(b => Number(b.level) === n),
            }))
        : []
      const { skills: skillsTrainer, dexMod, stats: statsTrainer } = construirSkillsTrainer(d)
      // Proficiencias de arma: salen de este mismo /full, así que la pestaña
      // Weapon no tiene que volver a pedirlo. Importa el feat que la otorga —
      // si dejó de estar vigente, el arma ya no cuenta como proficiente.
      const profsTrainer = buildProfs(d)

      // Ya está todo calculado: recién aquí se hace el cambio, de una sola vez.
      setCharNombre(d.nombre_personaje || '')
      setCharEstados(d.personaje_estados ?? null)
      setCharEstadosMeta(d.personaje_estados_meta ?? null)
      setCharProfs(profsTrainer)
      setRecursosRasgos(rasgos)
      // Recursos de la ruta y su título: el nombre del path, o "Trainer"
      // mientras no tenga uno (nivel 1).
      setRecursos(Array.isArray(d.path_recursos) ? d.path_recursos : [])
      setRecursosTitulo(d.path?.path_name || 'Trainer')
      setCharSkills(skillsTrainer)
      setEspecialidades(Array.isArray(d.specializations) ? d.specializations : [])
      setCharData({
        stats: statsTrainer,
        hp: cur, hpMax: max,
        level: nivel,
        // Van en la columna izquierda, donde el Pokémon lleva STAB/PROF/AC
        prof: d.personaje_prof,
        ac:   acDelTrainer(d, dexMod),
        sr:   d.personaje_sr,
        init: dexMod,
        // Ranger nv 2: el back ya suma el +10 y da trepar/nadar
        speeds: d.velocidades_ruta
          ? [['Speed', `${d.velocidades_ruta.caminar} ft`], ...d.velocidades_ruta.extra.map(([n, v]) => [n, `${v} ft`])]
          : d.personaje_speed != null ? [['Speed', `${d.personaje_speed} ft`]] : [],
        exhaust: d.personaje_exahust_lvl ?? 0, dsts: d.personaje_dsts ?? 0, dstf: d.personaje_dstf ?? 0,
        // Bono de ataque de su ruta, para el campo Bonus de la fórmula
        attack_bonus_path: d.attack_bonus_path || { total: 0, detalle: [] },
      })
      setHdTrainer({ actual: d.personaje_hit_dice_left ?? 0, maximo: d.hit_dice_pool ?? 0 })
      setRecursosFeat(Array.isArray(d.feat_recursos) ? d.feat_recursos : [])
      setPokeData(null)
      setOpenControl('trainer')
    } catch { /* si falla, se queda donde estaba en vez de dejar el hueco */ }
    finally { setCargandoPanel(null) }
  }

  // Tras usar un item (HP o PP): avisa a la party y, si fue sobre mi Pokémon
  // invocado, relee sus movimientos y HP. El panel los tenía cargados al abrirse
  // y no los volvía a pedir, así que los PP recuperados solo se veían al recargar.
  const alCurar = (r, obj, item) => {
    partidaApiRef.current?.sendPartyUpdate?.()
    // Al log de la partida: quién usó qué, sobre quién y con qué resultado
    const efecto = r.tipoEfecto === 'estado'
      ? (r.exito === false ? `no lo logró (Medicine ${r.total} contra DC ${r.dc})` : `curó ${(r.curados || []).join(', ')}`)
      : r.tipoEfecto === 'pp' ? `restauró ${r.restaurado} PP${r.movimientos > 1 ? ` (${r.movimientos} movimientos)` : ''}`
      : `recuperó ${r.curado} HP`
    partidaApiRef.current?.registrar?.(
      `${nombrePj || 'Un entrenador'} usó ${item?.item_name || 'un item'} en ${r.objetivo}: ${efecto}`, 'item')
    setTickParty(t => t + 1)
    if (obj?.tipo !== 'pokemon' || String(obj.id_personaje) !== String(personajeId)
        || String(obj.id_personaje_pokemon) !== String(pokemonInvocado)) return
    apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}`).then(r => r.json())
      .then(d => setPokeData(p => p && ({
        ...p,
        moves: Array.isArray(d.moves) ? d.moves : p.moves,
        hp: d.pokemon_current_hp ?? p.hpMax ?? p.hp,
      })))
      .catch(() => {})
  }

  // TM usado desde la pestaña Items: a la actividad, aviso a la party y, si fue
  // el Pokémon invocado, se releen sus movimientos para el panel abierto
  const alAprenderTm = (r) => {
    partidaApiRef.current?.registrar?.(r.texto, 'item')
    partidaApiRef.current?.sendPartyUpdate?.()
    setTickParty(t => t + 1)
    if (String(r.id_personaje_pokemon) !== String(pokemonInvocado)) return
    apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}`).then(res => res.json())
      .then(d => setPokeData(p => p && ({ ...p, moves: Array.isArray(d.moves) ? d.moves : p.moves })))
      .catch(() => {})
  }

  // Si otro jugador (o el máster) cura o cambia mis HP/PP mientras tengo un panel
  // abierto, ese panel sigue con lo que cargó al abrirse. Cada party_update relee
  // solo el HP (del entrenador) o los PP y el HP (del Pokémon) del panel abierto.
  const controlRef = useRef({ openControl: null, pokemonInvocado: null })
  useEffect(() => { controlRef.current = { openControl, pokemonInvocado } })
  useEffect(() => {
    if (!personajeId || !partyVersion) return
    const { openControl: abierto, pokemonInvocado: idpp } = controlRef.current
    if (abierto === 'trainer') {
      apiFetch(`/personaje/${personajeId}`).then(r => r.json())
        .then(d => setCharData(p => p && ({ ...p, hp: d?.personaje_current_hp ?? p.hpMax ?? p.hp })))
        .catch(() => {})
    } else if (abierto === 'pokemon' && idpp) {
      apiFetch(`/personaje/${personajeId}/pokemon/${idpp}`).then(r => r.json())
        .then(d => setPokeData(p => p && ({
          ...p,
          moves: Array.isArray(d.moves) ? d.moves : p.moves,
          hp: d.pokemon_current_hp ?? p.hpMax ?? p.hp,
        })))
        .catch(() => {})
    }
  }, [partyVersion, personajeId, setCharData, setPokeData])  // los set* son estables: no lo relanzan

  // Tras evolucionar un Pokémon: se anuncia a la mesa (queda en el registro),
  // se avisa a la party y, si es el que está en el campo, se cambia su imagen
  // y se recarga su panel abierto.
  const alEvolucionar = (r, p) => {
    const dm = r.confirmadas_dm?.length ? ` (confirmado por el DM: ${r.confirmadas_dm.join(', ')})` : ''
    partidaApiRef.current?.anunciar?.(
      `¡${p.pokemon_apodo} de ${nombrePj || 'el entrenador'} evolucionó a ${r.a}!${dm}`,
      nombrePj || i18next.t('comun:nombres.entrenador'), r.a, 'evolucion')
    partidaApiRef.current?.sendPartyUpdate?.()
    trasEventoPokemon()
    if (String(p.id_personaje_pokemon) === String(pokemonInvocado)) {
      setInvocadoSprite(r.sprite)
      // La evolución puede cambiar la talla (Pichu → Raichu): se relee
      apiFetch(`/personaje/${personajeId}/pokemon/${p.id_personaje_pokemon}`)
        .then(res => res.json())
        .then(d => setInvocadoTalla(d?.pokemon_size ?? null))
        .catch(() => {})
      if (openControl === 'pokemon') openPokemonControl()
    }
  }

  // Tras confirmar una mejora de nivel. El DM pidió que primero se apliquen
  // las mejoras y después la evolución: el servidor no deja evolucionar
  // mientras quede alguna pendiente, así que si ya la ofrece disponible es que
  // era la última, y se abre la ventana sola. Cerrarla o posponer no bloquea:
  // se puede evolucionar después desde el cinturón.
  const trasMejora = async (idpp) => {
    trasEventoPokemon()
    try {
      const d = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/evolucion`).then(r => (r.ok ? r.json() : null))
      if (d?.opciones?.some(o => o.disponible)) setEvoAuto({ id_personaje_pokemon: idpp, pokemon_apodo: d.apodo })
    } catch { /* sin ventana: queda el botón del cinturón */ }
  }

  // Abrir control del Pokémon invocado
  const openPokemonControl = async () => {
    if (!pokemonInvocado) return
    setCargandoPanel('pokemon')
    try {
      const d = await apiFetch(`/personaje/${personajeId}/pokemon/${pokemonInvocado}`).then(r => r.json())
      setPokeEstados(d.personaje_pokemon_estados ?? null)
      setPokeEstadosMeta(d.personaje_pokemon_estados_meta ?? null)
      const moves = Array.isArray(d.moves) ? d.moves : []

      // Habilidades con su modificador: misma fórmula que el detalle del Pokémon
      // (stat base + bonus + overlay de feats, tope por nivel, más proficiencia).
      const stats = d.stats || {}
      const lvl = Number(d.pokemon_level) || 1
      const capStat = x => Math.min(x, lvl >= 20 ? 22 : 20)
      const conFeats = (d.feats || []).length > 0
      const statAdd = {}, skProf = new Set(), skExpert = new Set()
      if (conFeats) for (const f of (d.feats || [])) for (const b of (f.bonos || [])) {
        const t = (b.type || '').toLowerCase(), llave = (b.llave || '').toLowerCase()
        if (t === 'stat') statAdd[llave] = (statAdd[llave] || 0) + (Number(b.value) || 0)
        else if (t === 'skill') {
          const val = (b.value || '').toLowerCase()
          if (val === 'expert') skExpert.add(llave); else if (val === 'prof') skProf.add(llave)
        }
      }
      const statVal = k => {
        const x = (Number(stats[`pokemon_${k}`]) || 0) + (Number(stats[`pokemon_${k}_bonus`]) || 0) + (statAdd[k] || 0)
        return conFeats ? capStat(x) : x
      }
      const modOf = k => Math.floor((statVal(k) - 10) / 2)
      const profBonus = Number(d.pokemon_proficient) || 2
      const skills = (Array.isArray(d.skills) ? d.skills : []).map(s => {
        const nombre = (s.skill_name || '').toLowerCase()
        let pref = !!s.pokemon_skill_pref, expert = !!s.pokemon_skill_expert
        if (conFeats) {
          if (skProf.has(nombre)) pref = true
          if (skExpert.has(nombre)) { if (pref) expert = true; else pref = true }
        }
        return {
          name: s.skill_name,
          ability: s.skill_related_ability,
          pref, expert,
          // especializacion_extra lo resuelve el backend: +1 por especialización
          // del entrenador que coincida con un tipo del Pokémon (0 si ninguna).
          mod: modOf((s.skill_related_ability || '').toLowerCase()) + bonoProfSkill({ pref, expert, prof: profBonus, mediaProf: !!d.media_proficiencia })
             + (Number(s.especializacion_extra) || 0)
             // Ranger nv 9: el compañero del día suma la WIS del entrenador
             + (Number(s.ruta_extra) || 0),
        }
      })
      // Proficiencia en la tirada de salvación, igual que en el entrenador: es
      // la que marca en verde el recuadro y la que decide el bono de
      // especialización sobre las habilidades.
      const statsLista = ['str','dex','con','int','wis','cha'].map(k => ({
        key: k.toUpperCase(), valor: statVal(k), mod: modOf(k),
        prof: !!stats[`pokemon_stats_${k}_prof`],
      }))
      // La ruta del entrenador viaja en el propio detalle, así que su pestaña se
      // ve igual aunque no se haya abierto antes el panel del jugador. Antes
      // dependía de eso y se quedaba vacía.
      const nivelT = Number(d.trainer_path_level) || 0
      const rasgosT = d.trainer_path
        ? [2, 5, 9, 15]
            .filter(n => nivelT >= n && (d.trainer_path[`path_level_${n}_feature_name`] || d.trainer_path[`path_level_${n}_description`]))
            .map(n => ({
              nivel: n,
              nombre: d.trainer_path[`path_level_${n}_feature_name`],
              descripcion: txt(d.trainer_path, `path_level_${n}_description`),
              bonos: (d.trainer_path.bonos_catalogo || []).filter(b => Number(b.level) === n),
            }))
        : []

      // Ya está todo calculado: recién aquí se hace el cambio, de una sola vez.
      setRecursos(Array.isArray(d.trainer_path_recursos) ? d.trainer_path_recursos : [])
      setRecursosFeat(Array.isArray(d.trainer_feat_recursos) ? d.trainer_feat_recursos : [])
      setRecursosRasgos(rasgosT)
      setRecursosTitulo(d.trainer_path?.path_name || 'Trainer')
      setHdPoke({ actual: d.pokemon_hit_dice_left ?? 0, maximo: d.hit_dice_pool ?? 0 })
      setPokeData({
        path_recursos: Array.isArray(d.path_recursos) ? d.path_recursos : [],
        stats: statsLista,
        hp: d.pokemon_current_hp ?? d.pokemon_hp ?? 0, hpMax: d.pokemon_hp ?? 0,
        exhaust: d.personaje_pokemon_exahust_lvl ?? 0, dsts: d.personaje_pokemon_dsts ?? 0, dstf: d.personaje_pokemon_dstf ?? 0,
        moves,
        pasivas: Array.isArray(d.pasivas) ? d.pasivas : [],
        skills,
        // El STAB parte de la proficiencia y suma el bono de ruta del entrenador
        stab: (Number(d.pokemon_proficient) || 0) + (Number(d.pokemon_stab_extra) || 0),
        prof: d.pokemon_proficient,
        ac: d.personaje_pokemon_ac,
        sr: d.pokemon_sr,   // de la especie: no cambia con el ejemplar
        // Regla 6: bonos de ataque condicionales que dan sus feats
        attack_bonos: d.feat_efectos?.attack_bonos || [],
        // Bonos de elemento: el tipo elegido, que se cambia desde la pestaña Bonus
        feat_elementos: Array.isArray(d.feat_elementos) ? d.feat_elementos : [],
        // Bono de ataque que le da la ruta de su entrenador
        attack_bonus_path: d.attack_bonus_path || { total: 0, detalle: [] },
        // Y el de daño (Ace Trainer)
        damage_bonus_path: d.damage_bonus_path || { total: 0, detalle: [] },
        // Ranger nv 9 (Partners): si es el compañero del día, +WIS contra salvajes
        companero_ruta: d.companero_ruta || null,
        // Iniciativa: el modificador de DEX, igual que el entrenador. Se
        // calcula al leer y no se guarda, así ya viene con la naturaleza, los
        // bonos de feats y el tope por nivel que aplica statVal. La columna
        // pokemon_initiative no se usa: guarda un 3 fijo desde la creación.
        init: modOf('dex'),
        // Las velocidades son del ejemplar, no de la especie: se editan por
        // Pokémon y pueden ser varias (andar, volar, nadar, trepar).
        speeds: [1, 2, 3, 4]
          .filter(i => d[`personaje_pokemon_speed${i}_name`])
          .map(i => [d[`personaje_pokemon_speed${i}_name`], d[`personaje_pokemon_speed${i}_value`]]),
        name: d.pokemon_apodo || 'Pokémon',
        level: d.pokemon_level,
        // Para la barra de experiencia (solo los Pokémon tienen EXP)
        experiencia: Number(d.pokemon_experiencia) || 0,
        typeId1: d.personaje_pokemon_type_1, typeId2: d.personaje_pokemon_type_2,
        // Type Master: resistencia elegida (Storing) y STAB en cualquier movimiento (Releasing)
        resistenciaRuta: d.resistencia_ruta || null,
        stabTodoMovimiento: !!d.stab_todo_movimiento,
        // Collector nv 9: puede dejar en 1 HP al que debilitaría
        noLetalRuta: !!d.no_letal_ruta,
        typeNames: [d.pokemon_type_1, d.pokemon_type_2],
      })
      setCharData(null)
      setOpenControl('pokemon')
    } catch { /* si falla, se queda donde estaba en vez de dejar el hueco */ }
    finally { setCargandoPanel(null) }
  }

  return {
    alAprenderTm, alCurar, alEvolucionar, openPokemonControl, openTrainerControl, trasMejora,
  }
}
