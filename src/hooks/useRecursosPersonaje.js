// Recursos del personaje en la mesa: Pokémon en juego, puntos de ruta y de feats, dados de batalla, dados de golpe, vínculo y estados.
// Salió de TrainerPartida.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { apiFetch } from '../api'
import { cambiarEstados, clavesEstados, sinGracia } from '../lib/estados'

export function useRecursosPersonaje({
  charEstados, charEstadosMeta, combate, dadoBatalla, hdPoke, hdTrainer, partidaApiRef, personajeId,
  pokeData, pokeEstados, pokeEstadosMeta, pokemonInvocado, recursoEdit, recursoVal,
  setCharEstados, setCharEstadosMeta, setDadoBatalla, setHdPoke, setHdTrainer, setPokeData,
  setPokeEstados, setPokeEstadosMeta, setRecursoEdit, setRecursoVal, setRecursos,
  setRecursosFeat,
}) {
  // Devuelve { error } si el servidor no deja (con mapa: el Pokémon está lejos de su entrenador), o null
  const persistEnJuego = async (idpp, enJuego) => {
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokemon/${idpp}/en-juego`, {
        method: 'PATCH', body: JSON.stringify({ en_juego: enJuego }),
      })
      if (res.status === 409) return { error: (await res.json().catch(() => ({}))).error || 'No se pudo' }
    } catch { /* sin red: sigue como siempre */ }
    return null
  }

  // Abrir control del jugador (personaje) — carga HP/exhaust/dsts/dstf
  // Gastar un punto: optimista y con reconciliación, como los PP
  const gastarRecurso = async (r) => {
    if (r.actual <= 0) return
    // Los recursos de dados avisan primero qué dado toca tirar: el punto se gasta al
    // confirmar, no al pulsar, para que cerrar el aviso no cueste un uso.
    if (r.tipo === 'dice_resource') { setDadoBatalla(r); return }
    // Los puntos de feat viven en otra tabla y tienen su propia ruta, pero el
    // control es el mismo: se distingue por el `tipo` que trae el recurso.
    // Cada bono dice por su `tipo` a qué ruta escribir: los de feat viven en
    // personaje_feat_bonus, el Tracker en una columna del personaje, y el resto
    // son los Extra Points de la ruta.
    const propio = r.tipo === 'feat' || r.tipo === 'feature'
    const setLista = propio ? setRecursosFeat : setRecursos
    const ruta = r.tipo === 'feature' ? `feature/${r.clave}`
      : r.tipo === 'feat' ? `feat-resource/${r.id}` : `path-resource/${r.id}`
    setLista(prev => prev.map(x => x.id === r.id ? { ...x, actual: x.actual - 1 } : x))
    try {
      const res = await apiFetch(`/personaje/${personajeId}/${ruta}`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: 1 }) })
      const j = await res.json()
      if (res.ok) setLista(prev => prev.map(x => x.id === r.id ? { ...x, actual: j.actual } : x))
      else setLista(prev => prev.map(x => x.id === r.id ? { ...x, actual: j.actual ?? r.actual } : x))
    } catch { setLista(prev => prev.map(x => x.id === r.id ? { ...x, actual: r.actual } : x)) }
  }

  // Confirmado el aviso: se gasta como cualquier otro recurso de ruta
  const usarDadoBatalla = async () => {
    const r = dadoBatalla
    setDadoBatalla(null)
    if (!r || r.actual <= 0) return
    setRecursos(prev => prev.map(x => x.id === r.id ? { ...x, actual: x.actual - 1 } : x))
    try {
      const res = await apiFetch(`/personaje/${personajeId}/path-resource/${r.id}`,
        { method: 'PATCH', body: JSON.stringify({ cantidad: 1 }) })
      const j = await res.json()
      setRecursos(prev => prev.map(x => x.id === r.id
        ? { ...x, actual: res.ok ? j.actual : (j.actual ?? r.actual) } : x))
    } catch { setRecursos(prev => prev.map(x => x.id === r.id ? { ...x, actual: r.actual } : x)) }
  }

  const guardarRecurso = async () => {
    if (!recursoEdit) return
    const tipo = recursoEdit.tipo || 'path'
    try {
      if (tipo === 'feature') {
        const res = await apiFetch(`/personaje/${personajeId}/feature/${recursoEdit.clave}`,
          { method: 'PUT', body: JSON.stringify({ actual: recursoVal }) })
        const j = await res.json()
        if (res.ok) setRecursosFeat(prev => prev.map(x => x.id === recursoEdit.id ? { ...x, actual: j.actual, maximo: j.maximo } : x))
      } else if (tipo === 'feat') {
        const res = await apiFetch(`/personaje/${personajeId}/feat-resource/${recursoEdit.id}`,
          { method: 'PUT', body: JSON.stringify({ actual: recursoVal }) })
        const j = await res.json()
        if (res.ok) setRecursosFeat(prev => prev.map(x => x.id === recursoEdit.id ? { ...x, actual: j.actual, maximo: j.maximo } : x))
      } else if (tipo === 'path') {
        const res = await apiFetch(`/personaje/${personajeId}/path-resource/${recursoEdit.id}`,
          { method: 'PUT', body: JSON.stringify({ actual: recursoVal }) })
        const j = await res.json()
        if (res.ok) setRecursos(prev => prev.map(x => x.id === recursoEdit.id ? { ...x, actual: j.actual, maximo: j.maximo } : x))
      } else if (tipo === 'bond') {
        const res = await apiFetch(urlBond(recursoEdit.clave), { method: 'PUT', body: JSON.stringify({ actual: recursoVal }) })
        const j = await res.json()
        if (res.ok) setPokeData(p => p && ({ ...p, path_recursos: (p.path_recursos || []).map(x => x.id === recursoEdit.id ? { ...x, actual: j.actual, maximo: j.maximo } : x) }))
      } else {
        const res = await apiFetch(urlDados(tipo), { method: 'PUT', body: JSON.stringify({ actual: recursoVal }) })
        const j = await res.json()
        if (res.ok) (tipo === 'hd-trainer' ? setHdTrainer : setHdPoke)({ actual: j.actual, maximo: j.maximo })
      }
    } catch { /* noop */ }
    setRecursoEdit(null)
  }

  // ── Dados de golpe ────────────────────────────────────────────────────────
  const urlDados = tipo => tipo === 'hd-trainer'
    ? `/personaje/${personajeId}/hit-dice`
    : `/personaje/${personajeId}/pokemon/${pokemonInvocado}/hit-dice`

  // Puntos de vínculo del Pokémon invocado: mismo patrón que los Extra Points.
  // Los usos de ruta de cada Pokémon (tipo 'feature', con clave) van por su ruta.
  const urlBond = (clave = null) => clave
    ? `/personaje/${personajeId}/pokemon/${pokemonInvocado}/feature/${clave}`
    : `/personaje/${personajeId}/pokemon/${pokemonInvocado}/bond-points`

  const gastarBond = async (r) => {
    if (!r || r.actual <= 0) return
    const previo = pokeData?.path_recursos
    setPokeData(p => p && ({ ...p, path_recursos: (p.path_recursos || []).map(x => x.id === r.id ? { ...x, actual: x.actual - 1 } : x) }))
    try {
      const res = await apiFetch(urlBond(r.tipo === 'feature' ? r.clave : null), { method: 'PATCH', body: JSON.stringify({ cantidad: 1 }) })
      const j = await res.json()
      setPokeData(p => p && ({ ...p, path_recursos: (p.path_recursos || []).map(x => x.id === r.id ? { ...x, actual: j.actual ?? x.actual, maximo: j.maximo ?? x.maximo } : x) }))
    } catch { setPokeData(p => p && ({ ...p, path_recursos: previo })) }
  }

  const abrirLapizBond = (r) => {
    setRecursoEdit({ tipo: 'bond', nombre: r.nombre, maximo: r.maximo, id: r.id, clave: r.tipo === 'feature' ? r.clave : null })
    setRecursoVal(r.actual)
  }

  const abrirLapizDados = (tipo) => {
    const d = tipo === 'hd-trainer' ? hdTrainer : hdPoke
    if (!d) return
    setRecursoEdit({ tipo, nombre: 'Dados de golpe', maximo: d.maximo })
    setRecursoVal(d.actual)
  }

  // Los dos abrir* piden primero y pintan después: mientras llega la respuesta
  // el panel que estuviera abierto sigue en pantalla, con la pokébola girando
  // encima. Antes se cambiaba de panel al empezar y la ventana se quedaba en
  // blanco todo lo que tardara el servidor.
  // Los estados se guardan al vuelo y se avisa a la party: el resto de la mesa
  // los ve sin recargar nada.
  // Lo que se quita entra en periodo de gracia; lo que se pone, con sus datos
  // (rondas de Dormido/Confuso, DC de Congelado).
  const guardarEstados = async (destino, lista, { dc = null } = {}) => {
    const esTrainer = destino === 'trainer'
    const r = cambiarEstados({ claves: esTrainer ? charEstados : pokeEstados, meta: esTrainer ? charEstadosMeta : pokeEstadosMeta }, lista, { dc, combate })
    await persistEstados(esTrainer, r)
  }
  // El jugador da por terminado el periodo de gracia de un estado
  const quitarGracia = (destino, clave) => {
    const esTrainer = destino === 'trainer'
    const claves = clavesEstados(esTrainer ? charEstados : pokeEstados)
    return persistEstados(esTrainer, {
      claves, texto: claves.join(',') || null, meta: sinGracia(esTrainer ? charEstadosMeta : pokeEstadosMeta, clave),
    })
  }
  const persistEstados = async (esTrainer, r) => {
    if (esTrainer) { setCharEstados(r.texto); setCharEstadosMeta(r.meta) } else { setPokeEstados(r.texto); setPokeEstadosMeta(r.meta) }
    const url = esTrainer
      ? `/personaje/${personajeId}/estados`
      : `/personaje/${personajeId}/pokemon/${pokemonInvocado}/estados`
    try {
      await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ estados: r.claves, meta: r.meta }) })
      partidaApiRef.current?.sendPartyUpdate?.()
    } catch { /* si falla, se corrige al volver a abrir el panel */ }
  }

  return {
    abrirLapizBond, abrirLapizDados, gastarBond, gastarRecurso, guardarEstados, guardarRecurso,
    persistEnJuego, quitarGracia, usarDadoBatalla,
  }
}
