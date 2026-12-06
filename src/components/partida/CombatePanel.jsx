import Sigla from '../ui/Sigla'
import i18next from 'i18next'
import { useState, useEffect, useRef } from 'react'
import { useAutoConfirmar } from '../../hooks/useAutoConfirmar'
import { ChevronDown, ChevronUp, X, Ban } from 'lucide-react'
import PokeballIcon from '../PokeballIcon'
import BarraHP from '../ui/BarraHP'
import BarraXP from '../ui/BarraXP'
import Paso from '../ui/Paso'
import FeatInfoModal from '../FeatInfoModal'
import MoveInfoModal from '../MoveInfoModal'
import TypeEffectivenessView from '../TypeEffectivenessView'
import ItemsPanel from '../ItemsPanel'
import DanoArmaModal from './DanoArmaModal'
import { danoMenorDeDos, velocidadAMitad, mitadVelocidad, incapacitado } from '../../lib/estados'
import WeaponPanel from '../WeaponPanel'
import { apiFetch } from '../../api'
import { statDeArma } from '../../lib/armaDano'
import { AcordeonEspecialidades, AcordeonPath, FilaRecurso } from './combatePanel/Acordeones'
import FormulaEntrenador from './combatePanel/FormulaEntrenador'
import ListaMovimientos from './combatePanel/ListaMovimientos'
import TabRutaPokemon from './combatePanel/TabRutaPokemon'
import CabeceraPanel from './combatePanel/CabeceraPanel'

export function CombatePanel({ oculto = false, estados = null, estadosMeta = null, title, switchSprite = null, switchLabel = '', onSwitch, onHeldItems = null, onAtaque = null, onTmAprendido = null, recursosFeat = [],
                       elementos = [], weaponProfs = null, attackBonos = [], bonoRuta = { total: 0, detalle: [] }, recursosTrainer = [], initial, moves, pasivas = [], skills = [], onCastRequest, onManagePP, castDisabled = false, onPersist, onReturn, onClose, recursos = null, recursosTitulo = '', recursosRasgos = [], especialidades = [], getObjetivos = null, onSpendRecurso, onManageRecurso, hitDice = null, onManageHitDice, personajeId = null, recursosPokemon = null, onSpendBond, onManageBond, inspirado = false, onInspiradoInfo = null, onEstados = null, estadosTitle = 'Estados', partidaId = null, onCurado = null, getPresentes = null }) {
  const [tabPanel, setTabPanel] = useState('moves')
  const [v, setV] = useState(initial)
  // Incapacitado (Dormido, Congelado, Paralizado con 1): sin acciones. Los
  // botones se ven pero quedan apagados, con el motivo arriba.
  const bloqueo = incapacitado(estados, estadosMeta)
  useEffect(() => { setV(initial) }, [initial])
  const [moveInfo, setMoveInfo] = useState(null) // movimiento cuyo detalle se muestra
  const [abilityInfo, setAbilityInfo] = useState(null) // pasiva cuyo detalle se muestra
  // La fórmula guarda la altura del borde superior del panel: se abre alineada
  // con él en vez de centrada, para que las habilidades sigan viéndose debajo.
  const [verFormula, setVerFormula] = useState(null)   // null = cerrada, número = top en px
  const [featInfo, setFeatInfo] = useState(null)      // feat cuyo beneficio se muestra
  const panelRef = useRef(null)
  // Calculadora del ataque (solo entrenador). El dado se guarda como texto para
  // poder distinguir "vacío" de 0 y que el placeholder siga a la vista.
  const [dado, setDado] = useState('')
  // El modificador de la fórmula sale de un STAT (crudo, sin proficiencia de
  // skill), no de una habilidad: la lista y el cálculo salen de v.stats, la
  // misma fuente que pinta la pestaña Stats. Se calcula del arma (statDeArma);
  // statManual guarda lo que el jugador cambie a mano (null = el calculado) y
  // vuelve a null al cambiar de arma o al abrir la fórmula.
  const [statManual, setStatManual] = useState(null)
  // Proficiencia: se calcula del arma elegida (más abajo, conProf). profManual
  // guarda lo que el jugador cambie a mano; null = seguir el cálculo. Se vuelve
  // a null al cambiar de arma o al abrir la fórmula.
  const [profManual, setProfManual] = useState(null)
  // Bonus: arranca en lo que dé la ruta y se puede tocar. Es texto para poder
  // distinguir "vacío" de 0 mientras se escribe.
  const [bonus, setBonus] = useState('')
  const [eligiendoStat, setEligiendoStat] = useState(false)
  // Armas equipadas, para elegir con cuál se ataca: decide la animación que ve
  // la mesa. armaSel null = la primera equipada; 'ninguna' = sin arma.
  // Todas las armas del entrenador (como en la Mochila); las equipadas salen de aquí
  const [todasArmas, setTodasArmas] = useState([])
  const armasEquipadas = todasArmas.filter(x => x.personaje_weapon_in_use)
  const [armaSel, setArmaSel] = useState(null)
  // Ventana para cambiar de arma (la lista de la Mochila, sin agregar)
  const [eligiendoArma, setEligiendoArma] = useState(false)
  const [avisoArma, setAvisoArma] = useState('')
  // Ataque ya tirado que espera su daño: { total, datos, dados, tipo, mod, statKey }.
  // El daño no es obligatorio: "Sin daño" lo anuncia igual.
  const [danoPend, setDanoPend] = useState(null)
  // Munición: los proyectiles de la mochila. municionSel = id_personaje_equipo,
  // o 'otra' para lo que no está en el inventario (la resortera tira lo que
  // encuentre) y entonces no se descuenta nada.
  const [municiones, setMuniciones] = useState([])
  const [municionSel, setMunicionSel] = useState(null)
  // A quién se ataca: obligatorio para anunciar el ataque
  const [objetivo, setObjetivo] = useState(null)
  // Los del campo, tomados al abrir la fórmula (no cambian mientras se ataca)
  const [objetivos, setObjetivos] = useState([])
  // Ataque con arma: con el dado de la app y el objetivo ya elegido, se
  // anuncia solo (pulsa el botón Atacar, que conserva sus propios bloqueos)
  const botonAtacar = useRef(null)
  const autoAtaque = useAutoConfirmar(dado !== '' && !!objetivo, () => {
    const b = botonAtacar.current
    if (b && !b.disabled) b.click()
  })
  const puedeAtacar = !!onAtaque
  useEffect(() => {
    if (!puedeAtacar || !personajeId) return
    let vivo = true
    apiFetch(`/personaje/${personajeId}/weapon`)
      .then(r => r.json())
      .then(w => { if (vivo) setTodasArmas(Array.isArray(w) ? w : []) })
      .catch(() => {})
    apiFetch(`/personaje/${personajeId}/equipo`)
      .then(r => r.json())
      .then(d => { if (vivo) setMuniciones((Array.isArray(d) ? d : [])
        .filter(it => String(it.item_type || '').toLowerCase() === 'proyectil' && Number(it.cantidad) > 0)) })
      .catch(() => {})
    return () => { vivo = false }
  }, [puedeAtacar, personajeId])
  const armaElegida = armaSel === 'ninguna' ? null
    : (armasEquipadas.find(a => a.id_personaje_weapon === armaSel) || armasEquipadas[0] || null)
  // Misma regla que la pestaña de armas (WeaponPanel). Sin arma no hay prof de arma.
  const profAuto = armaElegida
    ? (weaponProfs ? weaponProfs.isWeaponProf(armaElegida) : !!armaElegida.personaje_weapon_prof)
    : false
  const conProf = profManual ?? profAuto
  // Stat del ataque: el que toca según el arma, salvo que el jugador lo cambie
  const statSel = statManual ?? statDeArma(armaElegida, v?.stats || [])

  // Elegir arma desde la lista: si no está en uso se equipa (el back valida
  // cuántas caben), y queda elegida para este ataque.
  const recargarArmas = () => apiFetch(`/personaje/${personajeId}/weapon`).then(r => r.json())
    .then(w => { setTodasArmas(Array.isArray(w) ? w : []); return w }).catch(() => null)
  const elegirArma = async (w) => {
    setAvisoArma('')
    if (w && !w.personaje_weapon_in_use) {
      const res = await apiFetch(`/personaje/${personajeId}/weapon/${w.id_personaje_weapon}`, {
        method: 'PATCH', body: JSON.stringify({ in_use: true }),
      }).catch(() => null)
      const data = await res?.json().catch(() => ({}))
      if (data && data.applied === false && data.reason === 'max') {
        setAvisoArma(i18next.t('sala:CombatePanel.yaTienes2Armas'))
        await recargarArmas(); return
      }
      await recargarArmas()
    }
    setArmaSel(w ? w.id_personaje_weapon : 'ninguna'); setProfManual(null); setStatManual(null)
    setEligiendoArma(false)
  }
  const alternarEnUso = async (w) => {
    setAvisoArma('')
    const res = await apiFetch(`/personaje/${personajeId}/weapon/${w.id_personaje_weapon}`, {
      method: 'PATCH', body: JSON.stringify({ in_use: !w.personaje_weapon_in_use }),
    }).catch(() => null)
    const data = await res?.json().catch(() => ({}))
    if (data && data.applied === false && data.reason === 'max') setAvisoArma(i18next.t('sala:CombatePanel.yaTienes2Armas'))
    await recargarArmas()
    if (armaElegida?.id_personaje_weapon === w.id_personaje_weapon && w.personaje_weapon_in_use) { setArmaSel(null); setStatManual(null); setProfManual(null) }
  }
  // Lista de stats de la fórmula: en pantallas bajas queda debajo de todo, así
  // que al abrirla se desplaza la ventana hasta dejarla a la vista.
  const statsRef = useRef(null)
  useEffect(() => {
    if (eligiendoStat) statsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [eligiendoStat])

  if (!v) return null

  const setHp = (hp) => {
    const nhp = Math.max(0, Math.min(v.hpMax ?? 0, hp))
    // Se manda la diferencia, no el valor: así no pisa un cambio del DM
    setV(cur => ({ ...cur, hp: nhp })); onPersist({ hp: nhp, hpDelta: nhp - (v.hp ?? 0), hpTope: v.hpMax ?? null })
  }
  const step = (field, delta) => {
    const nval = Math.max(0, (v[field] ?? 0) + delta)
    setV(cur => ({ ...cur, [field]: nval })); onPersist({ [field]: nval })
  }

  return (
    // Anclado: en escritorio va a la izquierda, junto a los iconos, y el velo
    // casi no oscurece, para seguir viendo al objetivo y a los tuyos mientras
    // eliges. En el celular es una hoja inferior que no tapa la fila de arriba.
    // `oculto`: mientras hay un paso abierto (objetivo, fórmula, PP, daño) el
    // panel se esconde, así no se apilan ventanas una encima de otra.
    <div className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:justify-start sm:p-4 sm:pl-[4.25rem]
                     bg-black/30 sm:bg-black/15 animate-velo ${oculto ? 'invisible' : ''}`}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      {danoPend && (
        <DanoArmaModal arma={danoPend.datos.arma} dados={danoPend.dados} tipo={danoPend.tipo} elemental={danoPend.elemental}
          menorDeDos={danoMenorDeDos(estados)}
          mod={danoPend.mod} statKey={danoPend.statKey} critico={danoPend.datos.critico}
          onConfirmar={dano => { onAtaque?.(danoPend.total, { ...danoPend.datos, dano }); setDanoPend(null) }}
          onOmitir={() => { onAtaque?.(danoPend.total, { ...danoPend.datos, dano: null }); setDanoPend(null) }}
          onAtras={() => {
            // Vuelve a la fórmula con lo que tenía: objetivo y munición (que ya se había quitado de la lista)
            const { datos, topFormula } = danoPend
            if (datos.municion) {
              setMuniciones(ms => (ms.some(m => m.id_personaje_equipo === datos.municion.id_personaje_equipo)
                ? ms.map(m => (m.id_personaje_equipo === datos.municion.id_personaje_equipo ? { ...m, cantidad: Number(m.cantidad) + 1 } : m))
                : [...ms, { ...datos.municion, cantidad: 1 }]))
            }
            setObjetivo(datos.objetivo || null)
            setDanoPend(null)
            setVerFormula(topFormula ?? 0)
          }} />
      )}
      {/* max-h + scroll: en pantallas bajas el panel se recortaba por abajo */}
      <div ref={panelRef} className={`animate-hoja bg-fondo text-texto rounded-t-hoja sm:rounded-hoja p-4 shadow-hoja max-h-[66dvh] sm:max-h-[92dvh] overflow-y-auto w-full ${(moves && moves.length > 0) || recursos ? 'sm:w-[26rem]' : 'sm:w-72'}`}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-white font-bold text-sm truncate">{title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            {onReturn && (
              <button onClick={onReturn} title={i18next.t('sala:CombatePanel.regresarALaPokebola')} className="text-texto hover:text-tinte transition-colors">
                <PokeballIcon size={18} />
              </button>
            )}
            <button onClick={onClose} aria-label={i18next.t('sala:CombatePanel.cerrar')} className="w-[30px] h-[30px] rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto"><X size={16} strokeWidth={2.4} /></button>
          </div>
        </div>

        {bloqueo && (
          <div role="status" className="mb-3 flex items-start gap-2 rounded-xl bg-aviso/15 px-3 py-2 text-[13px] text-aviso">
            <Ban size={16} className="shrink-0 mt-px" />
            <span><b>{i18next.t('sala:CombatePanel.noPuedeActuar')}</b> {i18next.t('sala:CombatePanel.ataquesMovimientosItemsY', { bloqueo })}</span>
          </div>
        )}

        <CabeceraPanel bonoRuta={bonoRuta} estadosTitle={estadosTitle} getObjetivos={getObjetivos} hitDice={hitDice} inspirado={inspirado} onEstados={onEstados} onHeldItems={onHeldItems} onInspiradoInfo={onInspiradoInfo} onManageHitDice={onManageHitDice} onSwitch={onSwitch} panelRef={panelRef} recursos={recursos} setBonus={setBonus} setDado={setDado} setEligiendoStat={setEligiendoStat} setObjetivos={setObjetivos} setProfManual={setProfManual} setStatManual={setStatManual} setTabPanel={setTabPanel} setVerFormula={setVerFormula} skills={skills} switchLabel={switchLabel} switchSprite={switchSprite} v={v} />

        {/* HP: número grande, barra "HP" y pasos − / + (rojo baja, verde sube) */}
        <div className="flex items-center gap-3">
          <p className="text-[34px] font-bold tracking-[-.03em] leading-none tabular-nums shrink-0">
            {v.hp}<small className="text-[15px] font-medium text-texto-2 tracking-normal">/{v.hpMax}</small>
          </p>
          {/* Barra de solo lectura: la vida solo se mueve de a un punto con los botones */}
          <BarraHP valor={v.hp} max={v.hpMax ?? 0} className="flex-1 min-w-0" />
          <Paso onMenos={() => setHp(v.hp - 1)} onMas={() => setHp(v.hp + 1)}
            etiquetaMenos="Quitar 1 HP" etiquetaMas="Sumar 1 HP" className="shrink-0" />
        </div>
        {/* Experiencia del Pokémon dentro de su nivel (el entrenador no tiene EXP) */}
        {initial?.experiencia != null && initial?.level != null && (
          <BarraXP exp={initial.experiencia} nivel={initial.level} className="mt-2" />
        )}

        {/* Dos columnas sin separador visible: a la izquierda los valores fijos
            del Pokémon, a la derecha los contadores editables. */}
        <div className="mt-3 border-t border-separador pt-3 grid grid-cols-[3fr_2fr] gap-x-5">
          {/* Valores fijos del ser vivo, los que no se editan desde aquí */}
          <div className="content-start">
            {/* Tres por renglón: arriba PROF/AC/SR, que los tienen ambos, y
                abajo INIT y —solo en el Pokémon— STAB. El entrenador no tiene
                STAB, así que el orden del array basta para que a cada uno le
                caigan sus valores en su sitio. */}
            <div className="grid grid-cols-3 gap-x-2 gap-y-2">
              {[
                ['PROF', v.prof != null ? `+${v.prof}` : null],
                ['AC',   v.ac],
                // SR no es un bono sino el rango: el del Pokémon llega como
                // "1/2" o "13", y el del entrenador es el tope que puede llevar.
                ['SR',   v.sr],
                // Iniciativa: el modificador de DEX, igual que en el creador de
                // personajes. Puede ser negativo, así que lleva su propio signo.
                ['INIT', v.init != null ? (v.init >= 0 ? `+${v.init}` : `${v.init}`) : null],
                ['STAB', v.stab != null ? `+${v.stab}` : null],
              ].filter(([, val]) => val !== null && val !== undefined && val !== '').map(([label, val]) => (
                <div key={label} className="flex items-center justify-between gap-1 h-7 min-w-0">
                  <span className="text-[11px] font-black text-texto-2 uppercase shrink-0"><Sigla>{label}</Sigla></span>
                  <span className="font-black text-white text-sm truncate">{val}</span>
                </div>
              ))}
            </div>

            {/* Velocidad: cierra esta columna, donde antes iban los dados de
                golpe. El Pokémon puede traer varias (andar, volar, nadar...) y
                el entrenador una sola, así que va una por línea: en un renglón
                único los nombres no caben sin recortarse. */}
            {(v.speeds || []).length > 0 && (
              <div className="mt-2 space-y-1">
                {/* Paralizado: se mueve a la mitad (solo se muestra así; la ficha no cambia) */}
                {v.speeds.map(([nombre, valor]) => (
                  <div key={nombre} className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1 min-w-0"
                    title={velocidadAMitad(estados) ? i18next.t('sala:CombatePanel.paralizadoALaMitad', { valor }) : undefined}>
                    <span className="text-[10px] font-black text-texto-2 uppercase truncate">{nombre}</span>
                    {velocidadAMitad(estados)
                      ? <span className="text-[10px] font-black text-amber-300 shrink-0">⚡ {mitadVelocidad(valor)}</span>
                      : <span className="text-[10px] font-black text-white shrink-0">{valor}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* EXH / DSTS / DSTF: valor con subir/bajar a los lados */}
          <div className="space-y-2">
            {[['EXH', 'exhaust'], ['DSTS', 'dsts'], ['DSTF', 'dstf']].map(([label, key]) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-texto-2 uppercase"><Sigla>{label}</Sigla></span>
                <div className="flex items-center gap-2">
                  <button onClick={() => step(key, -1)}
                    className="w-7 h-7 rounded-lg bg-elevada hover:bg-acento-hover flex items-center justify-center text-white transition-colors"><ChevronDown size={15} /></button>
                  <span className="w-6 text-center font-black text-white">{v[key]}</span>
                  <button onClick={() => step(key, 1)}
                    className="w-7 h-7 rounded-lg bg-elevada hover:bg-ok flex items-center justify-center text-white transition-colors"><ChevronUp size={15} /></button>
                </div>
              </div>
            ))}
          </div>

        </div>

        {/* Movimientos (mismo comportamiento que el panel del master).
            Las pasivas van al final: sin PP ni Lanzar, solo su detalle. */}
        {((moves && moves.length > 0) || pasivas.length > 0 || skills.length > 0) && (
          <div className="mt-3 border-t border-separador pt-2">
            {/* Sin habilidades (control del entrenador) se muestra solo el título */}
            {skills.length === 0 ? (
              <p className="text-[10px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">
                {recursos ? <>{i18next.t('sala:CombatePanel.bonus')}{' '} <span className="text-texto-2 normal-case">· {recursosTitulo}</span></> : i18next.t('sala:CombatePanel.moves')}
              </p>
            ) : (
              <div role="tablist" className="flex flex-wrap items-center gap-[2px] p-0.5 rounded-[9px] bg-relleno mb-2">
                {/* Seis pestañas por panel. Medido en Chromium con la tipografía
                    real: con tracking-widest la fila del entrenador ocupa 322px
                    y en un móvil de 360 solo hay 308, así que por debajo de
                    400px se aprieta el espaciado de las letras. Y flex-wrap por
                    si aun así no entra (pantallas de 320): parte en dos líneas
                    en vez de desbordarse. */}
                {[
                  // El entrenador no tiene movimientos: su primera pestaña ES la
                  // de los bonos, así que cambia de nombre según quién sea.
                  ['moves', recursos ? 'Bonus' : 'Moves'],
                  // Siempre que el entrenador tenga ruta: aunque no le dé puntos a
                  // este Pokémon, sus rasgos pueden traer algo que le aplique.
                  // Se llama Bonus y no Path porque ya no son solo los de la
                  // ruta: también viven aquí los que dan los feats.
                  ...(recursosPokemon ? [['path', 'Bonus']] : []),
                  ['skills', 'Skills'],
                  ...(v.stats?.length ? [['stats', 'Stats'], ['saves', 'Saves']] : []),
                  // Los items son del entrenador, pero se consultan igual desde
                  // el panel del Pokémon: en mesa se usan sobre cualquiera.
                  ...(personajeId ? [['items', 'Items']] : []),
                  // El arma sí es solo del entrenador: el Pokémon no equipa.
                  // En plural porque se pueden llevar hasta dos equipadas.
                  ...(recursos ? [['weapon', 'Weapons']] : []),
                ].map(([k, label]) => (
                  <button key={k} onClick={() => setTabPanel(k)}
                    className={`px-1.5 py-1 text-[10px] font-bold uppercase rounded-md transition-colors
                      tracking-widest max-[400px]:tracking-wide ${
                      tabPanel === k ? 'bg-elevada text-white shadow-[0_1px_3px_rgba(0,0,0,.3)]' : 'text-texto-2 hover:text-texto'}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Habilidades: nombre, atributo asociado y modificador ya calculado */}
            {tabPanel === 'skills' && skills.length > 0 && (
              <div className="grid grid-cols-2 gap-1">
                {skills.map(s => (
                  <div key={s.name} className="flex items-center justify-between gap-1.5 bg-superficie rounded-lg px-2 py-1.5 min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-white text-xs font-medium truncate">{s.name}</span>
                      <span className="text-[12px] text-texto-2 shrink-0">({s.ability})</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {s.expert
                        ? <span className="text-[12px] font-bold text-white bg-blue-700 rounded px-1 py-0.5">Ex</span>
                        : s.pref
                          ? <span className="text-[12px] font-bold text-white bg-ok rounded px-1 py-0.5">Pr</span>
                          : null}
                      <span className={`text-xs font-black tabular-nums w-7 text-right ${s.mod < 0 ? 'text-tinte' : 'text-white'}`}>
                        {s.mod >= 0 ? `+${s.mod}` : s.mod}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Stats: valor final con sus bonos ya aplicados, y el modificador */}
            {tabPanel === 'stats' && (v.stats || []).length > 0 && (
              <div className="grid grid-cols-3 gap-1">
                {/* Sin marcar la proficiencia: aquí solo van la característica y su
                    modificador. Quien la tenga se ve en Saves, que además aplica el bono. */}
                {v.stats.map(st => (
                  <div key={st.key}
                    className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 min-w-0 border bg-superficie border-transparent">
                    <span className="text-[10px] font-black uppercase shrink-0 text-texto-2">{st.key}</span>
                    <div className="flex items-baseline gap-1 shrink-0">
                      <span className="text-white text-xs font-bold tabular-nums">{st.valor}</span>
                      <span className={`text-[10px] font-black tabular-nums ${st.mod < 0 ? 'text-tinte' : 'text-texto'}`}>
                        ({st.mod >= 0 ? `+${st.mod}` : st.mod})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tiradas de salvación: el modificador de la característica más el
                bono de proficiencia, y solo en las que se es proficiente. Es un
                bono APARTE: no toca el modificador con el que se calculan las
                habilidades, que sigue siendo el de la característica a secas. */}
            {tabPanel === 'saves' && (v.stats || []).length > 0 && (
              <div className="grid grid-cols-3 gap-1">
                {v.stats.map(st => {
                  const salv = st.mod + (st.prof ? (Number(v.prof) || 0) : 0)
                  return (
                    <div key={st.key}
                      title={st.prof ? i18next.t('sala:CombatePanel.proficienteDeYDe', { v: st.mod >= 0 ? `+${st.mod}` : st.mod, key: st.key, v2: Number(v.prof) || 0 }) : undefined}
                      className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 min-w-0 border ${
                        st.prof ? 'bg-green-900/40 border-ok' : 'bg-superficie border-transparent'}`}>
                      <span className={`text-[10px] font-black uppercase shrink-0 ${st.prof ? 'text-green-300' : 'text-texto-2'}`}>{st.key}</span>
                      <span className={`text-xs font-black tabular-nums shrink-0 ${salv < 0 ? 'text-tinte' : 'text-white'}`}>
                        {salv >= 0 ? `+${salv}` : salv}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            <TabRutaPokemon attackBonos={attackBonos} bloqueo={bloqueo} elementos={elementos} onManageBond={onManageBond} onManageRecurso={onManageRecurso} onSpendBond={onSpendBond} onSpendRecurso={onSpendRecurso} recursosFeat={recursosFeat} recursosPokemon={recursosPokemon} recursosRasgos={recursosRasgos} recursosTrainer={recursosTrainer} setFeatInfo={setFeatInfo} tabPanel={tabPanel} />

            {/* Items del entrenador: equipo y medicinas, para gastarlos en mesa */}
            {tabPanel === 'items' && personajeId && (
              <ItemsPanel personajeId={personajeId} partidaId={partidaId} getPresentes={getPresentes} bloqueado={bloqueo}
                onCurado={(r, obj, item) => {
                  // Si se curó a sí mismo, este panel aún tiene el HP anterior
                  if (obj.tipo === 'personaje' && String(obj.id_personaje) === String(personajeId)) {
                    setV(cur => ({ ...cur, hp: r.hp }))
                  }
                  onCurado?.(r, obj, item)
                }}
                onTmAprendido={onTmAprendido} />
            )}

            {/* Arma equipada del entrenador */}
            {tabPanel === 'weapon' && personajeId && (
              <WeaponPanel personajeId={personajeId} profs={weaponProfs} />
            )}

            {/* Pestaña Path del entrenador: los Extra Points de su ruta */}
            {recursos && (
              <div className={`${tabPanel !== 'moves' ? 'hidden' : ''}`}>
            {recursos.length === 0 && recursosFeat.length === 0 && recursosRasgos.length === 0 && especialidades.length === 0 ? (
              <p className="text-[12px] text-texto-2 italic">{i18next.t('sala:CombatePanel.sinNadaPorAhora')}</p>
            ) : (
              <div className="space-y-1">
                {recursos.map(r => (
                  <FilaRecurso bloqueado={!!bloqueo} key={r.id} r={r} onManage={onManageRecurso} onSpend={onSpendRecurso}
                    onFeat={setFeatInfo} />
                ))}
                {/* Los que dan sus feats, junto a los de la ruta */}
                {recursosFeat.map(r => (
                  <FilaRecurso bloqueado={!!bloqueo} key={`f-${r.id}`} r={r} onManage={onManageRecurso} onSpend={onSpendRecurso}
                    onFeat={setFeatInfo} />
                ))}
              </div>
            )}

            {/* Rasgos de la ruta ya alcanzados, debajo de los botones */}
            <AcordeonPath rasgos={recursosRasgos}
              className={recursos.length > 0 || recursosFeat.length > 0 ? 'mt-2 border-t border-separador pt-2' : ''} />

            {/* Especialidades del entrenador, mismo formato que Trainer Path */}
            <AcordeonEspecialidades especialidades={especialidades}
              className={recursos.length > 0 || recursosFeat.length > 0 || recursosRasgos.length > 0
                ? 'mt-2 border-t border-separador pt-2' : ''} />

              </div>
            )}

            <ListaMovimientos attackBonos={attackBonos} bloqueo={bloqueo} castDisabled={castDisabled} moves={moves} onCastRequest={onCastRequest} onManagePP={onManagePP} pasivas={pasivas} recursos={recursos} setAbilityInfo={setAbilityInfo} setMoveInfo={setMoveInfo} tabPanel={tabPanel} />
          </div>
        )}

        {/* Efectividad de tipo (solo para el Pokémon) */}
        {v.typeId1 != null && (
          <div className="mt-3 border-t border-separador pt-3">
            <TypeEffectivenessView typeId1={v.typeId1} typeId2={v.typeId2} dark showTypes resisteExtra={v.resistenciaRuta} />
          </div>
        )}
      </div>

      {/* Beneficio del feat que otorga el recurso, abierto desde su nombre */}
      {featInfo && <FeatInfoModal feat={featInfo} theme="dark" onClose={() => setFeatInfo(null)} />}

      {/* Detalle del movimiento seleccionado */}
      {moveInfo && <MoveInfoModal m={moveInfo} attackBonos={attackBonos} onClose={() => setMoveInfo(null)} />}

      <FormulaEntrenador alternarEnUso={alternarEnUso} bonoRuta={bonoRuta} armaElegida={armaElegida} armasEquipadas={armasEquipadas} autoAtaque={autoAtaque} avisoArma={avisoArma} bloqueo={bloqueo} bonus={bonus} botonAtacar={botonAtacar} conProf={conProf} dado={dado} elegirArma={elegirArma} eligiendoArma={eligiendoArma} eligiendoStat={eligiendoStat} estados={estados} municionSel={municionSel} municiones={municiones} objetivo={objetivo} objetivos={objetivos} onAtaque={onAtaque} profManual={profManual} recursos={recursos} setArmaSel={setArmaSel} setAvisoArma={setAvisoArma} setBonus={setBonus} setDado={setDado} setDanoPend={setDanoPend} setEligiendoArma={setEligiendoArma} setEligiendoStat={setEligiendoStat} setMunicionSel={setMunicionSel} setMuniciones={setMuniciones} setObjetivo={setObjetivo} setProfManual={setProfManual} setStatManual={setStatManual} setVerFormula={setVerFormula} statSel={statSel} statsRef={statsRef} todasArmas={todasArmas} v={v} verFormula={verFormula} weaponProfs={weaponProfs} />

      {/* Detalle de una pasiva (tema oscuro, como el panel de combate) */}
      {abilityInfo && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-velo"
          onClick={e => { if (e.target === e.currentTarget) setAbilityInfo(null) }}>
          <div className="bg-fondo text-texto animate-hoja rounded-t-hoja sm:rounded-hoja w-full max-w-sm shadow-hoja overflow-hidden">
            <div className="px-4 py-3 border-b border-separador flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h4 className="font-bold text-white text-sm truncate">{abilityInfo.ability_name}</h4>
                <span className="text-[12px] font-bold text-white rounded px-1.5 py-0.5 shrink-0" style={{ backgroundColor: '#7C3AED' }}>{i18next.t('sala:CombatePanel.pasiva')}</span>
              </div>
              <button onClick={() => setAbilityInfo(null)} className="text-texto-2 hover:text-white shrink-0"><X size={16} /></button>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-texto leading-relaxed">
                {abilityInfo.ability_description || i18next.t('sala:CombatePanel.sinDescripcion')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
