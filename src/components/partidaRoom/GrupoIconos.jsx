// Icono de la columna izquierda que agrupa otros (Mesa, Jugador) en una bandeja
// que sale a su lado, con dibujo y nombre. Se cierra al elegir, al tocar fuera o con Escape.
import { useEffect, useRef, useState } from 'react'
import BotonIcono from '../partida/BotonIcono'

// opciones — [{ nombre, Icono, onClick, activo, inactivo, ayuda }]; `inactivo` la
// muestra apagada y `ayuda` es su descripción completa
export default function GrupoIconos({ titulo, Icono: IconoGrupo, opciones, className = '' }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  const botonRef = useRef(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (!ref.current?.contains(e.target)) setAbierto(false) }
    const tecla = (e) => {
      if (e.key !== 'Escape') return
      setAbierto(false)
      botonRef.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  const avisa = opciones.some(o => o.activo)
  return (
    <div ref={ref} className={`${className} flex items-start`}>
      <span ref={botonRef} className="relative">
        <BotonIcono onClick={() => setAbierto(a => !a)} activo={abierto} title={titulo} aria-expanded={abierto}
          data-solo-al-pasar={abierto ? '' : undefined}>
          <IconoGrupo size={18} />
        </BotonIcono>
        {/* Algo en curso dentro */}
        {avisa && !abierto && <span aria-hidden className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-tinte" />}
      </span>
      {abierto && (
        <div role="group" aria-label={titulo}
          className="absolute left-full top-0 ml-2 z-10 modo-oscuro cristal animate-bandeja-mesa rounded-[20px] p-2 grid grid-cols-[repeat(4,4rem)] gap-1 text-texto">
          {opciones.map(({ nombre, Icono, onClick, activo, inactivo, ayuda }) => (
            <button key={nombre} type="button" disabled={inactivo} title={ayuda} onClick={() => { setAbierto(false); onClick() }}
              className={`flex flex-col items-center gap-1 rounded-xl py-2 transition-colors ${
                inactivo ? 'text-[#E2D8E4] opacity-40 cursor-not-allowed'
                  : activo ? 'bg-acento hover:bg-acento-hover text-white' : 'text-[#E2D8E4] hover:bg-relleno-2'}`}>
              <Icono size={20} aria-hidden />
              <span className="text-[12px] font-medium leading-tight">{nombre}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
