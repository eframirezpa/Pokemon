// Pestaña Billetera de la mochila: saldo y agregar o quitar pokédollars.
// Salió de Mochila.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { Plus, Minus, Wallet, CreditCard, Coins, Banknote, DollarSign } from 'lucide-react'
import i18next from 'i18next'
import PokeballSpinner from '../PokeballSpinner'
import { MAX_POKEDOLLARS } from '../../lib/mochila'

export default function Billetera({ addAmount, addMsg, adding, handleAddPokedollars, handleRemovePokedollars, personajeId, pokedollars, removeAmount, removeMsg, removing, setAddAmount, setAddMsg, setRemoveAmount, setRemoveMsg, tab }) {
  return (
    <>
      {/* ── BILLETERA ── */}
      {tab === 'billetera' && (
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Tarjeta con el saldo + decorativos */}
          <div className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
            style={{ background: 'linear-gradient(135deg, #ef4444 0%, #991b1b 60%, #450a0a 100%)' }}>
            <Coins size={130} className="absolute -right-5 -bottom-6 opacity-15" />
            <DollarSign size={90} className="absolute right-16 -top-6 opacity-10" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest opacity-80">{i18next.t('ficha:Billetera.billetera')}</span>
                <Wallet size={20} className="opacity-90" />
              </div>
              {/* chip de tarjeta */}
              <div className="w-11 h-8 rounded-md mt-4 mb-3 bg-gradient-to-br from-yellow-200 to-yellow-400 shadow-inner" />
              <p className="text-[11px] font-semibold uppercase tracking-widest opacity-70">{i18next.t('ficha:Billetera.pokedollarsDisponibles')}</p>
              <p className="text-4xl font-black tabular-nums leading-tight mt-0.5">{pokedollars.toLocaleString()} <span className="text-xl">₽</span></p>
              <div className="flex items-center justify-between mt-4 text-[12px] opacity-80">
                <span className="tracking-widest">•••• •••• •••• {String(personajeId ?? 0).padStart(4, '0').slice(-4)}</span>
                <CreditCard size={18} />
              </div>
            </div>
          </div>

          {/* Agregar pokédollars */}
          <div>
            <label className="block text-xs font-semibold text-texto-2 mb-1">{i18next.t('ficha:Billetera.pokedollarsAAgregar')}</label>
            <div className="flex gap-2">
              <input type="number" min="1" max={MAX_POKEDOLLARS} step="1" value={addAmount}
                onChange={e => { setAddAmount(e.target.value); setAddMsg('') }}
                onKeyDown={e => { if (e.key === 'Enter' && !adding) handleAddPokedollars() }}
                placeholder={i18next.t('ficha:Billetera.cantidad')}
                className="flex-1 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              <button onClick={handleAddPokedollars} disabled={adding}
                className="flex items-center gap-1.5 bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors shrink-0">
                {adding ? <PokeballSpinner size={15} /> : <Plus size={15} />} {' '}{i18next.t('ficha:Billetera.agregar')}
              </button>
            </div>
            {addMsg && <p className="text-xs text-peligro font-medium mt-2">{addMsg}</p>}
          </div>

          {/* Quitar pokédollars */}
          <div>
            <label className="block text-xs font-semibold text-texto-2 mb-1">{i18next.t('ficha:Billetera.pokedollarsAQuitar')}</label>
            <div className="flex gap-2">
              <input type="number" min="1" step="1" value={removeAmount}
                onChange={e => { setRemoveAmount(e.target.value); setRemoveMsg('') }}
                onKeyDown={e => { if (e.key === 'Enter' && !removing) handleRemovePokedollars() }}
                placeholder={i18next.t('ficha:Billetera.cantidad')}
                className="flex-1 px-3 py-2 text-sm text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              <button onClick={handleRemovePokedollars} disabled={removing}
                className="flex items-center gap-1.5 bg-elevada hover:bg-relleno disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors shrink-0">
                {removing ? <PokeballSpinner size={15} /> : <Minus size={15} />} {' '}{i18next.t('ficha:Billetera.quitar')}
              </button>
            </div>
            {removeMsg && <p className="text-xs text-peligro font-medium mt-2">{removeMsg}</p>}
          </div>

          {/* Decorativos */}
          <div className="flex items-center justify-center gap-5 text-texto pt-3">
            <Coins size={30} />
            <Banknote size={30} />
            <CreditCard size={30} />
            <DollarSign size={30} />
          </div>
        </div>
      )}
    </>
  )
}
