import { useState } from 'react'
import i18next from 'i18next'
import { Volume2, VolumeX, Tags, Wind } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Segmentado from '../ui/Segmentado'
import { usePreferencias } from '../../lib/preferencias'
import { listaGlosario } from '../../lib/glosario'
import { sonar } from '../../lib/sonidos'
import Manual from '../../manual/Manual'

// Resumen de cómo se juega cada cosa, tomado de los manuales (DocsMF/manuales).
// Corto a propósito: es para consultar en mitad de la partida. Los textos están
// en sala:AyudaSala.ayuda.<grupo>.<sección> (titulo, p1, p2…); aquí solo el
// orden y cuántos párrafos tiene cada sección.
const AYUDA_JUGADOR = [['sala', 3], ['atacar', 4], ['casillas', 2], ['estados', 2], ['clima', 3], ['atrapar', 2]]
const AYUDA_DM = [['panel', 2], ['pendientes', 1], ['deshacer', 1], ['climaDm', 2], ['ataquesJugadores', 2]]
const seccionesDe = (grupo, lista) => lista.map(([id, n]) => [id, i18next.t(`sala:AyudaSala.ayuda.${grupo}.${id}.titulo`),
  Array.from({ length: n }, (_, i) => i18next.t(`sala:AyudaSala.ayuda.${grupo}.${id}.p${i + 1}`))])

function Interruptor({ activo, onCambio, Icono, titulo, texto }) {
  return (
    <button type="button" role="switch" aria-checked={activo} onClick={() => onCambio(!activo)}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-grupo bg-superficie text-left hover:bg-relleno transition-colors">
      <span className="grid place-items-center w-8 h-8 rounded-lg bg-relleno text-tinte shrink-0"><Icono size={17} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold">{titulo}</span>
        {texto && <span className="block text-[12.5px] text-texto-2 leading-snug">{texto}</span>}
      </span>
      <span aria-hidden className={`relative w-11 h-[26px] rounded-full shrink-0 transition-colors ${activo ? 'bg-ok' : 'bg-relleno-2'}`}>
        <span className={`absolute top-[3px] w-5 h-5 rounded-full bg-white shadow transition-[left] ${activo ? 'left-[21px]' : 'left-[3px]'}`} />
      </span>
    </button>
  )
}

/**
 * Ayuda y ajustes de la sala: sonido, animaciones, nombres de los iconos, un
 * resumen de cómo se juega, el glosario de siglas y el manual completo.
 */
export default function AyudaSala({ esMaster = false, etiquetas, onEtiquetas, onClose }) {
  const [prefs, cambiar] = usePreferencias()
  const [pestana, setPestana] = useState('ajustes')
  // Tema abierto en la pestaña Manual (null = su portada)
  const [temaManual, setTemaManual] = useState(null)
  const secciones = esMaster
    ? [...seccionesDe('dm', AYUDA_DM), ...seccionesDe('jugador', AYUDA_JUGADOR.filter(([id]) => ['casillas', 'estados'].includes(id)))]
    : seccionesDe('jugador', AYUDA_JUGADOR)

  return (
    <Hoja titulo={i18next.t('sala:AyudaSala.ayudaYAjustes')} onClose={onClose} ancho="sm:max-w-lg" z="z-[120]">
      <Segmentado valor={pestana} onChange={setPestana}
        opciones={[['ajustes', i18next.t('sala:AyudaSala.ajustes')], ['ayuda', i18next.t('sala:AyudaSala.comoSeJuega')], ['glosario', i18next.t('sala:AyudaSala.siglas')], ['manual', i18next.t('sala:AyudaSala.manual')]].map(([valor, etiqueta]) => ({ valor, etiqueta }))} />

      {pestana === 'ajustes' && (
        <div className="mt-4 space-y-2">
          <Interruptor Icono={Tags} activo={!!etiquetas} onCambio={onEtiquetas} titulo={i18next.t('sala:AyudaSala.mostrarLosNombresDe')}
            texto={i18next.t('sala:AyudaSala.tambienSalenAlPasar')} />
          <Interruptor Icono={Wind} activo={!!prefs.menosAnimaciones} onCambio={v => cambiar({ menosAnimaciones: v })} titulo={i18next.t('sala:AyudaSala.menosAnimaciones')}
            texto={i18next.t('sala:AyudaSala.sinVuelosNiSacudidas')} />
          <Interruptor Icono={prefs.silencio ? VolumeX : Volume2} activo={!prefs.silencio} onCambio={v => cambiar({ silencio: !v })} titulo={i18next.t('sala:AyudaSala.sonido')}
            texto={i18next.t('sala:AyudaSala.golpesCapturasCambioDe')} />
          <div className={`px-3 py-3 rounded-grupo bg-superficie ${prefs.silencio ? 'opacity-50' : ''}`}>
            <label htmlFor="volumen-sala" className="flex items-center justify-between text-[15px] font-semibold">
              {i18next.t('sala:AyudaSala.volumen')}{' '} <span className="text-[13px] font-normal text-texto-2 tabular-nums">{Math.round((prefs.volumen || 0) * 100)} %</span>
            </label>
            <input id="volumen-sala" type="range" min={0} max={1} step={0.05} value={prefs.volumen} disabled={prefs.silencio}
              onChange={e => cambiar({ volumen: Number(e.target.value) })}
              onPointerUp={() => sonar('mensaje')} onKeyUp={() => sonar('mensaje')}
              className="w-full mt-2 accent-[#7F00B2]" />
          </div>
          <p className="text-[12px] text-texto-2 px-1">{i18next.t('sala:AyudaSala.estosAjustesSeGuardan')}</p>
        </div>
      )}

      {pestana === 'ayuda' && (
        <div className="mt-4 space-y-4">
          {secciones.map(([id, titulo, puntos]) => (
            <section key={id}>
              <h3 className="text-[13px] font-bold uppercase tracking-[.06em] text-tinte mb-1.5">{titulo}</h3>
              <ul className="space-y-1.5">
                {puntos.map((p, i) => (
                  <li key={i} className="text-[14px] leading-snug pl-3 relative before:content-[''] before:absolute before:left-0 before:top-[.55em] before:w-1 before:h-1 before:rounded-full before:bg-texto-2">{p}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {pestana === 'manual' && (
        <div className="mt-4">
          <Manual temaId={temaManual} onIr={setTemaManual} rol={esMaster ? 'dm' : 'trainer'} />
        </div>
      )}

      {pestana === 'glosario' && (
        <dl className="mt-4 space-y-2.5">
          {listaGlosario().map(g => (
            <div key={g.sigla} className="flex gap-3">
              <dt className="w-[4.5rem] shrink-0 text-[13px] font-bold tabular-nums text-tinte">{g.sigla}</dt>
              <dd className="flex-1 min-w-0 text-[14px] leading-snug"><b>{g.nombre}.</b> <span className="text-texto-2">{g.texto}</span></dd>
            </div>
          ))}
        </dl>
      )}
    </Hoja>
  )
}
