import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import { useTranslation } from 'react-i18next'
import { CabeceraPagina, Buscador, Pagina, ListaCatalogo } from '../components/ui/Pagina'
import { CeldaDesplegable, Dato } from '../components/ui/ListaAgrupada'
import { apiFetch } from '../api'
import FeatEnlace from '../components/FeatEnlace'

export default function BackgroundsList() {
  const [items, setItems]     = useState([])
  const { t } = useTranslation('catalogo')
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    apiFetch('/backgrounds?limit=200')
      .then(r => r.json())
      .then(d => setItems(d.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = items.filter(n =>
    !search || n.background_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Pagina>
      <CabeceraPagina titulo={t('trasfondos.titulo')} subtitulo={loading ? t('cargando') : t('trasfondos.cuenta', { count: filtered.length })}
        accion={<Buscador valor={search} onChange={setSearch} />} />
      <ListaCatalogo cargando={loading} vacio={t('trasfondos.vacio')}>
        {filtered.map(n => {
          const open = expandedId === n.background_id
          return (
            <CeldaDesplegable key={n.background_id} titulo={n.background_name} subtitulo={txt(n, 'background_description')}
              abierta={open} onToggle={() => setExpandedId(open ? null : n.background_id)}>
              <div className="space-y-2">
                {n.background_description && <p className="text-texto">{txt(n, 'background_description')}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {n.background_ability_scores_name && (
                    <div className="bg-superficie rounded-xl px-3 py-2">
                      <p className="font-semibold text-texto">{n.background_ability_scores_name}</p>
                      <p>{txt(n, 'background_ability_scores_description')}</p>
                      <p className="text-texto mt-0.5">{[n.background_ability_scores_value_1, n.background_ability_scores_value_2, n.background_ability_scores_value_3].filter(Boolean).join(', ')}</p>
                    </div>
                  )}
                  {n.background_skill_proficiencies_name && (
                    <div className="bg-superficie rounded-xl px-3 py-2">
                      <p className="font-semibold text-texto">{n.background_skill_proficiencies_name}</p>
                      <p>{[n.background_skill_proficiencies_value_1, n.background_skill_proficiencies_value_2].filter(Boolean).join(', ')}</p>
                    </div>
                  )}
                  {n.background_feat_name && (
                    <div className="bg-superficie rounded-xl px-3 py-2">
                      <p className="font-semibold text-texto">{t('rasgo')}</p>
                      <FeatEnlace id={n.background_feat_id} nombre={n.background_feat_name} />
                    </div>
                  )}
                </div>
                {n.background_notes && <Dato etiqueta={t('notas')}>{n.background_notes}</Dato>}
              </div>
            </CeldaDesplegable>
          )
        })}
      </ListaCatalogo>
    </Pagina>
  )
}
