import { useEffect, useRef, useState } from 'react'
import i18next from 'i18next'
import { ChevronDown, Minus, Plus, X } from 'lucide-react'
import { apiFetch } from '../../api'
import { TONE } from '../../lib/partidaShared'

/* Panel de eventos del master — toggle protegido por contraseña */
const EVENT_PASSWORD = 'ravecalvitomaster'
const EVENTOS = [
  { label: 'Fire',   url: '/evento0/fire.png' },
  { label: 'Forest', url: '/evento0/forest.png' },
  { label: 'Frost',  url: '/evento0/frost.png' },
]

export function EventosPanel({ onBackground, partidaId, onUnlock, counterCfg, counters, onCounter, onLuchar, onLimpiar, presentes = [], onPremiar, onHit, onHeal }) {
  const [open, setOpen] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [asking, setAsking] = useState(false)
  const [pwd, setPwd] = useState('')
  const [err, setErr] = useState(false)
  const [chars, setChars] = useState([])          // personajes de la partida
  const [selected, setSelected] = useState([])    // personajes elegidos (máx 2)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [prizeChar, setPrizeChar] = useState(null)     // personaje a premiar (uno)
  const [prizePickerOpen, setPrizePickerOpen] = useState(false)

  // Sonido de ambiente del evento (solo en el dispositivo del master, en loop)
  const audioRef = useRef(null)
  const stopSound = () => { if (audioRef.current) { audioRef.current.pause(); audioRef.current = null } }
  const playLoop = (src) => {
    stopSound()
    const a = new Audio(src)
    a.loop = true
    a.play().catch(() => {})
    audioRef.current = a
  }
  useEffect(() => () => stopSound(), [])
  const handleEvento = (ev) => {
    onBackground(ev.url)
    if (ev.label === 'Fire') playLoop('/evento0/fuego.mp3')
    else if (ev.label === 'Frost') playLoop('/evento0/nieve.mp3')
    else if (ev.label === 'Forest') stopSound()
  }

  const toggle = () => {
    if (open) { setOpen(false); return }
    if (unlocked) { setOpen(true); return }
    setAsking(true); setErr(false); setPwd('')
  }
  const submit = () => {
    if (pwd === EVENT_PASSWORD) {
      setUnlocked(true); setOpen(true); setAsking(false); setPwd(''); setErr(false)
      onUnlock?.()
    } else { setErr(true) }
  }

  useEffect(() => {
    if (!unlocked || !partidaId) return
    apiFetch(`/personaje/party?id_partida=${partidaId}`)
      .then(r => r.json())
      .then(d => setChars(Array.isArray(d) ? d : []))
      .catch(() => {})
  }, [unlocked, partidaId])

  const addChar = (c) => {
    setSelected(prev => (prev.length >= 2 || prev.some(x => x.id_personaje === c.id_personaje)) ? prev : [...prev, c])
    setPickerOpen(false)
  }
  const removeChar = (id) => setSelected(prev => prev.filter(c => c.id_personaje !== id))
  // Personajes activos y conectados a la partida (para luchar y premiar)
  const conectados = chars.filter(c => presentes.some(p => String(p.personaje_id) === String(c.id_personaje)))
  const disponibles = conectados.filter(c => !selected.some(s => s.id_personaje === c.id_personaje))

  return (
    <div className="shrink-0 px-4 pt-3">
      <button onClick={toggle}
        className="w-full min-h-10 flex items-center justify-between gap-1.5 px-3 py-2 bg-superficie hover:bg-relleno-2
                   border border-separador text-texto text-xs font-semibold rounded-xl transition-colors">
        <span>{i18next.t('sala:EventosPanel.eventos')}</span>
        <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {asking && !unlocked && (
        <div className="mt-2 bg-superficie border border-separador rounded-xl p-3">
          <p className="text-[12px] font-bold text-texto-2 uppercase tracking-widest mb-2">{i18next.t('sala:EventosPanel.contrasena')}</p>
          <div className="flex items-center gap-2">
            <input type="password" value={pwd} autoFocus
              onChange={e => { setPwd(e.target.value); setErr(false) }}
              onKeyDown={e => { if (e.key === 'Enter') submit() }}
              placeholder={i18next.t('sala:EventosPanel.contrasena')}
              className="flex-1 bg-elevada text-white text-sm rounded-lg px-3 py-2 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/50" />
            <button onClick={submit} className="bg-ok hover:brightness-110 text-white text-xs font-semibold px-3 py-2 rounded-lg shrink-0">{i18next.t('sala:EventosPanel.entrar')}</button>
          </div>
          {err && <p className="text-[12px] text-tinte mt-1">{i18next.t('sala:EventosPanel.contrasenaIncorrecta')}</p>}
        </div>
      )}

      {open && unlocked && (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {EVENTOS.map(ev => (
              <button key={ev.url} onClick={() => handleEvento(ev)}
                className="py-2 bg-elevada hover:bg-acento-hover border border-separador text-texto text-xs font-semibold rounded-xl transition-colors">
                {ev.label}
              </button>
            ))}
          </div>

          {/* Contadores del evento (fire/frost) — solo master */}
          {counterCfg && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {['up', 'down'].map(k => {
                const cfg = counterCfg[k]; const t = TONE[cfg.tone]
                return (
                  <div key={k} className={`flex items-center justify-between gap-1 border rounded-xl px-2 py-1.5 ${t.box}`}>
                    <button onClick={() => onCounter(k, -1)} className={`w-7 h-7 shrink-0 rounded-lg text-white flex items-center justify-center ${t.btn}`}><Minus size={14} /></button>
                    <div className="text-center leading-none min-w-0">
                      <p className={`text-[12px] font-black uppercase whitespace-nowrap ${t.text}`}>{cfg.label}</p>
                      <p className={`text-lg font-black ${t.text}`}>{counters[k]}</p>
                    </div>
                    <button onClick={() => onCounter(k, 1)} className={`w-7 h-7 shrink-0 rounded-lg text-white flex items-center justify-center ${t.btn}`}><Plus size={14} /></button>
                  </div>
                )
              })}
            </div>
          )}

          {/* Personajes para luchar (máx. 2) */}
          <div className="mt-3">
            <p className="text-[12px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:EventosPanel.personajes')}</p>
            <div className="flex items-center gap-2 flex-wrap">
              {selected.map(c => (
                <span key={c.id_personaje} className="flex items-center gap-1 bg-elevada border border-separador rounded-lg px-2 py-1 text-xs text-texto">
                  {c.nombre_personaje || i18next.t('sala:EventosPanel.sinNombre')}
                  <button onClick={() => removeChar(c.id_personaje)} className="text-texto-2 hover:text-tinte" title={i18next.t('sala:EventosPanel.quitar')}><X size={12} /></button>
                </span>
              ))}

              {selected.length < 2 && (
                <div className="relative">
                  <button onClick={() => setPickerOpen(o => !o)}
                    className="flex items-center gap-1 bg-superficie hover:bg-relleno-2 border border-separador rounded-lg px-2 py-1 text-xs text-texto">
                    <Plus size={12} /> {' '}{i18next.t('sala:EventosPanel.personaje')}
                  </button>
                  {pickerOpen && (
                    <div className="absolute z-20 mt-1 w-48 max-h-56 overflow-y-auto bg-superficie border border-separador rounded-lg shadow-xl">
                      {disponibles.length === 0 ? (
                        <p className="text-[12px] text-texto-2 px-3 py-2 italic">{i18next.t('sala:EventosPanel.sinPersonajes')}</p>
                      ) : disponibles.map(c => (
                        <button key={c.id_personaje} onClick={() => addChar(c)}
                          className="w-full text-left px-3 py-2 text-xs text-texto hover:bg-relleno-2 border-b border-gray-700/50 last:border-0">
                          {c.nombre_personaje || i18next.t('sala:EventosPanel.sinNombre')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => { if (selected.length > 0) onLuchar?.(selected) }}
                  disabled={selected.length === 0}
                  className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                  {i18next.t('sala:EventosPanel.luchar')}
                </button>
                <button
                  onClick={() => { setSelected([]); onLimpiar?.() }}
                  className="bg-elevada hover:bg-relleno-2 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                  {i18next.t('sala:EventosPanel.limpiar')}
                </button>
              </div>
            </div>

            {/* Hit / Heal — resta / suma 1 HP a los que están en combate */}
            <div className="mt-2 flex items-center gap-2">
              <button
                onClick={() => onHit?.()}
                className="bg-acento hover:bg-acento-hover text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                {i18next.t('sala:EventosPanel.hit')}
              </button>
              <button
                onClick={() => onHeal?.()}
                className="bg-ok hover:brightness-110 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                {i18next.t('sala:EventosPanel.heal')}
              </button>
            </div>
          </div>

          {/* Premios — entregar item a un personaje (uno) */}
          <div className="mt-3 border-t border-separador pt-3">
            <p className="text-[12px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">{i18next.t('sala:EventosPanel.premios')}</p>
            <div className="flex items-center gap-2 flex-wrap">
              {prizeChar ? (
                <span className="flex items-center gap-1 bg-elevada border border-separador rounded-lg px-2 py-1 text-xs text-texto">
                  {prizeChar.nombre_personaje || i18next.t('sala:EventosPanel.sinNombre')}
                  <button onClick={() => setPrizeChar(null)} className="text-texto-2 hover:text-tinte" title={i18next.t('sala:EventosPanel.quitar')}><X size={12} /></button>
                </span>
              ) : (
                <div className="relative">
                  <button onClick={() => setPrizePickerOpen(o => !o)}
                    className="flex items-center gap-1 bg-superficie hover:bg-relleno-2 border border-separador rounded-lg px-2 py-1 text-xs text-texto">
                    <Plus size={12} /> {' '}{i18next.t('sala:EventosPanel.personaje')}
                  </button>
                  {prizePickerOpen && (
                    <div className="absolute z-20 mt-1 w-48 max-h-56 overflow-y-auto bg-superficie border border-separador rounded-lg shadow-xl">
                      {conectados.length === 0 ? (
                        <p className="text-[12px] text-texto-2 px-3 py-2 italic">{i18next.t('sala:EventosPanel.sinPersonajesConectados')}</p>
                      ) : conectados.map(c => (
                        <button key={c.id_personaje} onClick={() => { setPrizeChar(c); setPrizePickerOpen(false) }}
                          className="w-full text-left px-3 py-2 text-xs text-texto hover:bg-relleno-2 border-b border-gray-700/50 last:border-0">
                          {c.nombre_personaje || i18next.t('sala:EventosPanel.sinNombre')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="ml-auto">
                <button
                  onClick={() => { if (prizeChar) { onPremiar?.(prizeChar); setPrizeChar(null) } }}
                  disabled={!prizeChar}
                  className="bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                  {i18next.t('sala:EventosPanel.premiar')}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
