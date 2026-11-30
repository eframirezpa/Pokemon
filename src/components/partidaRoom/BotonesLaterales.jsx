// Lo de la mesa en la columna izquierda: el grupo "Mesa" del jugador y los iconos sueltos del máster.
// El grupo "Jugador", sus dados y el resto los pinta CampoPropio.
import { useSala } from './salaContext'
import { Users, Info, Globe, NotebookPen, Backpack, ListOrdered, Smartphone, Map } from 'lucide-react'
import BotonBandejaDados from '../dados/BotonBandejaDados'
import { apiFetch } from '../../api'
import BotonIcono from '../partida/BotonIcono'
import GrupoIconos from './GrupoIconos'

export default function BotonesLaterales({ onPokedexJugador, setNombresPersonaje, setPokedexInspectId, setPokedexInspectLevel, setPokedexInspectListo, setPokedexLibre, setShowInfo, setShowIniciativa, setShowItems, setShowMapa, setShowNotas, setShowParty }) {
  const { id, iniciativa, isMaster, personajeId } = useSala()

  const abrirIniciativa = () => {
    // Los nombres de personaje se piden aquí: la presencia solo trae
    // el del usuario, y en la ronda debe salir el del personaje.
    apiFetch(`/personaje/party?id_partida=${id}`).then(r => r.json())
      .then(d => {
        const m = {}
        for (const c of (Array.isArray(d) ? d : [])) m[String(c.id_personaje)] = c.nombre_personaje
        setNombresPersonaje(m)
      }).catch(() => {})
    setShowIniciativa(true)
  }
  const abrirPokedexDm = () => { setPokedexInspectListo(false); setPokedexInspectId(null); setPokedexInspectLevel(null); setPokedexLibre(true) }

  const party = { nombre: 'Party', Icono: Users, onClick: () => setShowParty(true) }
  // El mapa lo ven todos: los jugadores para mirar dónde está la party, el máster para moverla
  const mapa = { nombre: 'Mapa', Icono: Globe, onClick: () => setShowMapa(true) }
  const opciones = isMaster
    ? [
        party,
        { nombre: 'Personajes registrados', Icono: Info, onClick: () => setShowInfo(true) },
        { nombre: 'Items', Icono: Backpack, onClick: () => setShowItems(true) },
        { ...mapa, nombre: 'Mapa · fijar el pin de la party' },
        { nombre: iniciativa ? 'Iniciativa en curso' : 'Pedir iniciativa', Icono: ListOrdered, onClick: abrirIniciativa, activo: !!iniciativa },
        { nombre: 'Dados' },
        { nombre: 'Abrir Pokédex', Icono: Smartphone, onClick: abrirPokedexDm },
      ]
    : [
        party,
        mapa,
        ...(personajeId != null ? [{ nombre: 'Notas', Icono: NotebookPen, onClick: () => setShowNotas(true) }] : []),
        ...(onPokedexJugador ? [{ nombre: 'Pokédex', Icono: Smartphone, onClick: onPokedexJugador }] : []),
      ]

  // El DM juega en PC y tiene pocos iconos: van sueltos
  if (isMaster) {
    return (
      <div className="icono-izq fixed left-3 top-16 z-40 flex flex-col gap-2">
        {opciones.map(({ nombre, Icono, onClick, activo }) => nombre === 'Dados'
          ? <BotonBandejaDados key={nombre} />
          : <BotonIcono key={nombre} onClick={onClick} activo={activo} title={nombre}><Icono size={18} /></BotonIcono>)}
      </div>
    )
  }
  return <GrupoIconos titulo="Mesa" Icono={Map} opciones={opciones} className="icono-izq fixed left-3 top-16 z-[48]" />
}
