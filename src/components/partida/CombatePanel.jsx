import i18next from 'i18next'
import { useState, useEffect, useRef } from 'react'
import { useAutoConfirmar } from '../../hooks/useAutoConfirmar'
import { X, Ban } from 'lucide-react'
import PokeballIcon from '../PokeballIcon'
import BarraHP from '../ui/BarraHP'
import BarraXP from '../ui/BarraXP'
import Paso from '../ui/Paso'
import TecladoVida from '../ui/TecladoVida'
import FeatInfoModal from '../FeatInfoModal'
import MoveInfoModal from '../MoveInfoModal'
import TypeEffectivenessView from '../TypeEffectivenessView'
import ItemsPanel from '../ItemsPanel'
import DanoArmaModal from './DanoArmaModal'
import { danoMenorDeDos, incapacitado } from '../../lib/estados'
import WeaponPanel from '../WeaponPanel'
import { apiFetch } from '../../api'
import { statDeArma } from '../../lib/armaDano'
import { AcordeonEspecialidades, AcordeonPath, FilaRecurso } from './combatePanel/Acordeones'
import FormulaEntrenador from './combatePanel/FormulaEntrenador'
import ListaMovimientos from './combatePanel/ListaMovimientos'
import { alcanceDeArma, vetoDeAlcance } from '../../lib/alcance'
import TabRutaPokemon from './combatePanel/TabRutaPokemon'
import CabeceraPanel from './combatePanel/CabeceraPanel'
import ValoresPanel from './combatePanel/ValoresPanel'
import TablasFicha from './combatePanel/TablasFicha'

export function CombatePanel({ oculto = false, estados = null, estadosMeta = null, title, switchSprite = null, switchLabel = '', onSwitch, onHeldItems = null, onAtaque = null, onTmAprendido = null, recursosFeat = [],
                       elementos = [], weaponProfs = null, attackBonos = [], bonoRuta = { total: 0, detalle: [] }, recursosTrainer = [], initial, moves, pasivas = [], skills = [], onCastRequest, onManagePP, castDisabled = false, onPersist, onReturn, onClose, recursos = null, recursosTitulo = '', recursosRasgos = [], especialidades = [], getObjetivos = null, objetivoInicial = null, bloqueoAtaque = null, soloMelee = null, vetoMovimiento = null, soloAtaque = false, onSpendRecurso, onManageRecurso, hitDice = null, onManageHitDice, personajeId = null, recursosPokemon = null, onSpendBond, onManageBond, inspirado = false, onInspiradoInfo = null, onEstados = null, estadosTitle = 'Estados', partidaId = null, onCurado = null, getPresentes = null }) {
  const [tabPanel, setTabPanel] = useState('moves')
  const [teclado, setTeclado] = useState(false) // cambiar la vida de una vez
  const [v, setV] = useState(initial)
  // Incapacitado (Dormido, Congelado, Paralizado con 1): sin acciones. Los
  // botones se ven pero quedan apagados, con el motivo arriba.
  const bloqueo = incapacitado(estados, estadosMeta)
  // Solo para atacar (no para objetos ni recursos): `bloqueoAtaque` es el motivo por el que ahora no se
  // puede (fuera de su turno); `soloMelee`, el aviso de que este ataque tiene que ser cuerpo a cuerpo
  const bloqueoArma = bloqueo || bloqueoAtaque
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
  // Abre la fórmula de ataque. Desde F(x) salta a Stats, que es de donde sale el
  // modificador; desde un arma de la pestaña Weapons entra ya con ella elegida.
  const abrirFormula = (arma = null) => {
    if (arma) setArmaSel(arma.id_personaje_weapon)
    else setTabPanel('stats')
    setDado(''); setStatManual(null); setProfManual(null); setEligiendoStat(false)
    setBonus(String(bonoRuta.total || 0))
    const lista = getObjetivos?.() || []
    setObjetivos(lista)
    // Panel abierto atacando directo a alguien: ya entra con ese objetivo
    if (objetivoInicial) setObjetivo(lista.find(o => o.clave === objetivoInicial.clave) || null)
    // El panel está centrado y su altura depende del contenido, así que el
    // borde solo se sabe midiendo en el momento de abrir.
    setVerFormula(Math.max(0, Math.round(panelRef.current?.getBoundingClientRect().top ?? 0)))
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
              <button onClick={onReturn} title={i18next.t('sala:CombatePanel.regresarALaPokebola')} aria-label={i18next.t('sala:CombatePanel.regresarALaPokebola')}
                className="toque w-9 h-9 mr-2 rounded-full bg-relleno grid place-items-center text-texto hover:bg-relleno-2 hover:text-tinte transition-colors">
                <PokeballIcon size={20} />
              </button>
            )}
            <button onClick={onClose} aria-label={i18next.t('sala:CombatePanel.cerrar')} className="toque w-9 h-9 rounded-full bg-relleno grid place-items-center text-texto-2 hover:bg-relleno-2 hover:text-texto"><X size={16} strokeWidth={2.4} /></button>
          </div>
        </div>

        {/* Atacando directo a alguien (desde el mapa): solo con qué se le ataca, sin el resto del panel.
            Los movimientos o armas que no llegan, o que no valen para este ataque, quedan apagados con su motivo. */}
        {soloAtaque ? (
          <div className="space-y-2">
            {(bloqueo || bloqueoAtaque || soloMelee) && (
              <p role="status" className="flex items-start gap-2 rounded-xl bg-aviso/15 px-3 py-2 text-[13px] text-aviso">
                <Ban size={16} className="shrink-0 mt-px" /> <span>{bloqueo || bloqueoAtaque || soloMelee}</span>
              </p>
            )}
            {puedeAtacar ? (
              <ul className="space-y-1">
                {[...armasEquipadas, null].filter(w => !soloMelee || Number(w?.weapon_type_is_ranged) !== 1).map(w => {
                  const veto = bloqueoArma || (soloMelee ? null : vetoDeAlcance('trainer', objetivoInicial, alcanceDeArma(w)))
                  return (
                    <li key={w?.id_personaje_weapon ?? 'ninguna'} className="flex items-center justify-between gap-2 bg-superficie rounded-lg pl-2.5 pr-1.5 py-1.5">
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-white truncate">{w ? w.weapon_type_name : i18next.t('sala:PanelesControl.sinArma')}</span>
                        <span className={`block text-[12px] truncate ${veto ? 'text-peligro font-semibold' : 'text-texto-2'}`}>{veto || [w?.weapon_type_damage, w?.weapon_type_range].filter(Boolean).join(' · ') || '—'}</span>
                      </span>
                      <button type="button" disabled={!!veto} title={veto || undefined}
                        onClick={() => { if (w) abrirFormula(w); else { setArmaSel('ninguna'); abrirFormula() } }}
                        className="shrink-0 text-white bg-acento hover:bg-acento-hover disabled:opacity-40 disabled:cursor-not-allowed toque h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors">
                        {i18next.t('sala:CombatePanel.atacar')}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <ListaMovimientos attackBonos={attackBonos} bloqueo={bloqueoArma} vetoMovimiento={vetoMovimiento} castDisabled={castDisabled} mostrarVeto
                moves={(moves || []).filter(m => !soloMelee || String(m.move_range || '').trim().toLowerCase() === 'melee')}
                onCastRequest={onCastRequest} onManagePP={onManagePP} pasivas={[]} recursos={recursos} setAbilityInfo={setAbilityInfo} setMoveInfo={setMoveInfo} tabPanel="moves" />
            )}
            {!puedeAtacar && (moves || []).filter(m => !soloMelee || String(m.move_range || '').trim().toLowerCase() === 'melee').length === 0 && (
              <p className="text-[13px] text-texto-2">{i18next.t('sala:CombatePanel.ningunAtaqueAplica')}</p>
            )}
          </div>
        ) : (<>
        {bloqueo && (
          <div role="status" className="mb-3 flex items-start gap-2 rounded-xl bg-aviso/15 px-3 py-2 text-[13px] text-aviso">
            <Ban size={16} className="shrink-0 mt-px" />
            <span><b>{i18next.t('sala:CombatePanel.noPuedeActuar')}</b> {i18next.t('sala:CombatePanel.ataquesMovimientosItemsY', { bloqueo })}</span>
          </div>
        )}

        <CabeceraPanel abrirFormula={() => abrirFormula()} estadosTitle={estadosTitle} hitDice={hitDice} inspirado={inspirado} onEstados={onEstados} onHeldItems={onHeldItems} onInspiradoInfo={onInspiradoInfo} onManageHitDice={onManageHitDice} onSwitch={onSwitch} recursos={recursos} skills={skills} switchLabel={switchLabel} switchSprite={switchSprite} v={v} />

        {/* HP: número grande, barra "HP" y pasos − / + (rojo baja, verde sube) */}
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setTeclado(true)} title={i18next.t('sala:ControlesDm.cambiarVida')}
            aria-label={i18next.t('sala:ControlesDm.cambiarVidaDe', { nombre: title, valor: v.hp, max: v.hpMax })}
            className="toque shrink-0 -ml-1 px-1 rounded-lg text-[34px] font-bold tracking-[-.03em] leading-none tabular-nums hover:bg-relleno transition-colors
                       underline decoration-dotted decoration-2 decoration-texto-2/60 underline-offset-[6px]">
            {v.hp}<small className="text-[15px] font-medium text-texto-2 tracking-normal">/{v.hpMax}</small>
          </button>
          {/* Barra de solo lectura: la vida se mueve de a un punto con − / +, o
              de una vez tocando el número */}
          <BarraHP valor={v.hp} max={v.hpMax ?? 0} className="flex-1 min-w-0" />
          <Paso onMenos={() => setHp(v.hp - 1)} onMas={() => setHp(v.hp + 1)}
            etiquetaMenos={i18next.t('sala:ControlesDm.quitar1', { nombre: title })} etiquetaMas={i18next.t('sala:ControlesDm.sumar1', { nombre: title })} className="shrink-0" />
        </div>
        {teclado && (
          <TecladoVida nombre={title} valor={v.hp ?? 0} max={v.hpMax ?? 0} onAplicar={d => setHp((v.hp ?? 0) + d)} onClose={() => setTeclado(false)} />
        )}
        {/* Experiencia del Pokémon dentro de su nivel (el entrenador no tiene EXP) */}
        {initial?.experiencia != null && initial?.level != null && (
          <BarraXP exp={initial.experiencia} nivel={initial.level} className="mt-2" />
        )}

        <ValoresPanel estados={estados} step={step} v={v} />

        {/* Movimientos (mismo comportamiento que el panel del master).
            Las pasivas van al final: sin PP ni Lanzar, solo su detalle. */}
        {((moves && moves.length > 0) || pasivas.length > 0 || skills.length > 0) && (
          <div className="mt-3 border-t border-separador pt-2">
            {/* Sin habilidades (control del entrenador) se muestra solo el título */}
            {skills.length === 0 ? (
              <p className="text-[12px] font-bold text-texto-2 uppercase tracking-widest mb-1.5">
                {recursos ? <>{i18next.t('sala:CombatePanel.bonus')}{' '} <span className="text-texto-2 normal-case">· {recursosTitulo}</span></> : i18next.t('sala:CombatePanel.moves')}
              </p>
            ) : (
              <div role="tablist" className="flex flex-wrap items-center gap-[2px] p-0.5 rounded-xl bg-relleno mb-2">
                {/* Seis pestañas por panel, a partes iguales según su texto. En
                    12 px y sin mayúsculas caben en una fila desde 360 px;
                    flex-wrap por si aun así no (pantallas de 320). */}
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
                  <button key={k} role="tab" aria-selected={tabPanel === k} onClick={() => setTabPanel(k)}
                    className={`toque flex-auto h-8 px-1.5 text-[13px] font-semibold rounded-[10px] transition-colors ${
                      tabPanel === k ? 'bg-elevada text-white shadow-[0_1px_3px_rgba(0,0,0,.3)]' : 'text-texto-2 hover:text-texto'}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            <TablasFicha skills={skills} tabPanel={tabPanel} v={v} />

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
              <WeaponPanel personajeId={personajeId} profs={weaponProfs}
                onAtacar={puedeAtacar ? (w) => { if (todasArmas.length) abrirFormula(w); else recargarArmas().then(() => abrirFormula(w)) } : null} bloqueo={bloqueoArma} />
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

            <ListaMovimientos attackBonos={attackBonos} bloqueo={bloqueoArma} soloMelee={soloMelee} vetoMovimiento={vetoMovimiento} castDisabled={castDisabled} moves={moves} onCastRequest={onCastRequest} onManagePP={onManagePP} pasivas={pasivas} recursos={recursos} setAbilityInfo={setAbilityInfo} setMoveInfo={setMoveInfo} tabPanel={tabPanel} />
          </div>
        )}

        {/* Efectividad de tipo (solo para el Pokémon) */}
        {v.typeId1 != null && (
          <div className="mt-3 border-t border-separador pt-3">
            <TypeEffectivenessView typeId1={v.typeId1} typeId2={v.typeId2} dark showTypes resisteExtra={v.resistenciaRuta} />
          </div>
        )}
        </>)}
      </div>

      {/* Beneficio del feat que otorga el recurso, abierto desde su nombre */}
      {featInfo && <FeatInfoModal feat={featInfo} theme="dark" onClose={() => setFeatInfo(null)} />}

      {/* Detalle del movimiento seleccionado */}
      {moveInfo && <MoveInfoModal m={moveInfo} attackBonos={attackBonos} onClose={() => setMoveInfo(null)} />}

      <FormulaEntrenador alternarEnUso={alternarEnUso} bonoRuta={bonoRuta} armaElegida={armaElegida} armasEquipadas={armasEquipadas} autoAtaque={autoAtaque} avisoArma={avisoArma} bloqueo={bloqueoArma || (soloMelee && Number(armaElegida?.weapon_type_is_ranged) === 1 ? soloMelee : null) || (soloMelee ? null : vetoDeAlcance('trainer', objetivo, alcanceDeArma(armaElegida)))} bonus={bonus} botonAtacar={botonAtacar} conProf={conProf} dado={dado} elegirArma={elegirArma} eligiendoArma={eligiendoArma} eligiendoStat={eligiendoStat} estados={estados} municionSel={municionSel} municiones={municiones} objetivo={objetivo} objetivos={objetivos} onAtaque={onAtaque} profManual={profManual} recursos={recursos} setArmaSel={setArmaSel} setAvisoArma={setAvisoArma} setBonus={setBonus} setDado={setDado} setDanoPend={setDanoPend} setEligiendoArma={setEligiendoArma} setEligiendoStat={setEligiendoStat} setMunicionSel={setMunicionSel} setMuniciones={setMuniciones} setObjetivo={setObjetivo} setProfManual={setProfManual} setStatManual={setStatManual} setVerFormula={setVerFormula} statSel={statSel} statsRef={statsRef} todasArmas={todasArmas} v={v} verFormula={verFormula} weaponProfs={weaponProfs} />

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
              <button onClick={() => setAbilityInfo(null)} aria-label={i18next.t('sala:CombatePanel.cerrar')} className="toque text-texto-2 hover:text-white shrink-0"><X size={18} /></button>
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
