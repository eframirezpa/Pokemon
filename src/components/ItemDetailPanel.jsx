import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import { useTranslation } from 'react-i18next'
import { X, Package } from 'lucide-react'
import { apiFetch } from '../api'
import { etiquetaTipoItem } from '../lib/tiposItem'
import ItemTypeBadge from './pokedex/ItemTypeBadge'
import { ListaAgrupada } from './ui/ListaAgrupada'
import { FilaDato } from './pokedex/FichaPokemon'

// Detalle de un item al lado del catálogo (o en la hoja inferior del celular)

export default function ItemDetailPanel({ id, onClose }) {
  const [item,    setItem]    = useState(null)
  const { t } = useTranslation(['catalogo', 'comun'])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    apiFetch(`/items/${id}`)
      .then(r => r.json())
      .then(d => setItem(d))
      .catch(() => setItem(null))
      .finally(() => setLoading(false))
  }, [id])

  const barra = (titulo, extra = null) => (
    <div className="flex items-center gap-2 px-4 py-3 shrink-0 bg-superficie border-b border-separador">
      <div className="flex-1 min-w-0 flex items-center gap-2">
        <span className="font-semibold text-[15px] text-texto truncate">{titulo}</span>
        {extra}
      </div>
      <button type="button" onClick={onClose} title={t('comun:acciones.cerrar')} aria-label={t('comun:acciones.cerrar')}
        className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto transition-colors shrink-0">
        <X size={16} strokeWidth={2.4} />
      </button>
    </div>
  )

  /* ── loading ── */
  if (loading) return (
    <div className="flex flex-col h-full bg-fondo text-texto">
      {barra(<span className="inline-block h-3.5 w-28 rounded bg-relleno animate-pulse align-middle" />)}
      <div className="p-4"><div className="h-40 rounded-tarjeta bg-relleno animate-pulse" /></div>
    </div>
  )

  if (!item || item.error) return (
    <div className="flex flex-col h-full bg-fondo text-texto">
      {barra(t('itemInfo.noEncontrado'))}
    </div>
  )

  return (
    <div className="flex flex-col h-full bg-fondo text-texto">
      {barra(item.item_name, <ItemTypeBadge type={item.item_type} />)}

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 [&>*]:shrink-0">
        {/* Sprite y nombre */}
        <div className="bg-superficie rounded-tarjeta py-6 flex flex-col items-center gap-2">
          {item.item_media_sprite ? (
            <img src={item.item_media_sprite} alt={txt(item, 'item_name')}
              className="w-24 h-24 object-contain [image-rendering:pixelated]"
              onError={e => { e.currentTarget.style.display = 'none' }} />
          ) : (
            <div className="w-24 h-24 grid place-items-center bg-relleno rounded-2xl">
              <Package size={40} className="text-texto-2" aria-hidden />
            </div>
          )}
          <span className="text-[22px] font-bold tracking-[-.02em] text-center px-4">{txt(item, 'item_name')}</span>
        </div>

        <ListaAgrupada>
          {item.item_type && <FilaDato etiqueta={t('itemInfo.tipo')}>{etiquetaTipoItem(item.item_type)}</FilaDato>}
          {item.item_cost != null && <FilaDato etiqueta={t('itemInfo.costo')}>{t('itemInfo.costoValor', { costo: item.item_cost.toLocaleString() })}</FilaDato>}
        </ListaAgrupada>

        {item.item_description && (
          <ListaAgrupada titulo={t('itemInfo.descripcion')}>
            <p className="px-4 py-3 text-[14px] leading-relaxed text-texto">{txt(item, 'item_description')}</p>
          </ListaAgrupada>
        )}

        {item.item_notes && (
          <ListaAgrupada titulo={t('notas')}>
            <p className="px-4 py-3 text-[14px] leading-relaxed text-texto-2">{item.item_notes}</p>
          </ListaAgrupada>
        )}
      </div>
    </div>
  )
}
