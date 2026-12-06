// Ventanas de elección del asistente: bonos de origen y background, habilidades y Skilled.
// Salió de CharacterWizard.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import SkilledModal from '../SkilledModal'
import { useTranslation } from 'react-i18next'
import { STAT_FIELDS } from '../../lib/characterWizard'
import { AbilityPointsPopup, SkillSelectPopup } from './Popups'

export default function VentanasDeEleccion({ anySkillCount, bgPopup, bgSkillPopup, handleAcceptBg, handleAcceptOrigin, handleConfirmBgSkills, handleConfirmOriginSkills, originPopup, pendingBg, profSkillNames, setBgPopup, setBgSkillPopup, setOriginPopup, setPendingBg, setPendingOrigin, setSkillPopup, setSkilledChoices, setSkilledPopup, skillPopup, skilledChoices, skilledPopup, skillsList }) {
  const { t } = useTranslation(['wizard', 'comun'])
  return (
    <>
      {/* Popup de bono de skills del background (abilities específicas) */}
      {bgPopup && (
        <AbilityPointsPopup
          title={t('personaje.popups.bonoSkills')}
          options={[
            bgPopup.background_ability_scores_value_1,
            bgPopup.background_ability_scores_value_2,
            bgPopup.background_ability_scores_value_3,
          ].filter(Boolean).map(ab => ({ key: `personaje_${ab.toLowerCase()}`, label: ab.toUpperCase() }))}
          onCancel={() => setBgPopup(null)}
          onAccept={handleAcceptBg}
        />
      )}

      {/* Popup de bono de ability del origen "any" (todas las abilities, [2,1]) */}
      {originPopup && (
        <AbilityPointsPopup
          title={t('personaje.popups.bonoHabilidad')}
          hint={t('personaje.popups.ayuda21')}
          options={STAT_FIELDS.map(f => ({ key: f.key, label: f.label }))}
          requireTwo
          onCancel={() => setOriginPopup(null)}
          onAccept={handleAcceptOrigin}
        />
      )}

      {/* Popup para elegir skills del origen (feat_bonus skill "any") */}
      {skillPopup && (
        <SkillSelectPopup
          skills={skillsList}
          count={anySkillCount(skillPopup)}
          onCancel={() => { setSkillPopup(null); setPendingOrigin(null) }}
          onConfirm={handleConfirmOriginSkills}
        />
      )}

      {/* Popup para elegir skills del background (feat_bonus skill "any") */}
      {bgSkillPopup && pendingBg && (
        <SkillSelectPopup
          skills={skillsList}
          count={anySkillCount(pendingBg.b)}
          onCancel={() => { setBgSkillPopup(false); setPendingBg(null) }}
          onConfirm={handleConfirmBgSkills}
        />
      )}

      {/* Skilled otorgado por el origen o el background: sus 3 elecciones.
          Aquí solo se guardan; el feat se persiste al crear el personaje, así
          que a diferencia del lápiz esto todavía se puede deshacer. */}
      {skilledPopup && (
        <SkilledModal
          allSkills={skillsList}
          proficientNames={profSkillNames}
          confirmLabel={t('comun:acciones.guardar')}
          warn={false}
          initial={skilledChoices}
          onCancel={() => setSkilledPopup(false)}
          onConfirm={(payload) => { setSkilledChoices(payload); setSkilledPopup(false) }}
        />
      )}
    </>
  )
}
