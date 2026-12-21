// Los mapas de la partida (solo el DM): subir, ajustar la cuadrícula, poner
// en la mesa y borrar.
import { useEffect, useRef, useState } from 'react'
import { Upload, Trash2, Grid3x3, Check } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import { apiFetch } from '../../api'
import { supabase } from '../../lib/supabase'
import { dimensiones } from '../../lib/mapa'
import EditorMapa from './EditorMapa'
import { urlImagen } from './utiles'
import { tm } from './textos'

const TIPOS = ['image/png', 'image/jpeg', 'image/webp']

/** Ancho y alto reales de una imagen del disco */
const medirImagen = (archivo) => new Promise((ok, mal) => {
  const url = URL.createObjectURL(archivo)
  const img = new Image()
  img.onload = () => ok({ url, ancho: img.naturalWidth, alto: img.naturalHeight })
  img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('imagen')) }
  img.src = url
})

/**
 * Sube la imagen y devuelve su URL. Con Storage va directo desde el navegador
 * (por el back no cabe: Vercel corta en 4,5 MB); sin él, en local, por el back.
 */
async function subirImagen(idPartida, archivo) {
  const r = await apiFetch(`/partida/${idPartida}/mapas/subida`, { method: 'POST', body: JSON.stringify({ tipo: archivo.type }) })
  if (!r.ok) throw new Error('subida')
  const d = await r.json()
  if (d.modo === 'firmada') {
    const { error } = await supabase.storage.from(d.bucket).uploadToSignedUrl(d.path, d.token, archivo, { contentType: archivo.type })
    if (error) throw error
    return d.url
  }
  const fd = new FormData()
  fd.append('imagen', archivo)
  const r2 = await apiFetch(`/partida/${idPartida}/mapas/imagen`, { method: 'POST', body: fd })
  if (!r2.ok) throw new Error('subida')
  return (await r2.json()).url
}

export default function BibliotecaMapas({ idPartida, activoId, onPoner, onCambio, onCerrar }) {
  const [mapas, setMapas] = useState(null)
  const [borrador, setBorrador] = useState(null)   // lo que está en el editor
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const archivoRef = useRef(null)

  const cargar = () => apiFetch(`/partida/${idPartida}/mapas`).then(r => (r.ok ? r.json() : []))
    .then(d => setMapas(Array.isArray(d) ? d : [])).catch(() => setMapas([]))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  useEffect(() => { cargar() }, [idPartida])

  const elegirArchivo = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setError(null)
    if (!TIPOS.includes(archivo.type)) { setError(tm('biblioteca.tipoMalo')); return }
    try {
      const { url, ancho, alto } = await medirImagen(archivo)
      // Para empezar, 20 casillas a lo ancho: el DM lo ajusta en el editor
      setBorrador({ archivo, imagen: url, ancho, alto, celda: ancho / 20, offsetX: 0, offsetY: 0, ftCelda: 5, nombre: archivo.name.replace(/\.[^.]+$/, '').slice(0, 80) })
    } catch { setError(tm('biblioteca.errorLeer')) }
  }

  const cerrarEditor = () => {
    if (borrador?.archivo) URL.revokeObjectURL(borrador.imagen)
    setBorrador(null)
  }

  /** Devuelve el texto del error, o null si salió bien (así el editor sabe si cerrarse) */
  const guardar = async ({ nombre, celda, offsetX, offsetY }) => {
    try {
      let res
      if (borrador.id) {
        res = await apiFetch(`/partida/${idPartida}/mapas/${borrador.id}`, { method: 'PATCH', body: JSON.stringify({ nombre, celda, offsetX, offsetY }) })
      } else {
        const imagen = await subirImagen(idPartida, borrador.archivo)
        res = await apiFetch(`/partida/${idPartida}/mapas`, {
          method: 'POST', body: JSON.stringify({ nombre, imagen, ancho: borrador.ancho, alto: borrador.alto, celda, offsetX, offsetY, ftCelda: borrador.ftCelda }),
        })
      }
      if (!res.ok) return (await res.json().catch(() => null))?.error || tm('biblioteca.errorGuardar')
      const editado = borrador.id
      cerrarEditor()
      await cargar()
      if (editado && editado === activoId) onCambio()   // la mesa está viendo ese mapa
      return null
    } catch { return tm('biblioteca.errorGuardar') }
  }

  const borrar = async (m) => {
    if (!window.confirm(tm('biblioteca.confirmarBorrar', { nombre: m.nombre }))) return
    setOcupado(true)
    try {
      const res = await apiFetch(`/partida/${idPartida}/mapas/${m.id}`, { method: 'DELETE' })
      if (res.ok) { await cargar(); if (m.id === activoId) onCambio() }
    } finally { setOcupado(false) }
  }

  const poner = async (m) => {
    setOcupado(true)
    try { if (await onPoner(m.id)) onCerrar() } finally { setOcupado(false) }
  }

  if (borrador) return <EditorMapa borrador={borrador} onGuardar={guardar} onCerrar={cerrarEditor} />

  return (
    <Hoja titulo={tm('biblioteca.titulo')} onClose={onCerrar} ancho="sm:max-w-2xl" z="z-[150]" className="modo-oscuro"
      pie={<Boton tamano="lg" onClick={() => archivoRef.current?.click()}><Upload size={18} /> {tm('biblioteca.subir')}</Boton>}>
      <input ref={archivoRef} type="file" accept={TIPOS.join(',')} className="hidden" onChange={elegirArchivo} />
      {error && <p className="mb-3 text-[13px] font-semibold text-peligro" role="alert">{error}</p>}
      {mapas && mapas.length === 0 && <p className="py-8 text-center text-texto-2">{tm('biblioteca.vacia')}</p>}
      <ul className="space-y-2">
        {(mapas || []).map(m => {
          const { cols, filas } = dimensiones(m)
          const enMesa = m.id === activoId
          return (
            <li key={m.id} className={`flex items-center gap-3 p-2 rounded-xl border ${enMesa ? 'border-acento bg-acento/10' : 'border-separador bg-superficie'}`}>
              <img src={urlImagen(m.imagen)} alt="" loading="lazy" className="w-20 h-14 rounded-lg object-cover bg-black shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-bold truncate">{m.nombre}</p>
                <p className="text-[12px] text-texto-2">{tm('biblioteca.casillas', { cols, filas })}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1.5 shrink-0">
                {enMesa
                  ? <span className="inline-flex items-center gap-1 px-2 h-[30px] text-[13px] font-bold text-tinte"><Check size={14} /> {tm('biblioteca.enMesa')}</span>
                  : <Boton tamano="sm" onClick={() => poner(m)} disabled={ocupado}>{tm('biblioteca.poner')}</Boton>}
                <Boton tamano="sm" variante="tintado" title={tm('biblioteca.ajustar')} aria-label={tm('biblioteca.ajustar')} onClick={() => setBorrador({ ...m })} disabled={ocupado}><Grid3x3 size={14} /></Boton>
                <Boton tamano="sm" variante="peligro" title={tm('biblioteca.borrar')} aria-label={tm('biblioteca.borrar')} onClick={() => borrar(m)} disabled={ocupado}><Trash2 size={14} /></Boton>
              </div>
            </li>
          )
        })}
      </ul>
    </Hoja>
  )
}
