// Lo editable de la ficha de un NPC del DM: números de combate, las seis
// características con su salvación, las habilidades y los feats.
//
// Trabaja sobre la forma común de lib/npcFicha.js. Los feats no cambian lo
// guardado en stats y habilidades: su efecto se pinta encima (en morado), y al
// quitarlos desaparece solo. La vida sí se ajusta al agregar o quitar un feat
// que la sube, porque la vida guardada ya es la máxima final.
import { Dices, Shield } from 'lucide-react'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import MasterPokemonFeats from '../MasterPokemonFeats'
import { STATS, TOPE_STAT, fichaEfectiva, signo, vidaDeFeats } from '../../lib/npcFicha'

const CAJA = 'w-full px-2 py-1.5 text-sm font-bold text-center text-texto border border-separador rounded-xl bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50'
const ETIQUETA = 'block text-xs font-bold text-texto-2 mb-1'
const SECCION = 'block text-xs font-black uppercase tracking-widest text-texto-2 mb-1.5'

// Deja escribir (también vaciar el campo) y guarda el número cuando lo hay
const soloNumero = (txt, negativo = false) => {
  const limpio = String(txt).replace(negativo ? /[^0-9-]/g : /[^0-9]/g, '')
  return limpio === '' || limpio === '-' ? limpio : Number(limpio)
}

function Numero({ etiqueta, valor, onChange, negativo = false, sufijo = null, children = null }) {
  return (
    <div>
      <label className={ETIQUETA}>{etiqueta}</label>
      <div className="flex items-center gap-1.5">
        <input inputMode="numeric" value={valor} onChange={e => onChange(soloNumero(e.target.value, negativo))} className={CAJA} />
        {sufijo && <span className="text-xs text-texto-2 shrink-0">{sufijo}</span>}
        {children}
      </div>
    </div>
  )
}

export default function EditorFichaNpc({ ficha, setFicha, skillsList, hpRango = null, hpFormula = null, onRetirarVida = null }) {
  const { t } = useTranslation('wizard')
  const ef = fichaEfectiva(ficha)
  const campo = (k) => (v) => setFicha(f => ({ ...f, [k]: v }))
  const setStat = (k, v) => setFicha(f => ({ ...f, stats: { ...f.stats, [k]: v === '' ? '' : Math.min(TOPE_STAT, Number(v) || 0) } }))
  const alternarSave = (k) => setFicha(f => ({ ...f, saves: { ...f.saves, [k]: !f.saves?.[k] } }))
  const cambiarSkill = (id, cambio) => setFicha(f => ({ ...f, skills: f.skills.map(s => (s.id_skill === id ? cambio(s) : s)) }))
  const alternarSkill = (id, cual) => cambiarSkill(id, s => (cual === 'pref'
    ? { ...s, pref: !s.pref, expert: !s.pref ? s.expert : false }
    // experto exige ser competente
    : { ...s, expert: !s.expert, pref: !s.expert ? true : s.pref }))

  // MasterPokemonFeats llama a setFeats con una función: aquí además se ajusta
  // la vida con lo que sumen o resten los feats que entran o salen.
  const setFeats = (cambio) => setFicha(f => {
    const feats = typeof cambio === 'function' ? cambio(f.feats || []) : cambio
    const delta = vidaDeFeats(feats, f.nivel) - vidaDeFeats(f.feats, f.nivel)
    return { ...f, feats, hp: delta ? Math.max(0, (Number(f.hp) || 0) + delta) : f.hp }
  })

  const hp = Number(ficha.hp)
  const fueraDeRango = hpRango && ficha.hp !== '' && (hp < hpRango.min + ef.fx.healing || hp > hpRango.max + ef.fx.healing)

  return (
    <div className="space-y-4">
      {/* Combate */}
      <div>
        <label className={SECCION}>{t('npc.editor.combate')}</label>
        <div className="grid grid-cols-3 gap-2">
          <Numero etiqueta={t('npc.vida')} valor={ficha.hp} onChange={campo('hp')}>
            {onRetirarVida && (
              <button type="button" onClick={onRetirarVida} title={t('npc.editor.retirarVida')}
                className="shrink-0 p-2 rounded-xl border border-separador text-texto-2 hover:text-tinte hover:border-tinte/40 transition-colors">
                <Dices size={15} />
              </button>
            )}
          </Numero>
          <Numero etiqueta="AC" valor={ficha.ac} onChange={campo('ac')} />
          <Numero etiqueta={t('npc.editor.proficiencia')} valor={ficha.prof} onChange={campo('prof')} />
          <Numero etiqueta={t('npc.editor.iniciativa')} valor={ficha.initiative} onChange={campo('initiative')} negativo />
          <Numero etiqueta={t('npc.editor.velocidad')} valor={ficha.speed} onChange={campo('speed')} sufijo="ft" />
        </div>
        {hpFormula && (
          <p className={`text-[12px] mt-1.5 ${fueraDeRango ? 'text-aviso font-semibold' : 'text-texto-2'}`}>
            {t('npc.editor.vidaTipo', { formula: hpFormula })}
            {hpRango && t('npc.editor.vidaRango', { min: hpRango.min + ef.fx.healing, max: hpRango.max + ef.fx.healing })}
            {ef.fx.healing > 0 && t('npc.editor.vidaFeats', { n: ef.fx.healing })}
            {fueraDeRango && t('npc.editor.fueraRango')}
          </p>
        )}
      </div>

      {/* Características y salvaciones */}
      <div>
        <label className={SECCION}>{t('npc.editor.caracteristicas')}</label>
        <div className="grid grid-cols-3 gap-2">
          {STATS.map(k => {
            const e = ef.stats[k]
            return (
              <div key={k} className="border border-separador rounded-xl px-2.5 py-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-texto">{k.toUpperCase()}</span>
                  <span className={`text-[12px] font-bold ${e.mod < 0 ? 'text-tinte' : 'text-ok'}`}>{signo(e.mod)}</span>
                </div>
                <input inputMode="numeric" value={ficha.stats[k]} onChange={ev => setStat(k, soloNumero(ev.target.value))}
                  className="w-full mt-0.5 px-1 py-1 text-sm font-bold text-center text-texto border border-separador rounded-lg bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                {e.porFeat !== 0 && <p className="text-[11px] font-semibold text-tinte text-center mt-0.5">{t('npc.editor.porFeat', { mod: signo(e.porFeat), score: e.score })}</p>}
                <button type="button" onClick={() => alternarSave(k)}
                  title={e.saveProf ? t('npc.editor.salvCompetente') : t('npc.editor.salvMarcar')}
                  className={`mt-1 w-full flex items-center justify-center gap-1 text-[12px] font-bold rounded-lg py-0.5 border transition-colors ${
                    e.saveProf ? 'bg-ok/15 border-ok/40 text-ok' : 'border-separador text-texto-2 hover:bg-relleno'}`}>
                  <Shield size={12} /> {t('npc.editor.salv', { mod: signo(e.save) })}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Habilidades */}
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <label className="text-xs font-black uppercase tracking-widest text-texto-2">{t('npc.editor.habilidades')}</label>
          <span className="text-[12px] font-bold text-white bg-ok rounded px-1.5 py-0.5">{i18next.t('modales:EditorFichaNpc.proficient')}</span>
          <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1.5 py-0.5">{i18next.t('modales:EditorFichaNpc.expert')}</span>
          <span className="text-[12px] text-texto-2">{t('npc.editor.ajusteMano')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          {ficha.skills.map(s => {
            const e = ef.skills.find(x => x.id_skill === s.id_skill) || s
            return (
              <div key={s.id_skill} className="flex items-center gap-2 py-0.5 min-w-0">
                <button type="button" onClick={() => alternarSkill(s.id_skill, 'pref')} title={t('npc.editor.competente')}
                  className={`w-4 h-4 rounded-[3px] border-2 shrink-0 ${e.pref && !e.expert ? 'bg-ok border-ok' : e.expert ? 'bg-ok border-ok opacity-50' : 'border-separador bg-superficie'}`} />
                <button type="button" onClick={() => alternarSkill(s.id_skill, 'expert')} title={t('npc.editor.experto')}
                  className={`w-4 h-4 rounded-[3px] border-2 shrink-0 ${e.expert ? 'bg-blue-700 border-blue-700' : 'border-separador bg-superficie'}`} />
                <input inputMode="numeric" value={s.bonus === 0 ? '' : s.bonus} placeholder="±0" aria-label={t('npc.editor.ajusteDe', { skill: s.skill_name })}
                  onChange={ev => cambiarSkill(s.id_skill, x => ({ ...x, bonus: soloNumero(ev.target.value, true) === '' ? 0 : soloNumero(ev.target.value, true) }))}
                  className="w-10 shrink-0 px-1 py-0.5 text-[12px] text-center text-texto border border-separador rounded-md bg-superficie focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                <span className={`w-7 shrink-0 text-center text-[12px] font-bold ${e.mod < 0 ? 'text-tinte' : 'text-texto'}`}>{signo(Number.isFinite(e.mod) ? e.mod : 0)}</span>
                <span className="text-[12px] text-texto truncate min-w-0">{s.skill_name} <span className="text-texto-2">({s.related})</span></span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Feats: los del entrenador (origen, generales y dones épicos) */}
      <MasterPokemonFeats feats={ficha.feats || []} setFeats={setFeats} level={ficha.nivel}
        stats={Object.fromEntries(STATS.map(k => [k, ef.stats[k].score]))}
        skills={ef.skills} skillsList={skillsList} tipos="Origin,General,Epic Boon" />
    </div>
  )
}
