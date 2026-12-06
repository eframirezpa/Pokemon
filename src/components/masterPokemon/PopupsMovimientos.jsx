// Ventanas para elegir pasivas y movimientos del Pokémon del DM.
// Salió de MasterPokemonWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { SearchModal } from './BuscarYTipo'
import { txt } from '../../lib/txt'
import { useTranslation } from 'react-i18next'

export default function PopupsMovimientos({ abilityPicker, addMove, movePicker, replaceMove, setAbilityPicker, setMovePicker, setPasiva }) {
  const { t } = useTranslation('wizard')
  return (
    <>
      {/* Popup pasivas */}
      {abilityPicker && (
        <SearchModal title={t('dm.elegirPasiva')} endpoint="/abilities"
          render={{ key: a => a.ability_id, row: a => (
            <><span className="text-sm font-bold text-texto">{a.ability_name}</span>
              {a.ability_description && <p className="text-xs text-texto-2 leading-snug mt-0.5 line-clamp-2">{txt(a, 'ability_description')}</p>}</>
          ) }}
          onPick={a => setPasiva({ ability_id: a.ability_id, ability_name: a.ability_name })}
          onClose={() => setAbilityPicker(false)} />
      )}

      {/* Popup movimientos */}
      {movePicker && (
        <SearchModal title={t('dm.elegirMovimiento')} endpoint="/moves"
          render={{ key: m => m.move_id, row: m => (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-texto truncate">{m.move_name}</span>
              <span className="text-[12px] text-texto-2 shrink-0">{m.move_type} · PP {m.move_pp}</span>
            </div>
          ) }}
          onPick={m => { if (movePicker.add) addMove(m); else replaceMove(movePicker.index, m) }}
          onClose={() => setMovePicker(null)} />
      )}
    </>
  )
}
