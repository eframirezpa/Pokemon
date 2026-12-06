import { useState, useEffect } from 'react'
import { txt } from '../lib/txt'
import { useTranslation } from 'react-i18next'
import { CabeceraPagina, Buscador, Pagina, ListaCatalogo } from '../components/ui/Pagina'
import { CeldaDesplegable, Dato } from '../components/ui/ListaAgrupada'
import { apiFetch } from '../api'

export default function WeaponTypesList() {
  const [items, setItems]     = useState([])
  const { t } = useTranslation('catalogo')
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    apiFetch('/weapon-types?limit=200')
      .then(r => r.json())
      .then(d => setItems(d.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = items.filter(n =>
    !search || n.weapon_type_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Pagina>
      <CabeceraPagina titulo={t('armas.titulo')} subtitulo={loading ? t('cargando') : t('armas.cuenta', { count: filtered.length })}
        accion={<Buscador valor={search} onChange={setSearch} />} />
      <ListaCatalogo cargando={loading} vacio={t('armas.vacio')}>
        {filtered.map(n => {
          const open = expandedId === n.weapon_type_id
          const etiquetas = [n.weapon_type_is_simple === 1 && t('armas.simple'), n.weapon_type_is_martial === 1 && t('armas.marcial'),
                             n.weapon_type_is_melee === 1 && t('armas.cuerpoACuerpo'), n.weapon_type_is_ranged === 1 && t('armas.distancia'),
                             n.weapon_type_is_firearm === 1 && t('armas.fuego')].filter(Boolean)
          return (
            <CeldaDesplegable key={n.weapon_type_id} titulo={n.weapon_type_name}
              subtitulo={[etiquetas.join(' · '), n.weapon_type_range].filter(Boolean).join(' — ') || null}
              valor={(n.weapon_type_damage_dice || n.weapon_type_damage_type) &&
                <span className="font-mono text-[13px]">{[n.weapon_type_damage_dice, n.weapon_type_damage_type].filter(Boolean).join(' ')}</span>}
              abierta={open} onToggle={() => setExpandedId(open ? null : n.weapon_type_id)}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1">
                {n.weapon_type_dnd_category && <Dato etiqueta={t('armas.categoria')}>{n.weapon_type_dnd_category}</Dato>}
                {n.weapon_type_damage && <Dato etiqueta={t('dano')}>{n.weapon_type_damage}</Dato>}
                {n.weapon_type_damage_dice && <Dato etiqueta={t('armas.dados')}>{n.weapon_type_damage_dice}</Dato>}
                {n.weapon_type_damage_type && <Dato etiqueta={t('armas.tipoDano')}>{n.weapon_type_damage_type}</Dato>}
                {n.weapon_type_weight && <Dato etiqueta={t('armas.peso')}>{n.weapon_type_weight} {n.weapon_type_weight_lb && `(${n.weapon_type_weight_lb} lb)`}</Dato>}
                {n.weapon_type_hand_use && <Dato etiqueta={t('armas.uso')}>{n.weapon_type_hand_use}</Dato>}
                {n.weapon_type_range && <Dato etiqueta={t('rango')}>{n.weapon_type_range}</Dato>}
              </div>
              {n.weapon_type_concept && <Dato etiqueta={t('concepto')} className="mt-2">{n.weapon_type_concept}</Dato>}
              {n.weapon_type_description && <p className="mt-1 text-texto">{txt(n, 'weapon_type_description')}</p>}
              {n.weapon_type_notes && <Dato etiqueta={t('notas')} className="mt-1">{n.weapon_type_notes}</Dato>}
            </CeldaDesplegable>
          )
        })}
      </ListaCatalogo>
    </Pagina>
  )
}
