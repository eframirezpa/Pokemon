import { useState, useEffect } from 'react'
import i18next from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import { X, Check, Shuffle, ChevronRight, ArrowLeft } from 'lucide-react'
import { apiFetch } from '../api'
import PokeballSpinner from './PokeballSpinner'
import EditorFichaNpc from './masterNpc/EditorFichaNpc'
import FichaNpcVista from './masterNpc/FichaNpcVista'
import { cuerpoDeFicha, fichaDeDetalle, fichaDeSugerencia, vidaDeFeats } from '../lib/npcFicha'

const CARAS = 20   // face1.png … face20.png
const CARAS_LISTA = Array.from({ length: CARAS }, (_, i) => `face${i + 1}.png`)

const urlCara = (archivo) => `/avatars/${archivo}`

/* Rejilla de caras: la misma idea que el selector de avatar del jugador, pero
   sobre los archivos y no sobre la tabla avatar, que solo tiene 14 de las 20. */
function SelectorCara({ actual, onPick, onClose }) {
  const { t } = useTranslation(['wizard', 'comun'])
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden">
        <div className="px-5 py-4 border-b border-separador flex items-center justify-between">
          <h3 className="font-bold text-texto">{t('npc.eligeCara')}</h3>
          <button onClick={onClose} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto"><X size={18} /></button>
        </div>
        <div className="px-5 py-4 grid grid-cols-5 gap-2 max-h-[60vh] overflow-y-auto">
          {CARAS_LISTA.map(cara => (
            <button key={cara} onClick={() => { onPick(cara); onClose() }}
              className={`rounded-xl overflow-hidden border-2 transition-colors ${
                cara === actual ? 'border-acento ring-2 ring-tinte/40' : 'border-transparent hover:border-separador'}`}>
              <img src={urlCara(cara)} alt={cara} className="w-full aspect-square object-cover bg-relleno"
                onError={e => { e.currentTarget.style.opacity = '0.2' }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Alta, edición y clonado de un NPC del máster.
 *
 * Al crear: primero el tipo (una plantilla de npc_monster), después el nivel
 * -solo los del rango de ese tipo-, y con eso el servidor propone la ficha: la
 * vida tirada con la fórmula del tipo, los datos de la plantilla, un nombre y
 * una cara al azar. Todo se puede editar menos el tipo y el nivel, y antes de
 * guardar se revisa la ficha completa (paso de confirmación).
 *
 * Editar y clonar parten del NPC existente y van directo a la edición.
 */
export default function MasterNpcWizard({ mode = 'create', sourceId = null, onClose, onSaved }) {
  const { t } = useTranslation(['wizard', 'comun'])
  const editando = mode === 'edit'
  const [paso, setPaso] = useState(mode === 'create' ? 'tipo' : 'editar')   // tipo · nivel · editar · confirmar
  const [cargando, setCargando] = useState(mode !== 'create')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [eligiendoCara, setEligiendoCara] = useState(false)

  const [tipos, setTipos] = useState(null)
  const [skillsList, setSkillsList] = useState([])
  const [tipo, setTipo] = useState(null)        // fila de /master/npc/tipos
  const [monster, setMonster] = useState(null)  // la plantilla completa
  const [apodo, setApodo]   = useState('')
  const [avatar, setAvatar] = useState('face1.png')
  const [notas, setNotas]   = useState('')
  const [ficha, setFicha]   = useState(null)
  const [hpRango, setHpRango] = useState(null)

  useEffect(() => {
    apiFetch('/skills').then(r => r.json()).then(d => setSkillsList(Array.isArray(d) ? d : (d.data ?? []))).catch(() => {})
    if (mode === 'create') {
      apiFetch('/master/npc/tipos').then(r => r.json()).then(d => setTipos(Array.isArray(d) ? d : [])).catch(() => setTipos([]))
    }
  }, [mode])

  // Editar / clonar: se parte del NPC existente
  useEffect(() => {
    if (mode === 'create' || !sourceId) return
    apiFetch(`/master/npc/${sourceId}`).then(r => r.json())
      .then(d => {
        if (!d || !d.id_master_npc) { setError(i18next.t('wizard:npc.errorCargar')); return }
        setMonster(d.monster)
        setTipo({ npc_monster_id: d.id_npc_monster, npc_monster_name: d.monster?.npc_monster_name, npc_monster_hit_points: d.monster?.npc_monster_hit_points })
        setApodo((d.master_npc_apodo || '') + (mode === 'clone' ? i18next.t('wizard:npc.sufijoClon') : ''))
        setAvatar(d.master_npc_avatar || 'face1.png')
        setNotas(d.master_npc_notas || '')
        setFicha(fichaDeDetalle(d))
      })
      .catch(() => setError(i18next.t('wizard:npc.errorCargar')))
      .finally(() => setCargando(false))
  }, [mode, sourceId])

  // Tipo y nivel elegidos → el servidor propone la ficha
  const elegirNivel = async (nivel) => {
    setCargando(true); setError('')
    try {
      const res = await apiFetch(`/master/npc/sugerencia?id_npc_monster=${tipo.npc_monster_id}&level=${nivel}`)
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || t('npc.errorFicha'))
      setMonster(d.monster)
      setApodo(d.apodo || '')
      setAvatar(d.avatar || 'face1.png')
      // Las habilidades salen del catálogo: si aún no llegó, se pide aquí
      let catalogo = skillsList
      if (!catalogo.length) {
        catalogo = await apiFetch('/skills').then(r => r.json()).then(x => (Array.isArray(x) ? x : (x.data ?? []))).catch(() => [])
        setSkillsList(catalogo)
      }
      setFicha(fichaDeSugerencia(d, catalogo))
      setHpRango(d.hp_rango || null)
      setPaso('editar')
    } catch (e) {
      setError(e.message || t('npc.errorFicha'))
    } finally {
      setCargando(false)
    }
  }

  // Otro apodo al azar sin tocar el resto
  const otroApodo = async () => {
    try {
      const d = await apiFetch('/master/npc/sugerencia').then(r => r.json())
      if (d.apodo) setApodo(d.apodo)
    } catch { /* se queda el que estaba */ }
  }

  // Otra tirada de vida con la fórmula del tipo (más lo que sumen sus feats)
  const retirarVida = async () => {
    try {
      const d = await apiFetch(`/master/npc/sugerencia?id_npc_monster=${tipo.npc_monster_id}&level=${ficha.nivel}`).then(r => r.json())
      if (d.hp != null) {
        setFicha(f => ({ ...f, hp: Number(d.hp) + vidaDeFeats(f.feats, f.nivel) }))
        setHpRango(d.hp_rango || null)
      }
    } catch { /* se queda la que estaba */ }
  }

  const numeroValido = (v) => v !== '' && v !== '-' && Number.isFinite(Number(v))
  const valido = !!ficha && apodo.trim() !== ''
    && ['hp', 'ac', 'prof', 'initiative', 'speed'].every(k => numeroValido(ficha[k]))
    && Number(ficha.hp) >= 0
    && Object.values(ficha.stats).every(v => numeroValido(v) && Number(v) >= 1)

  const guardar = async () => {
    if (!valido || guardando) return
    setGuardando(true); setError('')
    try {
      const cuerpo = { ...cuerpoDeFicha(ficha), apodo: apodo.trim(), avatar, notas: notas.trim(),
        id_npc_monster: tipo.npc_monster_id, level: ficha.nivel }
      const res = editando
        ? await apiFetch(`/master/npc/${sourceId}`, { method: 'PATCH', body: JSON.stringify(cuerpo) })
        : await apiFetch('/master/npc', { method: 'POST', body: JSON.stringify(cuerpo) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || t('npc.errorGuardar'))
      onSaved?.(d)
    } catch (e) {
      setError(e.message || t('npc.errorGuardar'))
    } finally {
      setGuardando(false)
    }
  }

  const titulo = t(`npc.titulos.${paso === 'tipo' || paso === 'nivel' || paso === 'confirmar' ? paso
    : editando ? 'editar' : mode === 'clone' ? 'clonar' : 'nuevo'}`)
  const ancho = paso === 'tipo' || paso === 'nivel' ? 'max-w-sm' : 'max-w-xl'
  // Atrás: solo dentro del asistente (al editar no hay tipo ni nivel que cambiar)
  const atras = paso === 'nivel' ? () => { setError(''); setPaso('tipo') }
    : paso === 'confirmar' ? () => { setError(''); setPaso('editar') }
    : paso === 'editar' && mode === 'create' ? () => { setError(''); setPaso('nivel') }
    : null
  const niveles = tipo && paso === 'nivel'
    ? Array.from({ length: tipo.nivel_max - tipo.nivel_min + 1 }, (_, i) => tipo.nivel_min + i) : []

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
      onClick={e => { if (e.target === e.currentTarget && !guardando) onClose() }}>
      <div className={`bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full ${ancho} flex flex-col shadow-hoja overflow-hidden max-h-[90vh]`}>
        <div className="px-5 py-4 border-b border-separador flex items-center gap-2 shrink-0">
          {atras && (
            <button onClick={atras} disabled={guardando} title={t('atras')} className="text-texto-2 hover:text-texto disabled:opacity-40 -ml-1">
              <ArrowLeft size={18} />
            </button>
          )}
          <h3 className="flex-1 min-w-0 font-bold text-texto truncate">{titulo}</h3>
          <button onClick={onClose} disabled={guardando} aria-label={t('comun:acciones.cerrar')} className="text-texto-2 hover:text-texto disabled:opacity-40"><X size={18} /></button>
        </div>

        {cargando ? (
          <div className="flex items-center justify-center py-16 text-texto-2">
            <PokeballSpinner size={18} className="mr-2" /> {t('dm.cargando')}
          </div>
        ) : paso === 'tipo' ? (
          /* ── Paso 1: qué tipo de NPC ── */
          <div className="px-5 py-4 space-y-2 overflow-y-auto">
            <p className="text-xs text-texto-2">{t('npc.ayudaTipo')}</p>
            {tipos == null ? (
              <div className="flex items-center justify-center py-10 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> {t('dm.cargando')}</div>
            ) : tipos.length === 0 ? (
              <p className="text-sm text-texto-2 italic py-6 text-center">{t('npc.sinTipos')}</p>
            ) : tipos.map(tp => (
              <button key={tp.npc_monster_id} onClick={() => { setTipo(tp); setError(''); setPaso('nivel') }}
                className="w-full flex items-center gap-3 bg-superficie border border-separador hover:border-tinte/50 hover:bg-tinte/10 rounded-xl px-3 py-2.5 text-left transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-texto truncate">{tp.npc_monster_name}</p>
                  <p className="text-xs text-texto-2 truncate">
                    {t('npc.resumenTipo', { tipo: tp.npc_monster_creature_type, sr: tp.npc_monster_sr, ac: tp.npc_monster_armor_class, vida: tp.npc_monster_hit_points })}
                  </p>
                </div>
                <ChevronRight size={16} className="text-texto-2 shrink-0" />
              </button>
            ))}
            {error && <p className="text-xs text-peligro font-medium">{error}</p>}
          </div>
        ) : paso === 'nivel' ? (
          /* ── Paso 2: el nivel, solo dentro del rango del tipo ── */
          <div className="px-5 py-4 space-y-3 overflow-y-auto">
            <p className="text-sm text-texto"><Trans t={t} i18nKey="npc.rangoNiveles" values={{ nombre: tipo.npc_monster_name, min: tipo.nivel_min, max: tipo.nivel_max }} components={{ 1: <span className="font-bold" /> }} /></p>
            <p className="text-xs text-texto-2">{t('npc.ayudaNivel', { formula: tipo.npc_monster_hit_points })}</p>
            <div className="grid grid-cols-4 gap-2">
              {niveles.map(n => (
                <button key={n} onClick={() => elegirNivel(n)}
                  className="h-11 rounded-xl border border-separador bg-superficie hover:border-tinte/50 hover:bg-tinte/10 text-sm font-bold text-texto transition-colors">
                  {n}
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-peligro font-medium">{error}</p>}
          </div>
        ) : !ficha ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-peligro font-medium">{error || t('npc.errorCargar')}</p>
          </div>
        ) : paso === 'confirmar' ? (
          /* ── Paso final: revisar la ficha completa antes de guardar ── */
          <>
            <div className="px-5 py-4 overflow-y-auto">
              <p className="text-xs text-texto-2 mb-3">{t('npc.revisaFicha')}</p>
              <FichaNpcVista nombre={apodo.trim()} avatar={avatar} monster={monster} ficha={ficha} notas={notas.trim()} />
              {error && <p className="text-xs text-peligro font-medium mt-3">{error}</p>}
            </div>
            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={atras} disabled={guardando}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg disabled:opacity-40">{t('npc.seguirEditando')}</button>
              <button onClick={guardar} disabled={!valido || guardando}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {guardando ? <PokeballSpinner size={15} /> : <Check size={15} />} {editando ? t('npc.guardarCambios') : t('npc.confirmarCrear')}
              </button>
            </div>
          </>
        ) : (
          /* ── Edición de la ficha ── */
          <>
            <div className="px-5 py-4 space-y-4 overflow-y-auto">
              {/* Cara: se pulsa para cambiarla, como el avatar del jugador */}
              <div className="flex items-center gap-3">
                <button onClick={() => setEligiendoCara(true)} title={t('npc.cambiarCara')}
                  className="shrink-0 rounded-2xl overflow-hidden border-2 border-separador hover:border-tinte/60 transition-colors">
                  <img src={urlCara(avatar)} alt={t('npc.avatarAlt')} className="w-20 h-20 object-cover bg-relleno"
                    onError={e => { e.currentTarget.style.opacity = '0.2' }} />
                </button>
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-bold text-texto-2 mb-1">{t('npc.nombre')}</label>
                  <div className="flex items-center gap-2">
                    <input value={apodo} onChange={e => setApodo(e.target.value)} maxLength={60}
                      className="flex-1 min-w-0 px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                    <button onClick={otroApodo} title={t('npc.otroNombre')}
                      className="shrink-0 p-2 rounded-xl border border-separador text-texto-2 hover:text-tinte hover:border-tinte/40 transition-colors">
                      <Shuffle size={16} />
                    </button>
                  </div>
                  {/* Ni el tipo ni el nivel se editan: la ficha salió de ellos */}
                  <p className="text-xs text-texto-2 mt-1.5 truncate">
                    <span className="font-bold text-texto">{tipo?.npc_monster_name}</span> · {t('npc.nivel')} <span className="font-bold text-texto">{ficha.nivel}</span>
                  </p>
                </div>
              </div>

              <EditorFichaNpc ficha={ficha} setFicha={setFicha} skillsList={skillsList}
                hpRango={hpRango} hpFormula={tipo?.npc_monster_hit_points} onRetirarVida={tipo ? retirarVida : null} />

              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5">{t('npc.notasDm')}</label>
                <textarea value={notas} onChange={e => setNotas(e.target.value)} maxLength={2000} rows={2}
                  placeholder={t('npc.notasEjemplo')}
                  className="w-full px-3 py-2 text-sm text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
              </div>

              {error && <p className="text-xs text-peligro font-medium">{error}</p>}
            </div>

            <div className="px-5 py-3 border-t border-separador flex items-center justify-end gap-2 shrink-0">
              <button onClick={onClose}
                className="text-sm font-semibold text-texto-2 hover:text-texto px-3 py-1.5 rounded-lg">{t('comun:acciones.cancelar')}</button>
              <button onClick={() => { setError(''); setPaso('confirmar') }} disabled={!valido}
                className="flex items-center gap-1.5 text-sm font-bold text-white bg-acento hover:bg-acento-hover disabled:opacity-40 px-4 py-1.5 rounded-lg transition-colors">
                {t('npc.revisar')} <ChevronRight size={15} />
              </button>
            </div>
          </>
        )}
      </div>

      {eligiendoCara && (
        <SelectorCara actual={avatar} onPick={setAvatar} onClose={() => setEligiendoCara(false)} />
      )}
    </div>
  )
}
