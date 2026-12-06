// Tarjetas de vida del campo del DM (Pokémon y NPC), a la derecha. Si no caben
// en una columna se abre otra, y solo con las dos llenas aparece el scroll, que
// es de esta lista y no de la pantalla.
import { useEffect, useState } from 'react'
import i18next from 'i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PokemonHpCard, NpcHpCard } from '../partida/PokemonHpCard'
import EfectosChips from '../partida/EfectosChips'
import { claveCampo } from '../../lib/efectos'
import { useColumnasDm } from '../../hooks/useColumnasDm'

// La lista llega hasta abajo en las pantallas grandes. En tablet las tarjetas
// van un 20 % más cortas y algo más pequeñas, para que las dos columnas no pisen las
// figuras propias; en la estrecha (vertical) sí las
// pisarían: ahí empiezan bajo las casillas de acción y paran antes de las figuras.
const medidas = (isPhone) => {
  const w = window.innerWidth
  if (isPhone) return { zoom: 0.65, reserva: 200, arriba: 16 }
  const tactil = window.matchMedia?.('(pointer: coarse)').matches
  if (w < 1360 || (tactil && w < 1400)) return { zoom: w < 1100 ? 0.7 : 0.88, ancho: '12.8rem', reserva: w < 1000 ? 170 : 12, arriba: w < 1000 ? 48 : 16 }
  return { zoom: 1, reserva: 16, arriba: 16 }
}

export default function TarjetasDm({ pokemons, npcs, isPhone, plegadas, guardarPlegadas, efectosPorClave, ronda, ballSprite, onPokeball, capturaUid, onPokedex }) {
  const [{ zoom, ancho, reserva, arriba }, setMedidas] = useState(() => medidas(isPhone))
  useEffect(() => {
    const f = () => setMedidas(medidas(isPhone))
    f()
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [isPhone])

  // Celular: cada tarjeta se pliega deslizándola y el botón de arriba pliega o
  // abre todas. Las de la pokébola no se pliegan.
  const plegables = [...pokemons.filter(p => !p.inBall).map(p => `p:${p.uid}`), ...npcs.map(n => `n:${n.uid}`)]
  const abiertas = plegables.filter(k => !plegadas.has(k)).length
  const todasPlegadas = plegables.length > 0 && abiertas === 0
  // Solo se guardan las de lo que hay en el campo (incluida la pokébola)
  const enCampo = new Set([...pokemons.map(p => `p:${p.uid}`), ...npcs.map(n => `n:${n.uid}`)])
  const podar = (s) => new Set([...s].filter(k => enCampo.has(k)))
  const plegar = (k) => (v) => {
    const s = podar(plegadas)
    if (v) s.add(k); else s.delete(k)
    guardarPlegadas(s)
  }
  const alternarTodas = () => {
    const s = podar(plegadas)
    plegables.forEach(k => { if (todasPlegadas) s.delete(k); else s.add(k) })
    guardarPlegadas(s)
  }

  const items = [
    ...pokemons.map(p => ({ clave: p.uid, card: (
      <PokemonHpCard p={p} ballSprite={ballSprite}
        onPokeball={onPokeball && !p.inBall && capturaUid !== p.uid ? onPokeball : null}
        onPokedex={!p.hidden && !p.inBall ? () => onPokedex(p) : null}
        plegada={plegadas.has(`p:${p.uid}`)} onPlegar={isPhone && !p.inBall ? plegar(`p:${p.uid}`) : null} />
    ) })),
    ...npcs.map(n => ({ clave: n.uid, card: (
      <NpcHpCard n={n} plegada={plegadas.has(`n:${n.uid}`)} onPlegar={isPhone ? plegar(`n:${n.uid}`) : null} />
    ) })),
  ]
  // En el celular las dos columnas son solo para la vista reducida (se admite
  // una abierta: si no, al tocar un icono se recolocaría todo)
  const { zonaRef, listaRef, corte, scroll, alto } = useColumnasDm({
    total: items.length, permiteDos: !isPhone || abiertas <= 1, hueco: 8 * zoom, reservaAbajo: reserva,
  })
  const columnas = corte < items.length ? [items.slice(0, corte), items.slice(corte)] : [items]
  const Flecha = todasPlegadas ? ChevronLeft : ChevronRight
  let i = 0

  return (
    <div ref={zonaRef} style={{ top: arriba }} className="absolute bottom-0 right-0 z-10 flex flex-col items-end gap-1.5 pointer-events-none">
      {isPhone && plegables.length > 0 && (
        <button type="button" onClick={alternarTodas}
          aria-label={todasPlegadas ? i18next.t('sala:TarjetasDm.mostrarTodasLasTarjetas') : i18next.t('sala:TarjetasDm.ocultarTodasLasTarjetas')}
          title={todasPlegadas ? i18next.t('sala:TarjetasDm.mostrarTodas') : i18next.t('sala:TarjetasDm.ocultarTodas')}
          className="pointer-events-auto mr-4 cristal shadow-md rounded-full h-6 w-20 shrink-0 flex items-center justify-center text-texto-2 active:scale-95 transition-transform">
          {[0, 1, 2].map(k => (
            <Flecha key={k} size={14} strokeWidth={2.5} aria-hidden
              className={`-mx-0.5 ${todasPlegadas ? 'animate-flecha-izq' : 'animate-flecha-der'}`}
              style={{ animationDelay: `${(todasPlegadas ? 2 - k : k) * 0.15}s` }} />
          ))}
        </button>
      )}
      {/* Con scroll, el margen interior deja sitio a lo que sobresale de la
          tarjeta (aro, pokébola) y -my lo compensa */}
      <div ref={listaRef} data-tarjetas-dm data-columnas={columnas.length} style={scroll ? { maxHeight: alto } : undefined}
        className={`pr-4 ${scroll ? 'pointer-events-auto overflow-y-auto overflow-x-hidden overscroll-contain pl-3 -mt-2 py-2' : ''}`}>
        <div className="flex items-start justify-end gap-2" style={{ zoom, ...(ancho ? { '--ancho-tarjeta': ancho } : null) }}>
          {columnas.map((col, c) => (
            <div key={c} className="flex flex-col items-end gap-2">
              {col.map(it => (
                <div key={it.clave} data-item={i++} data-fig={claveCampo(it.clave)} className="pointer-events-auto flex flex-col items-end">
                  {it.card}
                  <EfectosChips efectos={efectosPorClave[claveCampo(it.clave)] || []} ronda={ronda} compacto className="mt-1" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
