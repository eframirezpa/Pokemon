import { useState } from 'react'
import i18next from 'i18next'
import { SkipForward, ChevronRight } from 'lucide-react'
import { API_BASE_URL } from '../api'

function spriteUrl(src) {
  if (!src) return null
  return src.startsWith('http') ? src : `${API_BASE_URL}${src}`
}

export default function PartidaPresentacion({ partida, onFinish }) {
  const slides = [
    { titulo: partida.titulo1_partida, leyenda: partida.leyenda1_partida, sprite: partida.sprite1_partida },
    { titulo: partida.titulo2_partida, leyenda: partida.leyenda2_partida, sprite: partida.sprite2_partida },
    { titulo: partida.titulo3_partida, leyenda: partida.leyenda3_partida, sprite: partida.sprite3_partida },
  ]

  const [current, setCurrent] = useState(0)
  const [visible, setVisible] = useState(true)
  // Los videos del intro son un prototipo LOCAL. Se cargan con import()
  // DENTRO de la rama de desarrollo, no con un import estatico arriba: asi
  // import.meta.env.DEV (que en `vite build` es false) deja la rama muerta y
  // el empaquetador se lleva por delante el modulo entero. Con el import
  // estatico el componente no se renderizaba, pero sus textos y las rutas de
  // los .mp4 seguian viajando en el bundle de produccion.
  const [Intro, setIntro] = useState(null)

  const goTo = (next) => {
    setVisible(false)
    setTimeout(() => {
      if (next >= slides.length) {
        if (import.meta.env.DEV) {
          import('./IntroVideos')
            .then(m => setIntro(() => m.default))
            .catch(() => onFinish())   // sin videos, se entra igual
          return
        }
        onFinish(); return
      }
      setCurrent(next)
      setVisible(true)
    }, 400)
  }

  if (Intro) return <Intro onFinish={onFinish} />

  const slide = slides[current]
  const url   = spriteUrl(slide.sprite)

  return (
    <div className="fixed inset-0 z-50 bg-black overflow-hidden">

      {/* Imagen de fondo a 100% */}
      <div className={`absolute inset-0 transition-opacity duration-400 ${visible ? 'opacity-100' : 'opacity-0'}`}>
        {url && (
          <img
            src={url}
            alt=""
            className="w-full h-full object-cover"
          />
        )}
        {/* Gradiente para legibilidad del texto */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
      </div>

      {/* Skip — arriba derecha.
          Va por goTo y no a onFinish: saltar las diapositivas no debe saltar
          tambien el intro, que tiene su propio Skip. En produccion goTo llama
          a onFinish igual, asi que el comportamiento no cambia. */}
      <button
        onClick={() => goTo(slides.length)}
        className="absolute top-5 right-5 z-10 h-9 px-4 rounded-full flex items-center gap-1.5 text-white text-sm font-semibold
                   bg-[rgba(44,44,46,.6)] backdrop-blur-xl border border-white/15 hover:bg-[rgba(44,44,46,.8)] transition-colors"
      >
        <SkipForward size={15} /> {' '}{i18next.t('sala:PartidaPresentacion.saltar')}
      </button>

      {/* Texto + controles — sobre la imagen, parte inferior */}
      <div className={`absolute inset-x-0 bottom-0 z-10 px-8 pb-10 flex flex-col items-center gap-4
        text-center transition-all duration-400 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>

        <div className="space-y-2 max-w-lg">
          <h2 className="text-[34px] leading-tight font-bold tracking-[-.022em] text-white drop-shadow-lg">{slide.titulo}</h2>
          <p className="text-white/85 text-[17px] leading-relaxed drop-shadow">{slide.leyenda}</p>
        </div>

        {/* Dots */}
        <div className="flex gap-2">
          {slides.map((_, i) => (
            <div key={i} className={`h-1.5 rounded-full transition-all duration-300
              ${i === current ? 'w-6 bg-[#D9A1FF]' : 'w-1.5 bg-white/40'}`} />
          ))}
        </div>

        {/* Botón */}
        <button
          onClick={() => goTo(current + 1)}
          className="flex items-center gap-2 bg-acento hover:bg-acento-hover text-white h-12
                     px-8 rounded-full text-base font-semibold transition-colors shadow-[0_8px_24px_rgba(127,0,178,.5)]"
        >
          {current < slides.length - 1
            ? <><ChevronRight size={18} /> {' '}{i18next.t('sala:PartidaPresentacion.siguiente')}</>
            : <>{i18next.t('sala:PartidaPresentacion.entrarALaPartida')}</>
          }
        </button>
      </div>
    </div>
  )
}
