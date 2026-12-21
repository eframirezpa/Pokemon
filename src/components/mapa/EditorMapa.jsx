// Calibrar la cuadrícula de un mapa: cuánto mide una casilla en la imagen y
// desde dónde empieza. Se ajusta a ojo con la cuadrícula dibujada encima, o
// midiendo: "entre estos dos puntos hay tantos pies".
import { useState } from 'react'
import { Ruler, ZoomIn, ZoomOut, Maximize } from 'lucide-react'
import Boton from '../ui/Boton'
import { CELDA_MIN, calibracionValida, celdaPorMedida, dimensiones, normalizarOffset } from '../../lib/mapa'
import { useVistaMapa } from './useVistaMapa'
import { BotonMapa, Cuadricula } from './piezas'
import { BARRA, urlImagen } from './utiles'
import { tm } from './textos'

const redondo = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d

function Deslizador({ etiqueta, valor, min, max, paso, onChange }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[12px] font-bold text-texto-2">
        {etiqueta}
        <input type="number" value={redondo(valor)} min={min} max={max} step={paso}
          onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(n) }}
          className="w-20 h-8 px-2 rounded-lg bg-relleno text-texto text-right text-[13px] tabular-nums border border-separador" />
      </span>
      <input type="range" value={valor} min={min} max={max} step={paso} onChange={e => onChange(Number(e.target.value))}
        className="w-full mt-1 accent-[#7F00B2]" />
    </label>
  )
}

export default function EditorMapa({ borrador, onGuardar, onCerrar }) {
  const [nombre, setNombre] = useState(borrador.nombre || '')
  const [celda, setCelda] = useState(borrador.celda)
  const [offsetX, setOffsetX] = useState(borrador.offsetX || 0)
  const [offsetY, setOffsetY] = useState(borrador.offsetY || 0)
  const [midiendo, setMidiendo] = useState(false)
  const [puntos, setPuntos] = useState([])
  const [pies, setPies] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const ft = borrador.ftCelda || 5
  const { ancho, alto } = borrador
  const cal = { ancho, alto, celda, offsetX, offsetY, ftCelda: ft }
  const valida = calibracionValida(cal)
  const { cols, filas } = dimensiones(cal)
  const celdaMax = Math.max(CELDA_MIN, Math.min(ancho, alto))

  const ponerCelda = (c) => {
    const n = Math.min(celdaMax, Math.max(CELDA_MIN, c))
    setCelda(n); setOffsetX(o => normalizarOffset(o, n)); setOffsetY(o => normalizarOffset(o, n))
  }

  const { ref, v, zoom, verTodo, gestos } = useVistaMapa({
    clave: borrador.imagen, ancho, alto,
    onToque: (p) => { if (midiendo) setPuntos(ps => (ps.length >= 2 ? [p] : [...ps, p])) },
  })
  const k = v?.k || 1

  const aplicarMedida = () => {
    const c = celdaPorMedida(puntos[0], puntos[1], Number(pies), ft)
    if (!c || c < CELDA_MIN) return
    const n = Math.min(celdaMax, c)
    // La cuadrícula pasa por el primer punto: es donde el DM dijo "aquí empieza"
    setCelda(n); setOffsetX(normalizarOffset(puntos[0].x, n)); setOffsetY(normalizarOffset(puntos[0].y, n))
    setMidiendo(false); setPuntos([]); setPies('')
  }

  const guardar = async () => {
    if (!valida || !nombre.trim() || guardando) return
    setGuardando(true); setError(null)
    const fallo = await onGuardar({ nombre: nombre.trim(), celda, offsetX, offsetY })
    if (fallo) { setError(fallo); setGuardando(false) }
  }

  return (
    <div className="modo-oscuro fixed inset-0 z-[160] flex flex-col lg:flex-row bg-[#0B0B0F] text-texto">
      <div className="relative flex-1 min-h-0 m-3 overflow-hidden rounded-xl border border-separador bg-[#08080B]">
        <div ref={ref} {...gestos}
          className={`absolute inset-0 touch-none select-none ${midiendo ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}>
          {v && (
            <div className="absolute left-0 top-0 origin-top-left"
              style={{ width: ancho, height: alto, transform: `translate(${v.x}px, ${v.y}px) scale(${v.k})` }}>
              <img src={urlImagen(borrador.imagen)} alt="" width={ancho} height={alto} draggable={false} className="block max-w-none pointer-events-none" />
              {valida && <Cuadricula cal={cal} k={k} fuerte />}
              {midiendo && (
                <svg width={ancho} height={alto} className="absolute left-0 top-0 pointer-events-none">
                  {puntos.length === 2 && <line x1={puntos[0].x} y1={puntos[0].y} x2={puntos[1].x} y2={puntos[1].y} stroke="#FFD60A" strokeWidth={2 / k} />}
                  {puntos.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={6 / k} fill="#FFD60A" stroke="#000" strokeWidth={1 / k} />)}
                </svg>
              )}
            </div>
          )}
        </div>
        <div className={`absolute left-2 top-2 ${BARRA}`}>
          <BotonMapa title={tm('alejar')} onClick={() => zoom(1 / 1.3)}><ZoomOut size={16} /></BotonMapa>
          <BotonMapa title={tm('acercar')} onClick={() => zoom(1.3)}><ZoomIn size={16} /></BotonMapa>
          <BotonMapa title={tm('verTodo')} onClick={verTodo}><Maximize size={16} /></BotonMapa>
        </div>
      </div>

      <div className="shrink-0 lg:w-[22rem] max-h-[50dvh] lg:max-h-none overflow-y-auto p-4 lg:pl-1 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-black">{borrador.id ? tm('editor.ajustar') : tm('editor.nuevo')}</h2>
          <p className="text-[13px] text-texto-2 mt-1">{tm('editor.ayuda', { ft })}</p>
        </div>
        <label className="block">
          <span className="text-[12px] font-bold text-texto-2">{tm('editor.nombre')}</span>
          <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={80} placeholder={tm('editor.nombrePh')}
            className="w-full h-10 mt-1 px-3 rounded-lg bg-relleno text-texto border border-separador" />
        </label>
        <Deslizador etiqueta={tm('editor.casillasAncho')} valor={ancho / celda} min={1} max={Math.floor(ancho / CELDA_MIN)} paso={1}
          onChange={n => { if (n >= 1) { ponerCelda(ancho / n); setOffsetX(0) } }} />
        <Deslizador etiqueta={tm('editor.tamano')} valor={celda} min={CELDA_MIN} max={celdaMax} paso={0.25} onChange={ponerCelda} />
        <Deslizador etiqueta={tm('editor.moverX')} valor={offsetX} min={0} max={redondo(celda)} paso={0.5} onChange={n => setOffsetX(normalizarOffset(n, celda))} />
        <Deslizador etiqueta={tm('editor.moverY')} valor={offsetY} min={0} max={redondo(celda)} paso={0.5} onChange={n => setOffsetY(normalizarOffset(n, celda))} />

        <div className="rounded-xl border border-separador p-3">
          <Boton variante={midiendo ? 'relleno' : 'tintado'} tamano="sm" onClick={() => { setMidiendo(m => !m); setPuntos([]) }}>
            <Ruler size={14} /> {tm('editor.medir')}
          </Boton>
          {midiendo && (
            <>
              <p className="text-[12px] text-texto-2 mt-2">{tm('editor.medirAyuda')}</p>
              {puntos.length === 2 && (
                <div className="flex items-end gap-2 mt-2">
                  <label className="flex-1">
                    <span className="text-[12px] font-bold text-texto-2">{tm('editor.medirPies')}</span>
                    <input type="number" min={ft} step={ft} value={pies} onChange={e => setPies(e.target.value)} autoFocus
                      className="w-full h-9 mt-1 px-2 rounded-lg bg-relleno text-texto border border-separador tabular-nums" />
                  </label>
                  <Boton tamano="md" onClick={aplicarMedida} disabled={!(Number(pies) > 0)}>{tm('editor.aplicar')}</Boton>
                </div>
              )}
            </>
          )}
        </div>

        <p className={`text-[13px] font-semibold ${valida ? 'text-texto' : 'text-peligro'}`} role="status">
          {valida ? tm('editor.resumen', { cols, filas, ancho: cols * ft, alto: filas * ft }) : tm('editor.invalida')}
        </p>
        {error && <p className="text-[13px] font-semibold text-peligro" role="alert">{error}</p>}
        <div className="flex gap-2 mt-auto">
          <Boton variante="tintado" className="flex-1" onClick={onCerrar} disabled={guardando}>{tm('editor.cancelar')}</Boton>
          <Boton className="flex-1" onClick={guardar} disabled={!valida || !nombre.trim() || guardando}>
            {guardando ? tm('editor.guardando') : tm('editor.guardar')}
          </Boton>
        </div>
      </div>
    </div>
  )
}
