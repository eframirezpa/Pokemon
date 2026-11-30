// Info general de la ficha: salvación, armas, herramientas y rasgos.
// Salió de CharacterSheet.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { FeatRow, Row } from './FilasFicha'
import { Check, Clock } from 'lucide-react'
import { ResolvedBonusBadges } from '../featBonoBadges'

export default function InfoGeneral({ data, extraFeatsVisibles, featMet, profs, savingThrows, setFeatInfo, setSpecInfo, toggleFeat }) {
  return (
    <>
      {/* Info general al final: saving, equipo, origen/background, rasgos y herramientas */}
      <div className="pt-1 border-t border-separador">
        <Row label="Saving Throw" value={savingThrows} />
        {data.armor && (
          <Row label="Armadura" value={data.armor.armor_type_name}
            prof={profs.isArmorProf(data.armor.armor_type_category)} />
        )}
        {/* Una fila por arma equipada. La proficiencia viene de personaje_weapon:
            la otorgan la creación del personaje y los feats de "weapon prof". */}
        {(data.weapons || []).map((w, i, arr) => (
          <Row key={w.id_personaje_weapon ?? i}
            label={arr.length > 1 ? `Arma ${i + 1}` : 'Arma'}
            value={w.weapon_type_name}
            prof={profs.isWeaponProf(w)} />
        ))}
        <Row label="Origen"     value={data.origin_name} />
        <Row label="Background" value={data.background_name} />
        <FeatRow label="Rasgo origen"     feat={data.origin_feat}     onClick={() => setFeatInfo(data.origin_feat)} />
        <FeatRow label="Rasgo background" feat={data.background_feat} onClick={() => setFeatInfo(data.background_feat)} />
        {extraFeatsVisibles.map((f, i) => {
          const met = featMet(f)
          return (
          <div key={f.personaje_feat_id} className={`flex items-center justify-between gap-3 py-1 border-b border-separador ${met ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className={`text-xs font-semibold uppercase tracking-wide shrink-0 ${met ? 'text-tinte' : 'text-texto-2'}`}>Rasgo {i + 1}</span>
              {!met && <span className="text-[12px] font-bold text-aviso bg-aviso/15 border border-aviso/30 rounded px-1.5 py-0.5">No cumple prerequisitos</span>}
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button onClick={() => setFeatInfo(f)} title="Ver detalle del rasgo"
                className={`text-sm text-right underline decoration-dotted decoration-texto-2/50 underline-offset-2 transition-colors ${met ? 'text-texto hover:text-tinte' : 'text-texto-2 hover:text-texto-2'}`}>
                {f.feat_name}
              </button>
              <button onClick={() => toggleFeat(f)}
                className={`w-4 h-4 rounded-[3px] border-2 flex items-center justify-center shrink-0 transition-colors ${
                  f.personaje_feat_is_available ? 'bg-ok border-ok' : 'border-separador bg-superficie hover:border-ok/60'}`}
                title={f.personaje_feat_is_available ? 'Marcar como no disponible' : 'Marcar como disponible'}>
                {f.personaje_feat_is_available && <Check size={11} className="text-white" strokeWidth={3} />}
              </button>
              {f.personaje_feat_is_available ? (
                <span className="text-[12px] font-bold text-ok bg-ok/15 border border-ok/40 rounded px-1.5 py-0.5">Activado</span>
              ) : (
                <span className="text-[12px] font-bold text-aviso bg-aviso/15 border border-aviso/30 rounded px-1.5 py-0.5 inline-flex items-center gap-1">No disponible <Clock size={11} /></span>
              )}
            </div>
          </div>
          )
        })}
        {(data.specializations || []).map((s, i) => (
          <div key={s.specialization_id} className="flex items-center justify-between gap-3 py-1 border-b border-separador">
            <span className="text-xs font-semibold uppercase tracking-wide text-tinte shrink-0">Especialidad {i + 1}</span>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <ResolvedBonusBadges bonos={s.bonos} />
              <button onClick={() => setSpecInfo(s)} title="Ver detalle de la especialidad"
                className="text-sm text-right text-texto underline decoration-dotted decoration-texto-2/50 underline-offset-2 hover:text-tinte transition-colors">
                {s.specialization_name}
              </button>
            </div>
          </div>
        ))}
        {/* Una fila por herramienta con proficiencia: la del background más
            las de los feats (Crafter, Musician, Skilled). */}
        {profs.tools.map((t, i, arr) => (
          <Row key={t.name}
            label={arr.length > 1 ? `Herramienta ${i + 1}` : 'Herramienta'}
            value={t.name}
            prof />
        ))}
      </div>
    </>
  )
}
