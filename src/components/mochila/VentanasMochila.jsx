// Ventanas de la mochila: detalle de item, agregar items, armaduras y armas, cantidades y compras.
// Salió de Mochila.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { X, Search } from 'lucide-react'
import { txt } from '../../lib/txt'
import i18next from 'i18next'
import ItemsList from '../../pages/ItemsList'
import ItemDetailPanel from '../ItemDetailPanel'
import PokeballSpinner from '../PokeballSpinner'
import { MAX_ITEM_QTY, MIN_ITEM_QTY } from '../../lib/mochila'

export default function VentanasMochila({ addArmor, addWeapon, armorSearch, buyAmount, buyMsg, buying, detailId, filteredCatalog, handleBuy, noMoney, pickItem, pickQty, pokedollars, proceedToBuy, setAS, setBuyAmount, setBuyMsg, setDetailId, setNoMoney, setPickItem, setPickQty, setPicker, setSAP, setSWP, setShowBuy, setWS, showArmorPicker, showBuy, showPicker, showWeaponPicker, weaponCatalog, weaponSearch }) {
  return (
    <>
      {/* Sin dinero suficiente */}
      {noMoney && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setNoMoney(false) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-6 text-center space-y-2">
              <div className="text-5xl">😈</div>
              <p className="text-sm font-semibold text-texto">{i18next.t('ficha:VentanasMochila.necesitasDineroHablaCon')}</p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex justify-center">
              <button onClick={() => setNoMoney(false)}
                className="text-sm font-bold text-white bg-acento hover:bg-acento-hover px-5 py-1.5 rounded-lg transition-colors">
                {i18next.t('ficha:VentanasMochila.entendido')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detalle de un item del inventario */}
      {detailId && (
        <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setDetailId(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <ItemDetailPanel id={detailId} onClose={() => setDetailId(null)} />
          </div>
        </div>
      )}

      {/* Selector de items (agregar) */}
      {showPicker && (
        <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setPicker(false) }}>
          <div className="relative bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja overflow-hidden w-full max-w-4xl h-[85vh] flex flex-col shadow-hoja">
            <button onClick={() => setPicker(false)} aria-label={i18next.t('ficha:VentanasMochila.cerrar')} className="absolute top-3 right-3 z-20 w-[30px] h-[30px] grid place-items-center rounded-full bg-relleno hover:bg-relleno-2 text-texto-2"><X size={16} strokeWidth={2.4} /></button>
            <ItemsList title={i18next.t('ficha:VentanasMochila.agregarItem')} excludeType="Event Item" onPick={(item) => { setPickItem(item); setPickQty('1') }} />
          </div>
        </div>
      )}

      {/* Cantidad del item elegido */}
      {pickItem && !showBuy && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h4 className="font-bold text-texto text-sm">{i18next.t('ficha:VentanasMochila.agregarALaMochila')}</h4>
              <p className="text-xs text-texto-2 mt-0.5">{txt(pickItem, 'item_name')}</p>
            </div>
            <div className="px-5 py-4">
              <label className="block text-xs font-semibold text-texto-2 mb-1">{i18next.t('ficha:VentanasMochila.cantidad')}</label>
              <input type="number" min={MIN_ITEM_QTY} max={MAX_ITEM_QTY} step="1" value={pickQty}
                onChange={e => setPickQty(e.target.value)} autoFocus
                onKeyDown={e => { if (e.key === 'Enter') proceedToBuy() }}
                className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              <p className="text-[12px] text-texto-2 mt-1">{i18next.t('ficha:VentanasMochila.entreY', { MIN_ITEM_QTY, MAX_ITEM_QTY })}</p>
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-between">
              <button onClick={() => setPickItem(null)} className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg">{i18next.t('ficha:VentanasMochila.cancelar')}</button>
              <button onClick={proceedToBuy} className="bg-acento hover:bg-acento-hover text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors">{i18next.t('ficha:VentanasMochila.continuar')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Compra: pokédollars a gastar */}
      {pickItem && showBuy && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo">
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-xs shadow-hoja overflow-hidden">
            <div className="px-5 py-4 border-b border-separador">
              <h4 className="font-bold text-texto text-sm">{i18next.t('ficha:VentanasMochila.pokedollarsAGastar')}</h4>
              <p className="text-xs text-texto-2 mt-0.5">{txt(pickItem, 'item_name')} · x{Math.max(1, Number(pickQty) || 1)}</p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-semibold text-texto-2 mb-1">
                {i18next.t('ficha:VentanasMochila.disponibles')}{' '} <span className="text-ok font-bold">{pokedollars.toLocaleString()} ₽</span>
              </p>
              <input type="number" min="0" step="1" value={buyAmount} autoFocus
                onChange={e => { setBuyAmount(e.target.value); setBuyMsg('') }}
                onKeyDown={e => { if (e.key === 'Enter' && !buying) handleBuy() }}
                placeholder={i18next.t('ficha:VentanasMochila.cantidadAGastar')}
                className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              {buyMsg && <p className="text-xs text-peligro font-medium mt-2">{buyMsg}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-between">
              <button onClick={() => { setShowBuy(false); setBuyMsg('') }} disabled={buying}
                className="text-sm text-texto-2 hover:text-texto px-3 py-2 rounded-lg disabled:opacity-40">{i18next.t('ficha:VentanasMochila.volver')}</button>
              <button onClick={handleBuy} disabled={buying}
                className="flex items-center gap-1.5 bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors">
                {buying && <PokeballSpinner size={14} />} {' '}{i18next.t('ficha:VentanasMochila.comprar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selector de armaduras (agregar) */}
      {showArmorPicker && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setSAP(false) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-3 border-b border-separador flex items-center justify-between shrink-0">
              <h3 className="font-bold text-texto">{i18next.t('ficha:VentanasMochila.agregarArmadura')}</h3>
              <button onClick={() => setSAP(false)} aria-label={i18next.t('ficha:VentanasMochila.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 pt-3 pb-2 shrink-0">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
                <input value={armorSearch} onChange={e => setAS(e.target.value)} placeholder={i18next.t('ficha:VentanasMochila.buscarArmadura')}
                  className="w-full pl-8 pr-3 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              </div>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {filteredCatalog.map(a => (
                <button key={a.armor_type_id} onClick={() => addArmor(a)}
                  className="w-full text-left border border-separador rounded-xl px-4 py-2.5 hover:border-tinte/40 hover:bg-tinte/10 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-texto text-sm">{a.armor_type_name}</span>
                    <span className="text-[10px] font-bold text-texto-2 uppercase">{a.armor_type_category}</span>
                  </div>
                  <p className="text-[12px] text-texto-2 mt-0.5">
                    {i18next.t('ficha:VentanasMochila.acBase', { armor_type_base_ac: a.armor_type_base_ac })}{a.armor_type_uses_dex_modifier === 1 && ` + DEX${a.armor_type_max_dex_modifier != null ? i18next.t('ficha:VentanasMochila.max', { armor_type_max_dex_modifier: a.armor_type_max_dex_modifier }) : ''}`}{a.armor_type_ac_bonus != null && ` + ${a.armor_type_ac_bonus}`}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Selector de armas (agregar) */}
      {showWeaponPicker && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setSWP(false) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-md max-h-[85vh] flex flex-col shadow-hoja overflow-hidden">
            <div className="px-5 py-3 border-b border-separador flex items-center justify-between shrink-0">
              <h3 className="font-bold text-texto">{i18next.t('ficha:VentanasMochila.agregarArma')}</h3>
              <button onClick={() => setSWP(false)} aria-label={i18next.t('ficha:VentanasMochila.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
            </div>
            <div className="px-4 pt-3 pb-2 shrink-0">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
                <input value={weaponSearch} onChange={e => setWS(e.target.value)} placeholder={i18next.t('ficha:VentanasMochila.buscarArma')}
                  className="w-full pl-8 pr-3 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              </div>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {weaponCatalog
                .filter(w => !weaponSearch || w.weapon_type_name?.toLowerCase().includes(weaponSearch.toLowerCase()))
                .map(w => (
                  <button key={w.weapon_type_id} onClick={() => addWeapon(w)}
                    className="w-full text-left border border-separador rounded-xl px-4 py-2.5 hover:border-tinte/40 hover:bg-tinte/10 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-texto text-sm">{w.weapon_type_name}</span>
                      <span className="text-[10px] font-bold text-texto-2 uppercase">{w.weapon_type_dnd_category}</span>
                    </div>
                    <p className="text-[12px] text-texto-2 mt-0.5">
                      {w.weapon_type_damage_dice} {w.weapon_type_damage_type}{w.weapon_type_hand_use && ` · ${w.weapon_type_hand_use}`}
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
