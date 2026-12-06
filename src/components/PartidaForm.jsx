import { useState, useRef } from 'react'
import i18next from 'i18next'
import { X, Upload, Image } from 'lucide-react'
import { apiFetch } from '../api'

const EMPTY = {
  nombre: '', descripcion: '',
  titulo1: '', leyenda1: '',
  titulo2: '', leyenda2: '',
  titulo3: '', leyenda3: '',
}

// Comprime la imagen a max 1280px y calidad 0.75 para evitar 413 en Vercel
function compressImage(file, maxWidth = 1280, quality = 0.75) {
  return new Promise((resolve) => {
    const img = new window.Image()
    img.onload = () => {
      const scale  = Math.min(1, maxWidth / img.width)
      const canvas = document.createElement('canvas')
      canvas.width  = Math.round(img.width  * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        blob => resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })),
        'image/jpeg',
        quality
      )
    }
    img.src = URL.createObjectURL(file)
  })
}

function SpriteField({ label, preview, onChange }) {
  const ref = useRef()
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-texto-2">{label}</label>
      <div
        onClick={() => ref.current.click()}
        className="border-2 border-dashed border-separador rounded-xl p-3 flex items-center gap-3 cursor-pointer hover:border-tinte/40 hover:bg-tinte/10 transition-colors"
      >
        {preview
          ? <img src={preview} alt="" className="w-14 h-14 object-contain rounded-lg bg-relleno" />
          : <div className="w-14 h-14 bg-relleno rounded-lg flex items-center justify-center"><Image size={20} className="text-texto-2" /></div>
        }
        <div>
          <p className="text-xs font-medium text-texto flex items-center gap-1"><Upload size={12} /> {' '}{i18next.t('sala:PartidaForm.subirImagen')}</p>
          <p className="text-[12px] text-texto-2 mt-0.5">{preview ? i18next.t('sala:PartidaForm.hazClicParaCambiar') : 'JPG, PNG, GIF...'}</p>
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => onChange(e.target.files[0])} />
    </div>
  )
}

function Field({ label, name, value, onChange, textarea }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-texto-2">{label}</label>
      {textarea
        ? <textarea rows={2} name={name} value={value} onChange={onChange} required
            className="w-full px-3 py-2 border border-separador rounded-lg text-sm bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50 resize-none" />
        : <input type="text" name={name} value={value} onChange={onChange} required
            className="w-full px-3 py-2 border border-separador rounded-lg text-sm bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
      }
    </div>
  )
}

export default function PartidaForm({ partida, onClose, onSaved }) {
  const isEdit = !!partida
  const [fields, setFields] = useState(isEdit ? {
    nombre:      partida.nombre_partida,
    descripcion: partida.descripcion_partida,
    titulo1:     partida.titulo1_partida,  leyenda1: partida.leyenda1_partida,
    titulo2:     partida.titulo2_partida,  leyenda2: partida.leyenda2_partida,
    titulo3:     partida.titulo3_partida,  leyenda3: partida.leyenda3_partida,
  } : { ...EMPTY })

  const [sprites,  setSprites]  = useState({ sprite1: null, sprite2: null, sprite3: null })
  const [previews, setPreviews] = useState({ sprite1: null, sprite2: null, sprite3: null })
  const [error,    setError]    = useState('')
  const [saving,   setSaving]   = useState(false)

  const handleField = e => setFields(f => ({ ...f, [e.target.name]: e.target.value }))

  const handleSprite = (key, file) => {
    if (!file) return
    setSprites(s  => ({ ...s,  [key]: file }))
    setPreviews(p => ({ ...p,  [key]: URL.createObjectURL(file) }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isEdit && (!sprites.sprite1 || !sprites.sprite2 || !sprites.sprite3)) {
      setError(i18next.t('sala:PartidaForm.los3SpritesSon')); return
    }
    setError(''); setSaving(true)
    try {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v))

      // Comprimir cada imagen antes de enviar
      for (const key of ['sprite1', 'sprite2', 'sprite3']) {
        if (sprites[key]) {
          const compressed = await compressImage(sprites[key])
          fd.append(key, compressed)
        }
      }

      const res  = await apiFetch(isEdit ? `/partida/${partida.id_partida}` : '/partida', {
        method: isEdit ? 'PUT' : 'POST',
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || i18next.t('sala:PartidaForm.errorAlGuardar')); return }
      onSaved(data)
    } catch {
      setError(i18next.t('sala:PartidaForm.errorDeConexion'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja shadow-hoja w-full max-w-lg my-4">
        <div className="bg-acento px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-white font-bold">{isEdit ? i18next.t('sala:PartidaForm.editarPartida') : i18next.t('sala:PartidaForm.nuevaPartida')}</h2>
          <button onClick={onClose} className="text-white/70 hover:text-white"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <Field label={i18next.t('sala:PartidaForm.nombreDeLaPartida')} name="nombre"       value={fields.nombre}       onChange={handleField} />
          <Field label={i18next.t('sala:PartidaForm.descripcion')}           name="descripcion" value={fields.descripcion}  onChange={handleField} textarea />

          {[1, 2, 3].map(n => (
            <div key={n} className="space-y-3 p-3 bg-superficie rounded-xl border border-separador">
              <p className="text-xs font-semibold text-texto-2 uppercase tracking-wide">{i18next.t('sala:PartidaForm.seccion', { n })}</p>
              <Field label={i18next.t('sala:PartidaForm.titulo', { n })}  name={`titulo${n}`}  value={fields[`titulo${n}`]}  onChange={handleField} />
              <Field label={i18next.t('sala:PartidaForm.leyenda', { n })} name={`leyenda${n}`} value={fields[`leyenda${n}`]} onChange={handleField} textarea />
              <SpriteField
                label={i18next.t('sala:PartidaForm.sprite', { n, v: !isEdit ? ' *' : '' })}
                preview={previews[`sprite${n}`]}
                onChange={file => handleSprite(`sprite${n}`, file)}
              />
            </div>
          ))}

          {error && (
            <p className="text-xs text-peligro bg-peligro/10 border border-peligro/30 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex gap-2 pt-1 pb-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 border border-separador rounded-xl text-sm text-texto-2 hover:bg-relleno transition-colors">
              {i18next.t('sala:PartidaForm.cancelar')}
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 bg-acento hover:bg-acento-hover text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-60">
              {saving ? i18next.t('sala:PartidaForm.comprimiendoYGuardando') : isEdit ? i18next.t('sala:PartidaForm.guardarCambios') : i18next.t('sala:PartidaForm.crearPartida')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
