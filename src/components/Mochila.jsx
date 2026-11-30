import { useState, useEffect } from 'react'
import { X, Plus, Minus, Search, PackagePlus, Check } from 'lucide-react'
import { apiFetch } from '../api'
import PokeballSpinner from './PokeballSpinner'
import { Capsula } from './ui/Pagina'
import { textoSobreColor } from '../lib/partidaShared'
import { ITEM_TYPES, MAX_ITEM_QTY, MAX_POKEDOLLARS, MAX_POKEDOLLARS_TOTAL, clampQty, typeBg, typeLabel } from '../lib/mochila'
import VentanasMochila from './mochila/VentanasMochila'
import Billetera from './mochila/Billetera'

export default function Mochila({ personajeId, onClose }) {
  const [tab, setTab] = useState('equipo') // equipo | armaduras | armas

  // ── Equipo (items) ──
  const [items, setItems]       = useState([])
  const [loadingItems, setLI]   = useState(true)
  const [search, setSearch]     = useState('')
  const [typeFilter, setType]   = useState('')
  const [detailId, setDetailId] = useState(null)
  const [showPicker, setPicker] = useState(false)
  const [pickItem, setPickItem] = useState(null)
  const [pickQty, setPickQty]   = useState('1')

  // ── Compra (pokédollars) ──
  const [pokedollars, setPokedollars] = useState(0)
  const [showBuy, setShowBuy]   = useState(false)
  const [buyAmount, setBuyAmount] = useState('')
  const [buying, setBuying]     = useState(false)
  const [buyMsg, setBuyMsg]     = useState('')

  // ── Billetera (agregar pokédollars) ──
  const [addAmount, setAddAmount] = useState('')
  const [adding, setAdding]       = useState(false)
  const [addMsg, setAddMsg]       = useState('')
  const [removeAmount, setRemoveAmount] = useState('')
  const [removing, setRemoving]   = useState(false)
  const [removeMsg, setRemoveMsg] = useState('')
  const [noMoney, setNoMoney]     = useState(false) // popup "necesitas dinero"

  // ── Armaduras ──
  const [armor, setArmor]         = useState([])
  const [loadingArmor, setLA]     = useState(false)
  const [armorCatalog, setCatalog] = useState([])
  const [showArmorPicker, setSAP] = useState(false)
  const [armorSearch, setAS]      = useState('')

  // ── Armas ──
  const [weapons, setWeapons]       = useState([])
  const [loadingWeapons, setLW]     = useState(false)
  const [weaponCatalog, setWCat]    = useState([])
  const [showWeaponPicker, setSWP]  = useState(false)
  const [weaponSearch, setWS]       = useState('')
  const [weaponMsg, setWeaponMsg]   = useState('')

  const loadItems = () => {
    setLI(true)
    apiFetch(`/personaje/${personajeId}/equipo`).then(r => r.json())
      .then(d => setItems(Array.isArray(d) ? d : [])).catch(() => setItems([])).finally(() => setLI(false))
  }
  const loadArmor = () => {
    setLA(true)
    apiFetch(`/personaje/${personajeId}/armor`).then(r => r.json())
      .then(d => {
        const list = Array.isArray(d) ? d : []
        // Si no hay ninguna en uso, seleccionar automáticamente la armadura id 1
        const anyInUse = list.some(a => a.personaje_armor_in_use)
        const def = list.find(a => a.armor_type_id === 1)
        if (!anyInUse && def) {
          apiFetch(`/personaje/${personajeId}/armor/${def.id_personaje_armor}`, {
            method: 'PATCH', body: JSON.stringify({ in_use: true }),
          }).catch(() => {})
          setArmor(list.map(a => ({ ...a, personaje_armor_in_use: a.id_personaje_armor === def.id_personaje_armor })))
        } else {
          setArmor(list)
        }
      })
      .catch(() => setArmor([])).finally(() => setLA(false))
  }
  const loadWeapons = () => {
    setLW(true)
    apiFetch(`/personaje/${personajeId}/weapon`).then(r => r.json())
      .then(d => setWeapons(Array.isArray(d) ? d : [])).catch(() => setWeapons([])).finally(() => setLW(false))
  }
  const loadCharacter = () => {
    apiFetch(`/personaje/${personajeId}`).then(r => r.json())
      .then(d => setPokedollars(Number(d?.pokedollars_personaje) || 0)).catch(() => {})
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  useEffect(() => { loadItems(); loadCharacter() }, [personajeId])
  useEffect(() => {
    if (tab === 'armaduras') {
      loadArmor()
      if (armorCatalog.length === 0) {
        apiFetch('/armor-types?limit=200').then(r => r.json())
          .then(d => setCatalog(Array.isArray(d.data) ? d.data : [])).catch(() => {})
      }
    }
    if (tab === 'armas') {
      loadWeapons()
      if (weaponCatalog.length === 0) {
        apiFetch('/weapon-types?limit=500').then(r => r.json())
          .then(d => setWCat(Array.isArray(d.data) ? d.data : [])).catch(() => {})
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: corre al montar o solo con lo listado; añadir el resto lo repetiría en cada render
  }, [tab])

  // ── Acciones items ──
  const setCantidad = (idEq, nueva) => {
    const c = Math.min(MAX_ITEM_QTY, Math.max(0, nueva))
    setItems(prev => prev.map(it => it.id_personaje_equipo === idEq ? { ...it, cantidad: c } : it))
    apiFetch(`/personaje/${personajeId}/equipo/${idEq}`, { method: 'PATCH', body: JSON.stringify({ cantidad: c }) }).catch(() => {})
  }
  // Paso 1: tras elegir la cantidad, abre el popup de compra (pokédollars a gastar)
  const proceedToBuy = () => { setBuyMsg(''); setBuyAmount(''); setShowBuy(true) }

  // Paso 2: valida el saldo, descuenta los pokédollars y agrega el item a la mochila
  const handleBuy = async () => {
    const amount = Math.floor(Number(buyAmount))
    if (!Number.isFinite(amount) || amount < 0) { setBuyMsg('Ingresa un número válido'); return }
    if (pokedollars < amount) { setBuyMsg('No tienes suficientes pokédollars'); return }
    setBuying(true); setBuyMsg('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokedollars`, { method: 'PATCH', body: JSON.stringify({ cantidad: amount }) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        if (j.pokedollars != null) setPokedollars(j.pokedollars)
        setBuyMsg(j.error || 'No se pudo completar la compra')
        return
      }
      const j = await res.json()
      setPokedollars(Number(j.pokedollars) || 0)
      const cantidad = clampQty(pickQty)
      await apiFetch(`/personaje/${personajeId}/equipo`, { method: 'POST', body: JSON.stringify({ id_item: pickItem.item_id, cantidad }) })
      setShowBuy(false); setPickItem(null); setPicker(false); setPickQty('1'); setBuyAmount(''); loadItems()
    } catch {
      setBuyMsg('No se pudo completar la compra')
    } finally {
      setBuying(false)
    }
  }

  // Billetera: suma pokédollars al personaje. Tope por operación y tope de saldo total.
  const handleAddPokedollars = async () => {
    const amount = Math.floor(Number(addAmount))
    if (!Number.isFinite(amount) || amount <= 0) { setAddMsg('Ingresa una cantidad válida'); return }
    if (amount > MAX_POKEDOLLARS) { setAddMsg(`El máximo a agregar es ${MAX_POKEDOLLARS.toLocaleString()} ₽`); return }
    if (pokedollars + amount > MAX_POKEDOLLARS_TOTAL) {
      setAddMsg(`No puedes superar ${MAX_POKEDOLLARS_TOTAL.toLocaleString()} ₽ (puedes agregar ${(MAX_POKEDOLLARS_TOTAL - pokedollars).toLocaleString()} ₽)`)
      return
    }
    setAdding(true); setAddMsg('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokedollars/add`, { method: 'PATCH', body: JSON.stringify({ cantidad: amount }) })
      if (!res.ok) { const j = await res.json().catch(() => ({})); setAddMsg(j.error || 'No se pudo agregar'); return }
      const j = await res.json()
      setPokedollars(Number(j.pokedollars) || 0)
      setAddAmount('')
    } catch { setAddMsg('No se pudo agregar') } finally { setAdding(false) }
  }

  // Billetera: quita pokédollars (no se puede quitar más de lo que se tiene)
  const handleRemovePokedollars = async () => {
    const amount = Math.floor(Number(removeAmount))
    if (!Number.isFinite(amount) || amount <= 0) { setRemoveMsg('Ingresa una cantidad válida'); return }
    if (amount > pokedollars) { setNoMoney(true); return }
    setRemoving(true); setRemoveMsg('')
    try {
      const res = await apiFetch(`/personaje/${personajeId}/pokedollars`, { method: 'PATCH', body: JSON.stringify({ cantidad: amount }) })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        if (j.pokedollars != null) setPokedollars(j.pokedollars)
        setNoMoney(true); return
      }
      const j = await res.json()
      setPokedollars(Number(j.pokedollars) || 0)
      setRemoveAmount('')
    } catch { setRemoveMsg('No se pudo quitar') } finally { setRemoving(false) }
  }

  // ── Acciones armaduras ──
  // Siempre debe quedar una armadura en uso; al desmarcar la activa se cae a la id 1.
  const toggleInUse = (row) => {
    const turningOn = !row.personaje_armor_in_use
    let targetId = row.id_personaje_armor
    if (!turningOn) {
      const def = armor.find(a => a.armor_type_id === 1)
      targetId = def ? def.id_personaje_armor : null
    }
    if (targetId == null) {
      // No hay armadura por defecto: solo desmarcar
      setArmor(prev => prev.map(a => a.id_personaje_armor === row.id_personaje_armor ? { ...a, personaje_armor_in_use: false } : a))
      apiFetch(`/personaje/${personajeId}/armor/${row.id_personaje_armor}`, { method: 'PATCH', body: JSON.stringify({ in_use: false }) }).catch(() => {})
      return
    }
    setArmor(prev => prev.map(a => ({ ...a, personaje_armor_in_use: a.id_personaje_armor === targetId })))
    apiFetch(`/personaje/${personajeId}/armor/${targetId}`, { method: 'PATCH', body: JSON.stringify({ in_use: true }) }).catch(() => {})
  }
  const addArmor = async (a) => {
    try {
      await apiFetch(`/personaje/${personajeId}/armor`, { method: 'POST', body: JSON.stringify({ id_armor: a.armor_type_id }) })
      setSAP(false); setAS(''); loadArmor()
    } catch { /* noop */ }
  }

  // ── Acciones armas (la regla de cuántas en uso la valida el backend) ──
  const toggleWeaponInUse = async (row) => {
    const nuevo = !row.personaje_weapon_in_use
    try {
      const res = await apiFetch(`/personaje/${personajeId}/weapon/${row.id_personaje_weapon}`, {
        method: 'PATCH', body: JSON.stringify({ in_use: nuevo }),
      })
      const data = await res.json().catch(() => ({}))
      if (data && data.applied === false && data.reason === 'max') {
        setWeaponMsg('Ya tienes 2 armas de una mano en uso. Desequipa una primero.')
        setTimeout(() => setWeaponMsg(''), 4000)
      }
    } catch { /* noop */ }
    loadWeapons()
  }
  const addWeapon = async (w) => {
    try {
      await apiFetch(`/personaje/${personajeId}/weapon`, { method: 'POST', body: JSON.stringify({ id_weapon: w.weapon_type_id }) })
      setSWP(false); setWS(''); loadWeapons()
    } catch { /* noop */ }
  }

  const filteredItems = items.filter(it => {
    const ms = !search || it.item_name?.toLowerCase().includes(search.toLowerCase())
    const mt = !typeFilter || it.item_type === typeFilter
    return ms && mt
  })
  const filteredCatalog = armorCatalog.filter(a => !armorSearch || a.armor_type_name?.toLowerCase().includes(armorSearch.toLowerCase()))

  const TabBtn = ({ id, label }) => (
    <button onClick={() => setTab(id)}
      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
        tab === id ? 'bg-acento text-white' : 'bg-relleno text-texto-2 hover:bg-relleno-2'}`}>
      {label}
    </button>
  )

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-lg max-h-[88vh] flex flex-col shadow-hoja overflow-hidden">

        {/* Header con título y, debajo, las pestañas */}
        <div className="px-5 py-3 border-b border-separador shrink-0">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-texto">🎒 Mochila</h3>
            <button onClick={onClose} aria-label="Cerrar" className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto shrink-0 disabled:opacity-40"><X size={16} strokeWidth={2.4} /></button>
          </div>
          <div className="flex gap-1 mt-2 overflow-x-auto">
            {TabBtn({ id: 'equipo', label: 'Equipo' })}
            {TabBtn({ id: 'armaduras', label: 'Armaduras' })}
            {TabBtn({ id: 'armas', label: 'Armas' })}
            {TabBtn({ id: 'billetera', label: 'Billetera' })}
          </div>
        </div>

        {/* ── EQUIPO ── */}
        {tab === 'equipo' && (
          <>
            <div className="px-4 pt-3 pb-2 shrink-0 space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2" />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar ítem..."
                    className="w-full pl-8 pr-7 py-1.5 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                  {search && <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-texto-2"><X size={13} /></button>}
                </div>
                <button onClick={() => setPicker(true)}
                  className="flex items-center gap-1.5 bg-acento hover:bg-acento-hover text-white text-sm font-semibold px-3 py-1.5 rounded-xl transition-colors shrink-0">
                  <PackagePlus size={15} /> Agregar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pb-1">
                <Capsula activa={typeFilter === ''} onClick={() => setType('')}>Todos</Capsula>
                {ITEM_TYPES.map(t => (
                  <Capsula key={t.value} activa={typeFilter === t.value} onClick={() => setType(typeFilter === t.value ? '' : t.value)}
                    color={t.bg} colorTexto={textoSobreColor(t.bg)}>
                    {t.label}
                  </Capsula>
                ))}
              </div>
            </div>
            {loadingItems ? (
              <div className="flex items-center justify-center py-16 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> Cargando...</div>
            ) : filteredItems.length === 0 ? (
              <div className="py-16 text-center text-texto-2 text-sm">{items.length === 0 ? 'No hay items en la mochila.' : 'Sin resultados.'}</div>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-separador">
                {filteredItems.map(it => (
                  <div key={it.id_personaje_equipo} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-relleno">
                    <button onClick={() => setDetailId(it.id_item)} className="min-w-0 text-left group">
                      <p className="font-semibold text-texto text-sm truncate group-hover:text-tinte">{it.item_name}</p>
                      {it.item_type && (
                        <span className="inline-block mt-0.5 text-[12px] font-bold text-white rounded-full px-1.5 py-0.5" style={{ backgroundColor: typeBg(it.item_type) }}>{typeLabel(it.item_type)}</span>
                      )}
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {it.item_type === 'Event Item' ? (
                        // Los Event Item no permiten cambiar cantidades
                        <span className="w-7 text-center font-bold text-texto tabular-nums">{it.cantidad}</span>
                      ) : (
                        <>
                          <button onClick={() => setCantidad(it.id_personaje_equipo, it.cantidad - 1)} disabled={it.cantidad <= 0}
                            className="w-8 h-8 rounded-lg bg-relleno border border-separador text-texto hover:bg-relleno-2 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"><Minus size={15} /></button>
                          <span className="w-7 text-center font-bold text-texto tabular-nums">{it.cantidad}</span>
                          <button onClick={() => setCantidad(it.id_personaje_equipo, it.cantidad + 1)} disabled={it.cantidad >= MAX_ITEM_QTY}
                            className="w-8 h-8 rounded-lg bg-relleno border border-separador text-texto hover:bg-relleno-2 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"><Plus size={15} /></button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── ARMADURAS ── */}
        {tab === 'armaduras' && (
          <>
            <div className="px-4 pt-3 pb-2 shrink-0 flex justify-end">
              <button onClick={() => setSAP(true)}
                className="flex items-center gap-1.5 bg-acento hover:bg-acento-hover text-white text-sm font-semibold px-3 py-1.5 rounded-xl transition-colors">
                <PackagePlus size={15} /> Agregar armadura
              </button>
            </div>
            {loadingArmor ? (
              <div className="flex items-center justify-center py-16 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> Cargando...</div>
            ) : armor.length === 0 ? (
              <div className="py-16 text-center text-texto-2 text-sm">No hay armaduras.</div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className="grid grid-cols-[auto_1fr] gap-x-3 px-5 py-1.5 text-[10px] font-bold text-texto-2 uppercase">
                  <span>En uso</span><span>Armadura</span>
                </div>
                <div className="divide-y divide-separador">
                  {armor.map(a => (
                    <div key={a.id_personaje_armor} className="grid grid-cols-[auto_1fr] gap-x-3 items-center px-5 py-2.5">
                      <button onClick={() => toggleInUse(a)}
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                          a.personaje_armor_in_use ? 'bg-acento border-acento' : 'border-separador bg-superficie hover:border-tinte/60'}`}>
                        {a.personaje_armor_in_use && <Check size={13} className="text-white" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0">
                        <p className="font-semibold text-texto text-sm truncate">{a.armor_type_name}</p>
                        <p className="text-[12px] text-texto-2">
                          {a.armor_type_category} · AC base {a.armor_type_base_ac}
                          {a.armor_type_uses_dex_modifier === 1 && ` + DEX${a.armor_type_max_dex_modifier != null ? ` (máx +${a.armor_type_max_dex_modifier})` : ''}`}
                          {a.armor_type_ac_bonus != null && ` + ${a.armor_type_ac_bonus}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ── ARMAS ── */}
        {tab === 'armas' && (
          <>
            <div className="px-4 pt-3 pb-2 shrink-0 flex justify-end">
              <button onClick={() => setSWP(true)}
                className="flex items-center gap-1.5 bg-acento hover:bg-acento-hover text-white text-sm font-semibold px-3 py-1.5 rounded-xl transition-colors">
                <PackagePlus size={15} /> Agregar arma
              </button>
            </div>
            {weaponMsg && (
              <div className="mx-4 mb-2 shrink-0 text-xs font-medium text-peligro bg-peligro/10 border border-peligro/30 rounded-lg px-3 py-2">
                {weaponMsg}
              </div>
            )}
            {loadingWeapons ? (
              <div className="flex items-center justify-center py-16 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> Cargando...</div>
            ) : weapons.length === 0 ? (
              <div className="py-16 text-center text-texto-2 text-sm">No hay armas.</div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className="grid grid-cols-[auto_1fr] gap-x-3 px-5 py-1.5 text-[10px] font-bold text-texto-2 uppercase">
                  <span>En uso</span><span>Arma</span>
                </div>
                <div className="divide-y divide-separador">
                  {weapons.map(w => (
                    <div key={w.id_personaje_weapon} className="grid grid-cols-[auto_1fr] gap-x-3 items-center px-5 py-2.5">
                      <button onClick={() => toggleWeaponInUse(w)}
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                          w.personaje_weapon_in_use ? 'bg-acento border-acento' : 'border-separador bg-superficie hover:border-tinte/60'}`}>
                        {w.personaje_weapon_in_use && <Check size={13} className="text-white" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0">
                        <p className="font-semibold text-texto text-sm truncate">{w.weapon_type_name}</p>
                        <p className="text-[12px] text-texto-2">
                          {w.weapon_type_dnd_category} · {w.weapon_type_damage_dice} {w.weapon_type_damage_type}
                          {w.weapon_type_hand_use && ` · ${w.weapon_type_hand_use}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <Billetera addAmount={addAmount} addMsg={addMsg} adding={adding} handleAddPokedollars={handleAddPokedollars} handleRemovePokedollars={handleRemovePokedollars} personajeId={personajeId} pokedollars={pokedollars} removeAmount={removeAmount} removeMsg={removeMsg} removing={removing} setAddAmount={setAddAmount} setAddMsg={setAddMsg} setRemoveAmount={setRemoveAmount} setRemoveMsg={setRemoveMsg} tab={tab} />
      </div>

      <VentanasMochila addArmor={addArmor} addWeapon={addWeapon} armorSearch={armorSearch} buyAmount={buyAmount} buyMsg={buyMsg} buying={buying} detailId={detailId} filteredCatalog={filteredCatalog} handleBuy={handleBuy} noMoney={noMoney} pickItem={pickItem} pickQty={pickQty} pokedollars={pokedollars} proceedToBuy={proceedToBuy} setAS={setAS} setBuyAmount={setBuyAmount} setBuyMsg={setBuyMsg} setDetailId={setDetailId} setNoMoney={setNoMoney} setPickItem={setPickItem} setPickQty={setPickQty} setPicker={setPicker} setSAP={setSAP} setSWP={setSWP} setShowBuy={setShowBuy} setWS={setWS} showArmorPicker={showArmorPicker} showBuy={showBuy} showPicker={showPicker} showWeaponPicker={showWeaponPicker} weaponCatalog={weaponCatalog} weaponSearch={weaponSearch} />
    </div>
  )
}
