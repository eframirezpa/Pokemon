import { useState } from 'react'
import { Volume2, VolumeX, Tags, Wind } from 'lucide-react'
import Hoja from '../ui/Hoja'
import Segmentado from '../ui/Segmentado'
import { usePreferencias } from '../../lib/preferencias'
import { listaGlosario } from '../../lib/glosario'
import { sonar } from '../../lib/sonidos'
import Manual from '../../manual/Manual'

/* Resumen de cómo se juega cada cosa, tomado de los manuales (DocsMF/manuales).
   Corto a propósito: es para consultar en mitad de la partida. */
const AYUDA_JUGADOR = [
  ['La sala', [
    'Arriba a la derecha están las tarjetas de los Pokémon y NPC del DM; abajo, tú y tus compañeros. Quien tiene el turno lleva la flecha violeta.',
    'Toca a tu entrenador o a tu Pokémon (abajo, al centro) para abrir su panel de combate.',
    'El icono Jugador, a la izquierda, abre tu ficha, la mochila, el equipo, el cinturón y el PC (Femputadora); el icono Mesa, la party, el mapa, las notas y la Pokédex. Mantén pulsado un icono para ver su nombre.',
  ]],
  ['Atacar', [
    'En el panel de tu Pokémon, pulsa "Lanzar" en un movimiento y elige el objetivo.',
    'Tira la fórmula de ataque (d20), elige los PP y tira el daño. La app calcula STAB, crítico y la efectividad de tipo. Los PP se gastan al lanzar.',
    '¿Te equivocaste en un paso? "‹ Atrás" vuelve al anterior sin gastar nada.',
    'El DM resuelve si acertaste contra la AC de su Pokémon y te llega el resultado.',
  ]],
  ['Casillas de acción', [
    'En tu turno tienes acción, acción adicional, reacción y movimiento. Se marcan solas al lanzar un movimiento, atacar con un arma o lanzar una pokébola, y se vacían al empezar tu siguiente turno.',
    'Si usas algo ya gastado, la app solo avisa: el DM puede concederlo.',
  ]],
  ['Estados y efectos', [
    'Los estados (quemado, envenenado, dormido…) se aplican solos al pasar los turnos y se ven sobre el sprite.',
    'Un reloj morado junto a alguien es un efecto con duración: tócalo para leerlo y ver cuántas rondas le quedan. Es solo un recordatorio.',
  ]],
  ['Clima', [
    'Con sol, el daño de Fuego se tira dos veces y se usa la mayor; el de Agua, la menor. Con lluvia, al revés.',
    'En tormenta de arena los Pokémon de Roca tienen +1 AC; en la nieve, los de Hielo.',
    'Si la arena o el granizo los provocó un Pokémon, hacen daño al final de cada turno a los que no comparten tipo con él.',
  ]],
  ['Atrapar', [
    'Con pokébolas en la mochila aparece una pokébola bajo cada Pokémon salvaje: tócala y elige cuál lanzar.',
    'Con la captura automática se pide una tirada de Animal Handling contra la dificultad del Pokémon.',
  ]],
]
const AYUDA_DM = [
  ['Tu panel', [
    'Cada Pokémon del campo es una tarjeta plegada con su vida y los botones − y + a la vista: toca el nombre para ver y lanzar sus movimientos. En tu turno se abren solas las que pueden actuar.',
    'El ojo lo revela u oculta a los jugadores; la pokébola lo guarda; las flechas lo entregan a un entrenador.',
  ]],
  ['Pendientes', [
    'La campana reúne lo que espera tu decisión: ataques de jugadores por resolver y experiencia por repartir.',
  ]],
  ['Deshacer', [
    'La flecha de deshacer revierte tu último cambio de vida o de estado (hasta 10). Varios toques seguidos sobre el mismo objetivo cuentan como uno.',
  ]],
  ['Clima', [
    'Al poner arena o granizo puedes indicar qué Pokémon lo provocó: entonces hace daño al final de cada turno (la mitad de su nivel) a los que no comparten tipo con él.',
    'Sol y lluvia cambian cómo se tira el daño de Fuego y Agua; arena y nieve dan +1 AC a Roca y Hielo. La app lo aplica sola.',
  ]],
  ['Ataques de los jugadores', [
    'Se resuelven solos contra la AC de tu Pokémon. Si el movimiento pone un estado, se aplica sin preguntar; si pide salvación, la tiras tú.',
    'Si no estás de acuerdo con un estado, quítalo desde su tarjeta o con Deshacer.',
  ]],
]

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
  const secciones = esMaster ? [...AYUDA_DM, ...AYUDA_JUGADOR.filter(([t]) => ['Casillas de acción', 'Estados y efectos'].includes(t))] : AYUDA_JUGADOR

  return (
    <Hoja titulo="Ayuda y ajustes" onClose={onClose} ancho="sm:max-w-lg" z="z-[120]">
      <Segmentado valor={pestana} onChange={setPestana}
        opciones={[['ajustes', 'Ajustes'], ['ayuda', 'Cómo se juega'], ['glosario', 'Siglas'], ['manual', 'Manual']].map(([valor, etiqueta]) => ({ valor, etiqueta }))} />

      {pestana === 'ajustes' && (
        <div className="mt-4 space-y-2">
          <Interruptor Icono={Tags} activo={!!etiquetas} onCambio={onEtiquetas} titulo="Mostrar los nombres de los iconos"
            texto="También salen al pasar el ratón o al mantener pulsado un icono." />
          <Interruptor Icono={Wind} activo={!!prefs.menosAnimaciones} onCambio={v => cambiar({ menosAnimaciones: v })} titulo="Menos animaciones"
            texto="Sin vuelos ni sacudidas. Se activa solo si tu sistema ya pide reducir el movimiento." />
          <Interruptor Icono={prefs.silencio ? VolumeX : Volume2} activo={!prefs.silencio} onCambio={v => cambiar({ silencio: !v })} titulo="Sonido"
            texto="Golpes, capturas, cambio de ronda y avisos del DM." />
          <div className={`px-3 py-3 rounded-grupo bg-superficie ${prefs.silencio ? 'opacity-50' : ''}`}>
            <label htmlFor="volumen-sala" className="flex items-center justify-between text-[15px] font-semibold">
              Volumen <span className="text-[13px] font-normal text-texto-2 tabular-nums">{Math.round((prefs.volumen || 0) * 100)} %</span>
            </label>
            <input id="volumen-sala" type="range" min={0} max={1} step={0.05} value={prefs.volumen} disabled={prefs.silencio}
              onChange={e => cambiar({ volumen: Number(e.target.value) })}
              onPointerUp={() => sonar('mensaje')} onKeyUp={() => sonar('mensaje')}
              className="w-full mt-2 accent-[#7F00B2]" />
          </div>
          <p className="text-[12px] text-texto-2 px-1">Estos ajustes se guardan en este dispositivo.</p>
        </div>
      )}

      {pestana === 'ayuda' && (
        <div className="mt-4 space-y-4">
          {secciones.map(([titulo, puntos]) => (
            <section key={titulo}>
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
