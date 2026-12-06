// Ventanas de detalle de la ficha: rasgo y especialidad.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import FeatInfoModal from '../FeatInfoModal'
import SpecializationInfoModal from '../SpecializationInfoModal'
import PathInfoModal from '../PathInfoModal'

export default function DetallesFicha({ data, featInfo, pathInfo, setFeatInfo, setPathInfo, setSpecInfo, specInfo, onRecargar }) {
  return (
    <>
      {/* Detalle del rasgo (feat) */}
      {featInfo && <FeatInfoModal feat={featInfo} theme="light" onClose={() => setFeatInfo(null)} />}
      {pathInfo && (
        <PathInfoModal path={pathInfo} nivel={data?.personaje_level ?? 1}
          otorgados={data?.path_bonos || []} elecciones={data?.path_elecciones || []}
          personajeId={data?.id_personaje ?? null} onElegido={onRecargar} onClose={() => setPathInfo(null)} />
      )}

      {/* Detalle de la especialidad */}
      {specInfo && (
        <SpecializationInfoModal spec={specInfo} bonos={specInfo.bonos} theme="light" onClose={() => setSpecInfo(null)} />
      )}
    </>
  )
}
