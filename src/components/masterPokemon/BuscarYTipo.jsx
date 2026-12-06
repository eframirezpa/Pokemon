// Buscador en ventana y selector de tipo del asistente de Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Search, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { apiFetch } from '../../api'
import PokeballSpinner from '../PokeballSpinner'
import { PAGE_SIZE } from '../../lib/masterPokemonWizard'

export function SearchModal({ title, endpoint, render, onPick, onClose }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(null)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)

  // Al cambiar la búsqueda se vuelve a la primera página
  useEffect(() => { setPage(0) }, [q])

  useEffect(() => {
    setLoading(true)
    const temporizador = setTimeout(() => {
      apiFetch(`${endpoint}?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}&search=${encodeURIComponent(q)}`)
        .then(r => r.json())
        .then(d => {
          setItems(Array.isArray(d.data) ? d.data : (Array.isArray(d) ? d : []))
          setTotal(typeof d.total === 'number' ? d.total : null)
        })
        .catch(() => { setItems([]); setTotal(null) })
        .finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(temporizador)
  }, [q, endpoint, page])

  // Hay siguiente página si conocemos el total, o si la página vino llena
  const hasNext = total != null ? (page + 1) * PAGE_SIZE < total : items.length === PAGE_SIZE
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[80vh] flex flex-col shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
          <h3 className="font-bold text-texto">{title}</h3>
          <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>
        <div className="px-5 pt-3 shrink-0">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('dm.buscar')} autoFocus
              className="w-full pl-8 pr-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-texto-2"><PokeballSpinner size={16} className="mr-2" /> {t('dm.cargando')}</div>
          ) : items.length === 0 ? (
            <p className="text-sm text-texto-2 italic text-center py-8">{t('dm.sinResultados')}</p>
          ) : (
            <div className="space-y-1">
              {items.map(it => (
                <button key={render.key(it)} onClick={() => { onPick(it); onClose() }}
                  className="w-full text-left rounded-lg border border-separador hover:border-tinte/40 hover:bg-tinte/10 px-3 py-2 transition-colors">
                  {render.row(it)}
                </button>
              ))}
            </div>
          )}
        </div>
        {/* Paginador */}
        <div className="px-5 py-2.5 border-t border-separador flex items-center justify-between shrink-0">
          <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0 || loading}
            className="flex items-center gap-1 text-xs font-semibold text-texto-2 hover:text-tinte disabled:opacity-30 disabled:cursor-not-allowed">
            <ChevronLeft size={15} /> {t('dm.anterior')}
          </button>
          <span className="text-xs text-texto-2">{total != null ? t('dm.paginaDe', { n: page + 1, total: Math.max(1, Math.ceil(total / PAGE_SIZE)) }) : t('dm.pagina', { n: page + 1 })}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={!hasNext || loading}
            className="flex items-center gap-1 text-xs font-semibold text-texto-2 hover:text-tinte disabled:opacity-30 disabled:cursor-not-allowed">
            {t('siguiente')} <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}

/* Select de tipo (nativo, con opción vacía para el tipo 2) */
export function TypeSelect({ types, value, onChange, allowEmpty }) {
  const { t } = useTranslation('wizard')
  return (
    <div className="relative">
      <select value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className="appearance-none w-full pl-3 pr-8 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50">
        {allowEmpty && <option value="">{t('dm.sinTipo')}</option>}
        {types.map(tp => <option key={tp.pokemon_types_id} value={tp.pokemon_types_id}>{tp.pokemon_types_name}</option>)}
      </select>
      <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2 pointer-events-none" />
    </div>
  )
}
