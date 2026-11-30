// Fila de formulario dentro de una lista agrupada: etiqueta a la izquierda y
// el campo sin bordes a la derecha (como Ajustes de iOS).
//
//   <GrupoCampos>
//     <CampoFila etiqueta="Usuario" value={v} onChange={e => …} />
//   </GrupoCampos>
const CAMPO = 'flex-1 min-w-0 bg-transparent border-0 outline-none text-[15px] text-texto placeholder:text-texto-2'

export function GrupoCampos({ children }) {
  return <div className="bg-superficie rounded-grupo overflow-hidden divide-y divide-separador">{children}</div>
}

export function CampoFila({ etiqueta, ancho = 'w-[92px]', ...props }) {
  return (
    <label className="flex items-center gap-3 min-h-[46px] px-4">
      <span className={`${ancho} shrink-0 text-[15px]`}>{etiqueta}</span>
      <input {...props} className={CAMPO} />
    </label>
  )
}

// Mensajes bajo el formulario
export function Aviso({ tipo = 'aviso', children }) {
  const c = { aviso: 'text-aviso bg-aviso/10', error: 'text-peligro bg-peligro/10', ok: 'text-ok bg-ok/10' }[tipo]
  return <p role={tipo === 'error' ? 'alert' : 'status'} className={`text-[13px] rounded-xl px-3.5 py-2.5 ${c}`}>{children}</p>
}
