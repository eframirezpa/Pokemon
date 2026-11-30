import { Info, Lightbulb } from 'lucide-react'

/* Texto con **negrita** y [enlaces](tema). onIr(id) navega a otro tema. */
export function Texto({ children, onIr }) {
  const s = String(children || '')
  const partes = []
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g
  let ultimo = 0, m, k = 0
  while ((m = re.exec(s))) {
    if (m.index > ultimo) partes.push(s.slice(ultimo, m.index))
    if (m[1]) partes.push(<strong key={k++} className="font-semibold text-texto">{m[1]}</strong>)
    else {
      const id = m[3]
      partes.push(
        <button key={k++} type="button" onClick={() => onIr?.(id)}
          className="text-tinte font-semibold underline decoration-tinte/40 underline-offset-2 hover:decoration-tinte">
          {m[2]}
        </button>,
      )
    }
    ultimo = re.lastIndex
  }
  if (ultimo < s.length) partes.push(s.slice(ultimo))
  return <>{partes}</>
}

/* Los bloques de un tema, en orden (formato en src/manual/index.js) */
export default function Bloques({ bloques, onIr }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-texto">
      {bloques.map((b, i) => {
        if (b.h) return <h3 key={i} className="text-[17px] font-bold pt-2">{b.h}</h3>
        if (b.p) return <p key={i}><Texto onIr={onIr}>{b.p}</Texto></p>
        if (b.pasos) return (
          <ol key={i} className="space-y-2.5">
            {b.pasos.map((x, j) => (
              <li key={j} className="flex gap-3">
                <span aria-hidden className="shrink-0 w-6 h-6 mt-0.5 rounded-full bg-acento text-white text-[13px] font-bold grid place-items-center">{j + 1}</span>
                <span className="min-w-0"><Texto onIr={onIr}>{x}</Texto></span>
              </li>
            ))}
          </ol>
        )
        if (b.lista) return (
          <ul key={i} className="space-y-2">
            {b.lista.map((x, j) => (
              <li key={j} className="pl-4 relative before:content-[''] before:absolute before:left-0 before:top-[.65em] before:w-1.5 before:h-1.5 before:rounded-full before:bg-tinte">
                <Texto onIr={onIr}>{x}</Texto>
              </li>
            ))}
          </ul>
        )
        if (b.tabla) return (
          <div key={i} className="rounded-grupo bg-superficie overflow-hidden divide-y divide-separador">
            {b.tabla.filas.map((f, j) => (
              <div key={j} className="grid grid-cols-[minmax(6.5rem,32%)_1fr] gap-3 px-3.5 py-2.5">
                <span className="font-semibold text-[14px]">{f[0]}</span>
                <span className="text-[14px] text-texto-2"><Texto onIr={onIr}>{f[1]}</Texto></span>
              </div>
            ))}
          </div>
        )
        if (b.img) return (
          <figure key={i} className="space-y-1.5">
            <img src={`/manual/${b.img}`} alt={b.alt || ''} loading="lazy"
              className={`rounded-grupo bg-[#0B0B0F] border border-separador ${b.celular
                ? 'block mx-auto w-full max-w-[300px]' : 'w-full max-h-[460px] object-contain'}`}
              onError={e => { e.currentTarget.closest('figure').style.display = 'none' }} />
            {b.pie && <figcaption className="text-[13px] text-texto-2 text-center">{b.pie}</figcaption>}
          </figure>
        )
        if (b.nota || b.consejo) {
          const Icono = b.nota ? Info : Lightbulb
          return (
            <div key={i} className={`flex gap-2.5 rounded-grupo px-3.5 py-3 text-[14px] ${b.nota ? 'bg-aviso/12' : 'bg-tinte/12'}`}>
              <Icono size={18} className={`shrink-0 mt-0.5 ${b.nota ? 'text-aviso' : 'text-tinte'}`} aria-hidden />
              <p><Texto onIr={onIr}>{b.nota || b.consejo}</Texto></p>
            </div>
          )
        }
        return null
      })}
    </div>
  )
}
