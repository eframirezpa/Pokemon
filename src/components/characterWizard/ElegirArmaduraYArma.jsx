// Selección de la armadura y el arma iniciales del background.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function ElegirArmaduraYArma({ armorOptions, background, handleSelectArmor, handleSelectWeapon, setShowArmorPicker, setShowWeaponPicker, setWeaponSearch, showArmorPicker, showWeaponPicker, weaponList, weaponSearch }) {
  const { t } = useTranslation('wizard')
  return (
    <>
      {/* Selección de armadura (al avanzar desde Background) */}
      {showArmorPicker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 animate-velo">
          <div className="bg-fondo text-texto rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-texto">{t('personaje.equipar.armadura')}</h3>
                <p className="text-[12px] text-texto-2">{t('personaje.equipar.segunBackground')}</p>
              </div>
              <button onClick={() => setShowArmorPicker(false)} className="text-texto-2 hover:text-texto"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {armorOptions(background).map(a => (
                <button key={a.armor_type_id} onClick={() => handleSelectArmor(a)}
                  className="w-full text-left border border-separador rounded-xl px-4 py-2.5 hover:border-tinte/40 hover:bg-tinte/10 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-texto text-sm">{a.armor_type_name}</span>
                    <span className="text-[10px] font-bold text-texto-2 uppercase">{a.armor_type_category}</span>
                  </div>
                  <p className="text-[12px] text-texto-2 mt-0.5">
                    {t('personaje.equipar.acBase', { ac: a.armor_type_base_ac })}
                    {a.armor_type_uses_dex_modifier === 1 && ' + DEX'}
                    {a.armor_type_max_dex_modifier != null && t('personaje.equipar.maxDex', { n: a.armor_type_max_dex_modifier })}
                    {a.armor_type_ac_bonus != null && ` + ${a.armor_type_ac_bonus}`}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Selección de arma (después de la armadura) */}
      {showWeaponPicker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 animate-velo">
          <div className="bg-fondo text-texto rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-texto">{t('personaje.equipar.arma')}</h3>
                <p className="text-[12px] text-texto-2">{t('personaje.equipar.eligeUna')}</p>
              </div>
              <button onClick={() => setShowWeaponPicker(false)} className="text-texto-2 hover:text-texto"><X size={18} /></button>
            </div>
            <div className="px-4 pt-3 pb-2 shrink-0">
              <input value={weaponSearch} onChange={e => setWeaponSearch(e.target.value)} placeholder={t('personaje.equipar.buscarArma')}
                className="w-full px-3 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {weaponList
                .filter(w => !weaponSearch || w.weapon_type_name?.toLowerCase().includes(weaponSearch.toLowerCase()))
                .map(w => (
                  <button key={w.weapon_type_id} onClick={() => handleSelectWeapon(w)}
                    className="w-full text-left border border-separador rounded-xl px-4 py-2.5 hover:border-tinte/40 hover:bg-tinte/10 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-texto text-sm">{w.weapon_type_name}</span>
                      <span className="text-[10px] font-bold text-texto-2 uppercase">{w.weapon_type_dnd_category}</span>
                    </div>
                    <p className="text-[12px] text-texto-2 mt-0.5">
                      {w.weapon_type_damage_dice} {w.weapon_type_damage_type}
                      {w.weapon_type_range && ` · ${w.weapon_type_range}`}
                    </p>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
