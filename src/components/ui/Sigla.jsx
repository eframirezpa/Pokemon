import { useEffect, useRef, useState } from 'react'
import { terminoDe } from '../../lib/glosario'

/**
 * Una sigla que se explica sola: <Sigla>EXH</Sigla>.
 *
 * Subrayado punteado; al tocarla (o al pasar el ratón) sale su nombre completo
 * y qué significa, tomado de lib/glosario.js. Si la sigla no está en el
 * glosario se pinta tal cual, sin nada.
 *
 *   de — la clave del glosario cuando el texto visible no es la sigla
 */
export default function Sigla({ children, de = null, className = '' }) {
  const t = terminoDe(de ?? children)
  const [abierta, setAbierta] = useState(false)
  const [pos, setPos] = useState(null)
  const ref = useRef(null)

  useEffect(() => {
    if (!abierta) return
    const cerrar = (e) => { if (!ref.current?.contains(e.target)) setAbierta(false) }
    const alTeclado = (e) => { if (e.key === 'Escape') setAbierta(false) }
    document.addEventListener('pointerdown', cerrar)
    document.addEventListener('keydown', alTeclado)
    return () => { document.removeEventListener('pointerdown', cerrar); document.removeEventListener('keydown', alTeclado) }
  }, [abierta])

  if (!t) return <span className={className}>{children}</span>

  const abrir = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) {
      const ancho = Math.min(260, window.innerWidth - 16)
      setPos({
        left: Math.max(8, Math.min(window.innerWidth - ancho - 8, r.left + r.width / 2 - ancho / 2)),
        top: r.bottom + 6 + 110 > window.innerHeight ? null : r.bottom + 6,
        bottom: r.bottom + 6 + 110 > window.innerHeight ? window.innerHeight - r.top + 6 : null,
        width: ancho,
      })
    }
    setAbierta(true)
  }

  return (
    <span ref={ref} className={`relative inline-block ${className}`}>
      <button type="button" onClick={e => { e.stopPropagation(); abierta ? setAbierta(false) : abrir() }}
        onPointerEnter={e => { if (e.pointerType === 'mouse') abrir() }}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setAbierta(false) }}
        aria-label={`${t.nombre}: ${t.texto}`} aria-expanded={abierta}
        style={{ font: 'inherit', color: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit' }}
        className="cursor-help underline decoration-dotted decoration-1 underline-offset-[3px]
                   focus-visible:outline-2 focus-visible:outline-tinte rounded-sm">
        {children}
      </button>
      {abierta && pos && (
        <span role="tooltip"
          style={{ position: 'fixed', left: pos.left, top: pos.top ?? undefined, bottom: pos.bottom ?? undefined, width: pos.width, zIndex: 210 }}
          className="modo-oscuro block rounded-xl bg-[rgba(20,20,24,.97)] border border-white/15 shadow-[0_10px_30px_rgba(0,0,0,.5)]
                     px-3 py-2 text-left normal-case tracking-normal pointer-events-none">
          <span className="block text-[13px] font-bold text-white">{t.nombre}</span>
          <span className="block text-[12.5px] font-normal leading-snug text-[#D1D5DB] mt-0.5">{t.texto}</span>
        </span>
      )}
    </span>
  )
}
