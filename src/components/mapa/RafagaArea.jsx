// Remate de un ataque de área: varias animaciones del tipo del movimiento, escalonadas, de quien lanza a puntos
// repartidos por el área. Cuanta más área, más tiros. Van sobre toda la pantalla (no capturan clics).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import FuegoFx from '../partida/FuegoFx'
import TipoFx from '../partida/TipoFx'
import { TYPE_COLORS } from '../../lib/partidaShared'

const CON_LIENZO = ['Water', 'Ice', 'Electric', 'Grass', 'Poison', 'Ground', 'Rock']

/** Un tiro, que arranca tras su `retraso` y avisa al acabar */
function Tiro({ tiro, onFin }) {
  const [va, setVa] = useState(tiro.retraso <= 0)
  const propio = tiro.tipo === 'Fire' || CON_LIENZO.includes(tiro.tipo)
  useEffect(() => {
    const ts = []
    if (tiro.retraso > 0) ts.push(setTimeout(() => setVa(true), tiro.retraso))
    // Los tipos sin animación propia: la bola de color y su estallido, que duran lo suyo
    if (!propio) ts.push(setTimeout(onFin, tiro.retraso + 1000))
    return () => ts.forEach(clearTimeout)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- un tiro no cambia una vez lanzado
  }, [])
  if (!va) return null
  if (tiro.tipo === 'Fire') return <FuegoFx fuego={tiro} onFin={onFin} />
  if (propio) return <TipoFx fx={tiro} onFin={onFin} />
  const color = TYPE_COLORS[tiro.tipo]?.bg || '#E2D8E4'
  const fondo = { background: `radial-gradient(circle, #fff 0, ${color} 45%, transparent 72%)`, boxShadow: `0 0 18px 6px ${color}` }
  return (
    <>
      <span aria-hidden className="pointer-events-none fixed z-[58] rounded-full animate-proyectil w-5 h-5"
        style={{ left: tiro.x, top: tiro.y, '--dx': `${tiro.dx}px`, '--dy': `${tiro.dy}px`, ...fondo }} />
      <span aria-hidden className="pointer-events-none fixed z-[58] rounded-full animate-proyectil-impacto w-20 h-20"
        style={{ left: tiro.x + tiro.dx, top: tiro.y + tiro.dy, animationDelay: '.46s', animationFillMode: 'both', ...fondo }} />
    </>
  )
}

/** `tiros`: [{ id, tipo, x, y, dx, dy, retraso }] en píxeles de pantalla. `onFin(id)` al terminar cada uno. */
export default function RafagaArea({ tiros, onFin }) {
  if (!tiros?.length) return null
  return createPortal(tiros.map(t => <Tiro key={t.id} tiro={t} onFin={() => onFin(t.id)} />), document.body)
}
