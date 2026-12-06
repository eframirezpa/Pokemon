import { useState } from 'react'
import i18next from 'i18next'
import { apiFetch } from '../api'
import FeatInfoModal from './FeatInfoModal'

/**
 * Nombre de un feat del catálogo como enlace: al tocarlo carga su ficha
 * (/feats/:id, con sus bonos) y abre la misma ventana que usa la hoja del
 * personaje. Si no hay id, se muestra el nombre sin enlace.
 */
export default function FeatEnlace({ id, nombre }) {
  const [feat, setFeat] = useState(null)
  const [cargando, setCargando] = useState(false)
  if (!id) return <p>{nombre}</p>
  const abrir = async () => {
    if (cargando) return
    setCargando(true)
    try {
      const f = await apiFetch(`/feats/${id}`).then(r => (r.ok ? r.json() : null))
      // los bonos del catálogo, en la forma que pintan las insignias de la ventana
      if (f) setFeat({ ...f, bonos: (f.feat_bonuses || []).filter(b => (b.type || '').trim()).map(b => ({ type: b.type, llave: b.llave, value: b.valor })) })
    } catch { /* sin ficha, el nombre se queda como está */ } finally { setCargando(false) }
  }
  return (
    <>
      <button type="button" onClick={abrir} title={i18next.t('modales:FeatEnlace.verDetalleDelRasgo')}
        className="text-left underline decoration-dotted decoration-gray-400 underline-offset-2 hover:text-tinte transition-colors disabled:opacity-60"
        disabled={cargando}>
        {nombre}
      </button>
      {feat && <FeatInfoModal feat={feat} theme="light" onClose={() => setFeat(null)} />}
    </>
  )
}
