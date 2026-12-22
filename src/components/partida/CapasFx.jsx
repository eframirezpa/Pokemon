import FuegoFx from './FuegoFx'
import TipoFx from './TipoFx'

/**
 * Las capas flotantes de las animaciones de la mesa (hooks/useFxSala.js): la
 * bola del ataque con dirección, el letrero junto al objetivo y el rótulo que
 * cruza la pantalla. No capturan clics.
 */
export default function CapasFx({ proyectil, rotuloGolpe, rotulo, fuego = null, apagarFuego = null }) {
  return (
    <>
      {/* Ataque de tipo Fuego: llamas en vez de la bola */}
      {fuego && (fuego.tipo && fuego.tipo !== 'Fire'
        // Agua, hielo, rayo, hojas, veneno, tierra y roca: cada uno con lo suyo
        ? <TipoFx key={fuego.id} fx={fuego} onFin={apagarFuego} />
        : <FuegoFx key={fuego.id} fuego={fuego} onFin={apagarFuego} />)}
      {/* Ataque con dirección: la bola del color del tipo y su estallido */}
      {proyectil && (
        <span key={`${proyectil.id}-${proyectil.fase}`} aria-hidden
          className={`pointer-events-none fixed z-[58] rounded-full ${proyectil.fase === 'vuelo' ? 'animate-proyectil w-5 h-5' : 'animate-proyectil-impacto w-14 h-14'}`}
          style={{
            left: proyectil.x, top: proyectil.y, '--dx': `${proyectil.dx}px`, '--dy': `${proyectil.dy}px`,
            background: `radial-gradient(circle, #fff 0, ${proyectil.color} 45%, transparent 72%)`,
            boxShadow: `0 0 18px 6px ${proyectil.color}`,
          }} />
      )}
      {rotuloGolpe && (
        <span key={rotuloGolpe.id} aria-hidden
          className={`anim-conservar animate-eficaz pointer-events-none fixed z-[59] whitespace-nowrap font-black italic drop-shadow-[0_2px_6px_rgba(0,0,0,.9)] ${
            rotuloGolpe.tono === 'fuerte' ? 'text-[22px] text-[#FFD60A]' : 'text-[16px] text-[#C7C7CC]'}`}
          style={{ left: rotuloGolpe.x, top: rotuloGolpe.y }}>
          {rotuloGolpe.texto}
        </span>
      )}

      {/* Rótulo que cruza la pantalla: ronda nueva, turno de otro, subida de nivel */}
      {rotulo && (
        <div key={rotulo.id} aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[22%] z-[57] flex justify-center overflow-hidden">
          <div className={`anim-conservar ${rotulo.largo ? 'animate-rotulo-largo' : 'animate-rotulo'} px-10 py-2.5 bg-black/70 border-y-2 border-acento text-center`}>
            <p className={`font-black italic tracking-tight ${rotulo.tono === 'nivel' ? 'rotulo-nivel text-[30px]' : rotulo.tono === 'ronda' ? 'text-[34px] text-white' : 'text-[24px] text-white'}`}>
              {rotulo.texto}
            </p>
            {rotulo.sub && <p className="text-[13px] font-semibold text-[#D9A1FF] max-w-[80vw] truncate">{rotulo.sub}</p>}
          </div>
        </div>
      )}
    </>
  )
}
