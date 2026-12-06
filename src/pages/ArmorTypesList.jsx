import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import { useTranslation } from 'react-i18next'
import { CabeceraPagina, Buscador, Pagina, ListaCatalogo } from '../components/ui/Pagina'
import { CeldaDesplegable, Dato } from '../components/ui/ListaAgrupada'
import { apiFetch } from '../api'

export default function ArmorTypesList() {
  const [items, setItems]     = useState([])
  const { t } = useTranslation('catalogo')
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    apiFetch('/armor-types?limit=200')
      .then(r => r.json())
      .then(d => setItems(d.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = items.filter(n =>
    !search || n.armor_type_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Pagina>
      <CabeceraPagina titulo={t('armaduras.titulo')} subtitulo={loading ? t('cargando') : t('armaduras.cuenta', { count: filtered.length })}
        accion={<Buscador valor={search} onChange={setSearch} />} />
      <ListaCatalogo cargando={loading} vacio={t('armaduras.vacio')}>
        {filtered.map(n => {
          const open = expandedId === n.armor_type_id
          return (
            <CeldaDesplegable key={n.armor_type_id} titulo={n.armor_type_name} subtitulo={n.armor_type_category}
              valor={n.armor_type_ac_formula && <span className="font-mono text-[13px]">{n.armor_type_ac_formula}</span>}
              abierta={open} onToggle={() => setExpandedId(open ? null : n.armor_type_id)}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1">
                {n.armor_type_dnd_equivalent && <Dato etiqueta={t('armaduras.equivalente')}>{n.armor_type_dnd_equivalent}</Dato>}
                {n.armor_type_base_ac != null && <Dato etiqueta={t('armaduras.acBase')}>{n.armor_type_base_ac}</Dato>}
                {n.armor_type_ac_bonus != null && <Dato etiqueta={t('armaduras.bonoAc')}>{n.armor_type_ac_bonus}</Dato>}
                {n.armor_type_uses_dex_modifier === 1 && <p className="text-tinte font-medium">{n.armor_type_max_dex_modifier != null ? t('armaduras.usaDexMax', { max: n.armor_type_max_dex_modifier }) : t('armaduras.usaDex')}</p>}
              </div>
              {n.armor_type_concept && <Dato etiqueta={t('concepto')} className="mt-2">{n.armor_type_concept}</Dato>}
              {n.armor_type_description && <p className="mt-1 text-texto">{txt(n, 'armor_type_description')}</p>}
              {n.armor_type_notes && <Dato etiqueta={t('notas')} className="mt-1">{n.armor_type_notes}</Dato>}
            </CeldaDesplegable>
          )
        })}
      </ListaCatalogo>
    </Pagina>
  )
}
