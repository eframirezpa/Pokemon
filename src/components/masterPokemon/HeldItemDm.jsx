// Held item opcional del Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { ChevronDown } from 'lucide-react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'

export default function HeldItemDm({ heldItem, heldItemOn, heldItems, setHeldItem, toggleHeldItem }) {
  const { t } = useTranslation('wizard')
  return (
    <>
      {/* Held Item: opcional, un solo objeto (held item o berry). Al
          marcarlo se sortea uno; el select de abajo permite cambiarlo. */}
      <div>
        <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-texto-2">
          <input type="checkbox" checked={heldItemOn} onChange={e => toggleHeldItem(e.target.checked)}
            className="w-3.5 h-3.5 accent-red-600" />
          {i18next.t('modales:HeldItemDm.heldItem')}
          {heldItemOn && heldItem && (
            <span className="normal-case font-semibold text-texto tracking-normal">— {txt(heldItem, 'item_name')}</span>
          )}
        </label>
        {heldItemOn && (
          <div className="relative mt-1.5">
            <select value={heldItem?.item_id ?? ''}
              onChange={e => setHeldItem(heldItems.find(i => String(i.item_id) === e.target.value) || null)}
              className="appearance-none w-full pl-3 pr-8 py-2 text-sm border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50">
              <option value="">{t('dm.elegirOpcion')}</option>
              {heldItems.map(i => (
                <option key={i.item_id} value={i.item_id}>{txt(i, 'item_name')} ({i.item_type})</option>
              ))}
            </select>
            <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2 pointer-events-none" />
          </div>
        )}
      </div>
    </>
  )
}
