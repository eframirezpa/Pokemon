import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import { useTranslation } from 'react-i18next'
import { CabeceraPagina, Buscador, Pagina, ListaCatalogo } from '../components/ui/Pagina'
import { CeldaDesplegable, Dato } from '../components/ui/ListaAgrupada'
import { apiFetch } from '../api'

export default function NaturesList() {
  const [items, setItems]     = useState([])
  const { t } = useTranslation('catalogo')
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    apiFetch('/natures?limit=200')
      .then(r => r.json())
      .then(d => setItems(d.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = items.filter(n =>
    !search || n.nature_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Pagina>
      <CabeceraPagina titulo={t('naturalezas.titulo')} subtitulo={loading ? t('cargando') : t('naturalezas.cuenta', { count: filtered.length })}
        accion={<Buscador valor={search} onChange={setSearch} />} />
      <ListaCatalogo cargando={loading} vacio={t('naturalezas.vacio')}>
        {filtered.map(n => {
          const open = expandedId === n.nature_id
          return (
            <CeldaDesplegable key={n.nature_id} titulo={txt(n, 'nature_name')}
              subtitulo={(n.nature_effect_increase || n.nature_effect_decrease) && (
                <>
                  {n.nature_effect_increase && <span className="text-ok">▲ {n.nature_effect_increase}</span>}
                  {n.nature_effect_increase && n.nature_effect_decrease && '  '}
                  {n.nature_effect_decrease && <span className="text-peligro">▼ {n.nature_effect_decrease}</span>}
                </>
              )}
              abierta={open} onToggle={() => setExpandedId(open ? null : n.nature_id)}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                {n.nature_d100 && <Dato etiqueta="D100">{n.nature_d100}</Dato>}
                <p><span className="font-semibold text-ok">{t('naturalezas.aumenta')}</span>{n.nature_effect_increase} {n.nature_effect_increase_value && `(+${n.nature_effect_increase_value}%)`}</p>
                <p><span className="font-semibold text-peligro">{t('naturalezas.disminuye')}</span>{n.nature_effect_decrease} {n.nature_effect_decrease_value && `(-${n.nature_effect_decrease_value}%)`}</p>
                {n.nature_notes && <Dato etiqueta={t('notas')} className="sm:col-span-2">{n.nature_notes}</Dato>}
              </div>
            </CeldaDesplegable>
          )
        })}
      </ListaCatalogo>
    </Pagina>
  )
}
