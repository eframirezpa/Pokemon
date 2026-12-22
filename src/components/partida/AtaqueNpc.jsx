import { useEffect, useRef, useState } from 'react'
import i18next from 'i18next'
import { Crosshair, Megaphone, Shield, Check, Swords, ShieldAlert, X as Equis } from 'lucide-react'
import { apiFetch } from '../../api'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import Segmentado from '../ui/Segmentado'
import BotonDado, { AvisoDesventaja } from '../dados/BotonDado'
import ListaObjetivosDm from './ListaObjetivosDm'
import { desventajaDeCobertura, esObjetivoDe, vetoDeAlcance } from '../../lib/alcance'
import { useObjetivosDm } from '../../hooks/useObjetivosDm'
import { useAutoConfirmar } from '../../hooks/useAutoConfirmar'
import { fichaDeDetalle, fichaEfectiva, signo } from '../../lib/npcFicha'
import { accionesDe, calcularAtaque, gruposDeDano, idDeArma, textoDeDano, totalDeDano } from '../../lib/npcAcciones'
import { armaFx } from '../../lib/armasFx'
import { desventajaAtaque, desventajaSalvacion, danoMenorDeDos } from '../../lib/estados'
import { clavePokemon, clavePersonaje, claveCampo } from '../../lib/efectos'
import { detalleDm } from '../../lib/desglose'

// Id de cada salvación pedida: su respuesta trae el mismo
const nuevoIdSalvacion = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const MODOS = [{ valor: 'normal', etiqueta: 'Normal' }, { valor: 'ventaja', etiqueta: 'Ventaja' }, { valor: 'desventaja', etiqueta: 'Desventaja' }]

/**
 * Ataque de un NPC del DM contra un jugador, con las cuentas de un entrenador:
 * tirada = d20 + modificador del stat + proficiencia contra la AC del objetivo;
 * daño = los dados de la acción + el modificador (doble de dados con crítico).
 * Las acciones con salvación (DC y daño) se la piden al jugador, y si la
 * supera hace la mitad o nada, según diga la acción.
 *
 * Las acciones salen del texto de su plantilla (lib/npcAcciones.js); los
 * números, de la ficha del NPC (lib/npcFicha.js), así que lo que el DM le haya
 * editado cuenta. Con "Daño automático" apagado solo se anuncia.
 *
 *   npc:           entrada del campo { uid, master_npc_id, name, hidden, avatar, estados }
 *   accionInicial: si se llega desde la ficha con la acción ya elegida
 *   detalle:       la ficha ya cargada (/master/npc/:id), si quien abre la tiene
 */
export default function AtaqueNpc({ partidaId, npc, accionInicial = null, detalle = null, presentes = [], invocados = {},
                                    onAnunciar, onAplicado, onCerrar, onSoloAnunciar,
                                    sendSalvacionPedida = null, salvacionResultado = null, restarVida = true,
                                    clima = null, onDeshacer = null, oportunidad = null }) {
  const [datos, setDatos] = useState(detalle)
  const [fallo, setFallo] = useState(false)
  const [accion, setAccion] = useState(accionInicial)
  const [paso, setPaso] = useState(accionInicial ? 'objetivo' : 'accion')   // accion · objetivo · tirada · acierto · salvacion · dano · listo
  const [objetivo, setObjetivo] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [tirada, setTirada] = useState(null)        // { d20, total, critico, pifia }
  const [salvacion, setSalvacion] = useState(null)  // 'fallo' | 'mitad'
  const [idSalvacion, setIdSalvacion] = useState(null)
  const [resumen, setResumen] = useState('')
  const { listo, objetivos, cargarObjetivo } = useObjetivosDm({ partidaId, presentes, invocados, clima })

  useEffect(() => {
    if (datos) return
    let vigente = true
    apiFetch(`/master/npc/${npc.master_npc_id}`).then(r => (r.ok ? r.json() : Promise.reject(new Error(i18next.t('sala:AtaqueNpc.sinFicha')))))
      .then(d => { if (vigente) setDatos(d) }).catch(() => { if (vigente) setFallo(true) })
    return () => { vigente = false }
  }, [datos, npc.master_npc_id])

  const nombreAtacante = npc.hidden ? i18next.t('comun:nombres.alguien') : npc.name
  const efectiva = datos ? fichaEfectiva(fichaDeDetalle(datos)) : null
  const acciones = datos ? accionesDe(datos.monster) : []
  const calc = accion && datos ? calcularAtaque(accion, datos.monster, efectiva) : null
  const contra = objetivo ? (objetivo.tipo === 'pokemon' ? `${objetivo.nombre} (de ${objetivo.dueno})` : objetivo.nombre) : null
  const desvAtaque = desventajaAtaque(npc.estados)
  const menorDeDos = danoMenorDeDos(npc.estados)

  // Desglose de las tiradas de este ataque: sale una vez, en la siguiente línea
  const desgloseRef = useRef({})
  const sacarDetalle = () => { const d = detalleDm(desgloseRef.current); desgloseRef.current = {}; return d || null }

  const anunciar = (texto, extra = {}) => {
    const sprite = npc.hidden ? null : `/avatars/${npc.avatar}`
    // Con arma, la misma animación que el ataque de un entrenador
    const arma = accion?.ataque ? armaFx({
      weapon_type_name_id: idDeArma(accion), weapon_type_is_ranged: accion.ataque.alcance === 'ranged',
      weapon_type_damage_type: accion.ataque.dano?.tipo,
    }) : null
    onAnunciar?.(texto, {
      pokemonName: npc.name, moveName: accion?.nombre, hidden: !!npc.hidden, sprite, arma, objetivo: contra,
      origenClave: claveCampo(npc.uid),
      objetivoClave: objetivo ? (objetivo.tipo === 'trainer' ? clavePersonaje(objetivo.id_personaje) : clavePokemon(objetivo.id_personaje_pokemon)) : null,
      ...extra,
    }, sacarDetalle())
  }

  const terminar = (texto, extra) => { anunciar(texto, extra); setResumen(texto); setPaso('listo') }

  const elegirAccion = (a) => { setAccion(a); setPaso('objetivo') }
  const elegirObjetivo = async (o) => {
    setCargando(true)
    try {
      const completo = await cargarObjetivo(o)
      setObjetivo(completo); setTirada(null); setSalvacion(null)
      if (accion.ataque) setPaso('tirada')
      else { pedirSalvacion(completo); setPaso('salvacion') }
    } catch { /* sin ficha no se puede seguir: queda en el selector */ } finally { setCargando(false) }
  }

  // ── Salvación del objetivo (acciones con DC) ──
  const atributoSalv = accion?.salvacion?.atributo || ''
  const bonoSalvDe = (obj) => {
    const sv = (obj?.saves || []).find(x => x.key === atributoSalv)
    return sv ? (Number(sv.mod) || 0) + (sv.prof ? (obj.prof || 2) : 0) : 0
  }
  const pedirSalvacion = (obj) => {
    const id = nuevoIdSalvacion()
    setIdSalvacion(id)
    sendSalvacionPedida?.({ id, personaje_id: obj.id_personaje, de_entrenador: obj.tipo === 'trainer',
      objetivo: obj.tipo === 'pokemon' ? `${obj.nombre} (de ${obj.dueno})` : obj.nombre,
      atacante: nombreAtacante, move: accion.nombre, atributo: atributoSalv, dc: accion.salvacion.dc, bono: bonoSalvDe(obj),
      desventaja: desventajaSalvacion(obj.estados, atributoSalv) })
  }
  // Ataque de oportunidad (desde el mapa): elegida la acción, el objetivo es quien se alejó, sin medir el alcance
  const deOportunidad = oportunidad ? objetivos.find(o => esObjetivoDe(o, oportunidad)) : null
  const yaElegido = useRef(null)
  useEffect(() => {
    if (!deOportunidad || !datos || !accion || paso !== 'objetivo' || yaElegido.current === accion) return
    yaElegido.current = accion
    elegirObjetivo(deOportunidad)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por acción elegida
  }, [deOportunidad, datos, accion, paso])
  const respuesta = salvacionResultado && salvacionResultado.id === idSalvacion ? salvacionResultado : null
  const textoTiradaSalv = respuesta ? i18next.t('sala:AtaqueNpc.sacoD20', { total: respuesta.total, d20: respuesta.d20, v: respuesta.bono >= 0 ? '+' : '−', v2: Math.abs(respuesta.bono) }) : ''

  // ── Daño aplicado ──
  const aplicar = async (dano, detalleTexto, extra = {}) => {
    const cur = Number(objetivo.hp) || 0
    const nuevo = Math.max(0, cur - dano)
    const url = objetivo.tipo === 'trainer'
      ? `/personaje/${objetivo.id_personaje}/combate`
      : `/personaje/${objetivo.id_personaje}/pokemon/${objetivo.id_personaje_pokemon}/combate`
    // Con "Daño automático" apagado se anuncia igual, pero la vida no se toca
    if (restarVida && dano > 0) {
      const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: -dano }) }).then(r => r.ok).catch(() => false)
      if (ok) onDeshacer?.({ texto: i18next.t('sala:AtaqueNpc.deDanoDeA', { dano, nombre: accion.nombre, contra }), url, dano })
    }
    const textoDano = dano <= 0 ? i18next.t('sala:AtaqueNpc.sinDano') : restarVida ? i18next.t('sala:AtaqueNpc.deDanoVida', { dano, cur, nuevo }) : i18next.t('sala:AtaqueNpc.deDano', { dano })
    terminar(i18next.t('sala:AtaqueNpc.usoContra', { nombreAtacante, nombre: accion.nombre, contra, detalleTexto, textoDano }), { dano, ...extra })
    onAplicado?.()
  }

  // ── Pasos ──
  const pieAtras = (a) => <div className="flex justify-start"><Boton variante="plano" tamano="sm" onClick={a}>{i18next.t('sala:AtaqueNpc.atras')}</Boton></div>

  if (fallo) {
    return (
      <Hoja titulo={i18next.t('sala:AtaqueNpc.ataqueDelNpc')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">{i18next.t('sala:AtaqueNpc.noSePudoLeer', { name: npc.name })}</p>
        <div className="mt-4"><Boton tamano="lg" variante="tintado" onClick={() => { onSoloAnunciar?.(); onCerrar() }}><Megaphone size={16} /> {' '}{i18next.t('sala:AtaqueNpc.soloAnunciarQueAtaco')}</Boton></div>
      </Hoja>
    )
  }

  if (paso === 'listo') {
    return (
      <Hoja titulo={i18next.t('sala:AtaqueNpc.resuelto')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">{resumen}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante="tintado" onClick={() => { setObjetivo(null); setAccion(null); setTirada(null); setSalvacion(null); setPaso('accion') }}>
            <Swords size={16} /> {' '}{i18next.t('sala:AtaqueNpc.otraAccion')}
          </Boton>
          <Boton onClick={onCerrar}><Check size={16} /> {' '}{i18next.t('sala:AtaqueNpc.listo')}</Boton>
        </div>
        <p className="text-[12px] text-texto-2 mt-2">{i18next.t('sala:AtaqueNpc.conMultiataqueOUn')}</p>
      </Hoja>
    )
  }

  if (paso === 'tirada' && accion && objetivo && calc) {
    return <TiradaAtaque key={`${accion.titulo}-${objetivo.clave}`} accion={accion} calc={calc} contra={contra} objetivo={objetivo}
      desventaja={desvAtaque || (accion.ataque?.alcance !== 'melee' ? desventajaDeCobertura(objetivo, { tipo: 'distancia' }) : null)} onAtras={() => setPaso('objetivo')} onCerrar={onCerrar}
      onTirar={(t) => {
        desgloseRef.current = { ataque: { total: t.total, desglose: t.desglose } }
        setTirada(t)
        // Sin AC en su ficha (personaje sin armadura ni AC guardada): decide el DM
        if (objetivo.ac == null && !t.critico && !t.pifia) { setPaso('acierto'); return }
        seguir(t, t.critico || (!t.pifia && t.total >= objetivo.ac))
      }} />
  }

  function seguir(t, acerto) {
    const ac = objetivo.ac ?? '—'
    if (!acerto) {
      terminar(`${nombreAtacante} usó ${accion.nombre} contra ${contra}: falló${t.pifia ? ' (¡pifia!)' : ''} (ataque ${t.total} vs AC ${ac})`, { ataque: t.total, pifia: t.pifia })
      return
    }
    if (!accion.ataque.dano) {
      terminar(`${nombreAtacante} usó ${accion.nombre} contra ${contra}: acertó${t.critico ? ' ¡crítico!' : ''} (ataque ${t.total} vs AC ${ac})`, { ataque: t.total, critico: t.critico })
      return
    }
    setPaso('dano')
  }

  if (paso === 'acierto' && tirada) {
    return (
      <Hoja titulo={i18next.t('sala:AtaqueNpc.acerto')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">{i18next.t('sala:AtaqueNpc.ataque')}{' '} <b className="tabular-nums">{tirada.total}</b> {' '}{i18next.t('sala:AtaqueNpc.contra')}{' '} <b>{contra}</b>.</p>
        <p className="text-[13px] text-texto-2 mt-1">{i18next.t('sala:AtaqueNpc.suFichaNoTiene')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante="tintado" onClick={() => seguir(tirada, false)}><Equis size={16} /> {' '}{i18next.t('sala:AtaqueNpc.fallo')}</Boton>
          <Boton onClick={() => seguir(tirada, true)}><Check size={16} /> {' '}{i18next.t('sala:AtaqueNpc.acerto2')}</Boton>
        </div>
      </Hoja>
    )
  }

  if (paso === 'salvacion' && accion?.salvacion && objetivo) {
    const sv = accion.salvacion
    const supera = respuesta ? respuesta.total >= sv.dc : null
    const bono = bonoSalvDe(objetivo)
    const resolver = (resultado) => {
      if (resultado === 'nada') {
        terminar(i18next.t('sala:AtaqueNpc.usoContraSuperoLa', { nombreAtacante, nombre: accion.nombre, contra, atributoSalv, dc: sv.dc, textoTiradaSalv }))
        return
      }
      setSalvacion(resultado); setPaso('dano')
    }
    return (
      <Hoja titulo={i18next.t('sala:AtaqueNpc.tiradaDeSalvacion')} z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}>
        <p className="text-[15px]">
          <b>{accion.nombre}</b>: <b>{contra}</b> {' '}{i18next.t('sala:AtaqueNpc.tiraSalvacionDe')}{' '} <b>{atributoSalv}</b> {' '}{i18next.t('sala:AtaqueNpc.contra')}{' '} <b>DC {sv.dc}</b>
          <span className="text-texto-2"> ({signo(bono)})</span>.
        </p>
        {respuesta ? (
          <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
            {i18next.t('sala:AtaqueNpc.sacoD202', { total: respuesta.total, d20: respuesta.d20, v: respuesta.bono >= 0 ? '+' : '−', v2: Math.abs(respuesta.bono) })}{' '} {supera ? i18next.t('sala:AtaqueNpc.laSupero') : i18next.t('sala:AtaqueNpc.laFallo')}
          </p>
        ) : (
          <p className="mt-3 text-[13px] text-texto-2">{i18next.t('sala:AtaqueNpc.esperandoLaTiradaDel')}</p>
        )}
        <div className="mt-4 space-y-2">
          {(!respuesta || !supera) && (
            <Boton tamano="lg" variante={respuesta ? 'relleno' : 'tintado'} onClick={() => resolver('fallo')}>
              <Equis size={18} /> {' '}{i18next.t('sala:AtaqueNpc.laFalloDanoCompleto')}
            </Boton>
          )}
          {(!respuesta || supera) && (
            <Boton tamano="lg" variante={respuesta ? 'relleno' : 'tintado'} onClick={() => resolver(sv.mitad ? 'mitad' : 'nada')}>
              <Check size={18} /> {' '}{i18next.t('sala:AtaqueNpc.laSupero2')}{' '} {sv.mitad ? i18next.t('sala:AtaqueNpc.mitadDeDano') : i18next.t('sala:AtaqueNpc.sinDano')}
            </Boton>
          )}
        </div>
        <p className="text-[12px] text-texto-2 mt-3">{i18next.t('sala:AtaqueNpc.lasCondicionesQuePonga')}</p>
      </Hoja>
    )
  }

  if (paso === 'dano' && accion && objetivo) {
    const esAtaque = !!accion.ataque
    const fuente = esAtaque ? accion.ataque : { dano: accion.salvacion.dano, extra: [] }
    const mod = esAtaque ? calc.modDano : accion.salvacion.dano.mod
    return <DanoNpc key={`${accion.titulo}-${objetivo.clave}-${tirada?.total ?? 's'}`} accion={accion} fuente={fuente} mod={mod}
      statKey={esAtaque ? calc.stat.toUpperCase() : null} critico={!!tirada?.critico} mitad={salvacion === 'mitad'} menorDeDos={menorDeDos}
      contra={contra} restarVida={restarVida} onCerrar={onCerrar}
      onConfirmar={(r) => {
        desgloseRef.current.dano = { total: r.total, desglose: r.desglose }
        const final = salvacion === 'mitad' ? Math.floor(r.total / 2) : r.total
        const partes = esAtaque
          ? `acertó${tirada.critico ? ' ¡crítico!' : ''} (ataque ${tirada.total} vs AC ${objetivo.ac ?? '—'})`
          : salvacion === 'mitad'
            ? i18next.t('sala:AtaqueNpc.superoLaSalvacionDe', { atributoSalv, dc: accion.salvacion.dc, textoTiradaSalv })
            : i18next.t('sala:AtaqueNpc.falloLaSalvacionDe', { atributoSalv, dc: accion.salvacion.dc, textoTiradaSalv })
        aplicar(final, partes, { critico: !!tirada?.critico, ataque: tirada?.total })
      }} />
  }

  if (paso === 'objetivo' && accion) {
    return (
      <Hoja z="z-[126]" ancho="sm:max-w-md" onClose={onCerrar} pie={accionInicial ? null : pieAtras(() => setPaso('accion'))}
        titulo={<span className="flex items-center gap-2"><Crosshair size={18} className="text-tinte" /> {accion.nombre}</span>}>
        <p className="text-[13px] text-texto-2 -mt-1 mb-3">{npc.name}{npc.hidden ? i18next.t('sala:AtaqueNpc.oculto') : ''} {' '}{i18next.t('sala:AtaqueNpc.contraQuien')}</p>
        <ListaObjetivosDm objetivos={objetivos} listo={listo} deshabilitado={cargando || !datos} onElegir={elegirObjetivo}
          veto={o => (oportunidad
            ? (esObjetivoDe(o, oportunidad) ? null : i18next.t('sala:AtaqueDm.soloQuienSeAleja'))
            : vetoDeAlcance({ campo: npc.uid }, o, accion.ataque?.alcance === 'melee' ? { tipo: 'melee', ft: 5 } : null))} />
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[12px] text-texto-2"><Shield size={12} /> {' '}{i18next.t('sala:AtaqueNpc.laAcSeLee')}</span>
          <Boton variante="tintado" tamano="sm" onClick={() => { anunciar(`${nombreAtacante} ha usado ${accion.nombre}`, { objetivo: null }); onCerrar() }}>
            <Megaphone size={14} /> {' '}{i18next.t('sala:AtaqueNpc.soloAnunciar')}
          </Boton>
        </div>
      </Hoja>
    )
  }

  // Paso 1: qué acción usa
  // En una oportunidad solo valen los ataques cuerpo a cuerpo
  const tirables = acciones.filter(a => a.automatica && (!oportunidad || a.ataque?.alcance === 'melee'))
  const informativas = acciones.filter(a => !a.automatica)
  return (
    <Hoja z="z-[126]" ancho="sm:max-w-md" onClose={onCerrar}
      titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {npc.name}</span>}>
      {!datos ? (
        <p className="text-[13px] text-texto-2">{i18next.t('sala:AtaqueNpc.leyendoSuFicha')}</p>
      ) : (
        <>
          <AvisoDesventaja motivo={desvAtaque} texto={i18next.t('sala:AtaqueNpc.atacaConDesventaja')} className="mb-2 !text-left" />
          {tirables.length === 0 && <p className="text-[13px] text-texto-2 mb-2">{i18next.t('sala:AtaqueNpc.suPlantillaNoTrae')}</p>}
          <ul className="rounded-xl bg-superficie divide-y divide-separador overflow-hidden">
            {tirables.map((a, i) => {
              const c = calcularAtaque(a, datos.monster, efectiva)
              return (
                <li key={i}>
                  <button type="button" onClick={() => elegirAccion(a)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-relleno">
                    <span className="w-8 h-8 rounded-full bg-relleno grid place-items-center shrink-0 text-tinte">
                      {a.salvacion ? <ShieldAlert size={16} /> : <Swords size={16} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold truncate">
                        {a.nombre}{a.uso && <span className="ml-1.5 text-[11px] font-semibold text-tinte">{a.uso}</span>}
                      </span>
                      <span className="block text-[12px] text-texto-2 truncate tabular-nums">
                        {c ? i18next.t('sala:AtaqueNpc.alAtaque', { v: signo(c.bono), v2: a.ataque.dano ? ` · ${textoDeDano(a.ataque, c.modDano)}` : '' })
                           : `Salvación de ${a.salvacion.atributo} DC ${a.salvacion.dc} · ${textoDeDano({ dano: a.salvacion.dano })}${a.salvacion.mitad ? i18next.t('sala:AtaqueNpc.mitadSiLaSupera') : ''}`}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {informativas.length > 0 && (
            <details className="mt-3">
              <summary className="text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 cursor-pointer">
                {i18next.t('sala:AtaqueNpc.otrasAccionesLasResuelves', { length: informativas.length })}
              </summary>
              <div className="mt-2 space-y-2">
                {informativas.map((a, i) => (
                  <p key={i} className="text-[13px] leading-snug"><b>{a.titulo}.</b> <span className="text-texto-2">{a.descripcion}</span></p>
                ))}
              </div>
            </details>
          )}
        </>
      )}
      <div className="mt-3 flex justify-end">
        <Boton variante="tintado" tamano="sm" onClick={() => { onSoloAnunciar?.(); onCerrar() }}>
          <Megaphone size={14} /> {' '}{i18next.t('sala:AtaqueNpc.soloAnunciarQueAtaco')}
        </Boton>
      </div>
    </Hoja>
  )
}

/* Tirada de ataque: d20 (dado de la app o a mano) + bono, contra la AC */
function TiradaAtaque({ accion, calc, contra, objetivo, desventaja, onTirar, onAtras, onCerrar }) {
  const [d20, setD20] = useState('')
  // Sus estados (envenenado…) dan desventaja; "Ventaja" es para cosas como Deadly Aim
  const [modo, setModo] = useState(desventaja ? 'desventaja' : 'normal')
  const n = Number(d20)
  const valido = d20 !== '' && Number.isInteger(n) && n >= 1 && n <= 20
  const total = valido ? n + calc.bono : null
  const confirmar = () => { if (valido) onTirar({ d20: n, total, critico: n === 20, pifia: n === 1, desglose: {
    d20: n, stat: calc.stat.toUpperCase(), mod: calc.mod, prof: calc.prof, bono: calc.bono - calc.mod - calc.prof,
    ventaja: modo === 'ventaja', desventaja: modo === 'desventaja' && (desventaja || true),
  } }) }
  const auto = useAutoConfirmar(valido, confirmar)
  return (
    <Hoja z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}
      titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {accion.nombre}</span>}
      pie={<div className="flex items-center justify-between gap-2">
        <Boton variante="plano" tamano="sm" onClick={onAtras}>{i18next.t('sala:AtaqueNpc.atras')}</Boton>
        <Boton disabled={!valido} onClick={confirmar}>{i18next.t('sala:AtaqueNpc.atacar')}</Boton>
      </div>}>
      <p className="text-[13px] text-texto-2 -mt-1">
        {i18next.t('sala:AtaqueNpc.contra2')}{' '} <b className="text-texto">{contra}</b>{objetivo.ac != null && <> · AC <b className="text-texto tabular-nums">{objetivo.ac}</b>{objetivo.acNota ? ` (${objetivo.acNota})` : ''}</>}
      </p>
      <Segmentado opciones={MODOS} valor={modo} onChange={(m) => { auto.desarmar(); setModo(m) }} className="mt-3" etiqueta={i18next.t('sala:AtaqueNpc.ventajaODesventaja')} />
      {modo === 'desventaja' && <AvisoDesventaja motivo={desventaja || i18next.t('sala:AtaqueNpc.elegidaPorElDm')} className="mt-2" />}
      <div className="mt-3 flex items-center justify-center gap-2 font-bold">
        <input type="number" min={1} max={20} inputMode="numeric" value={d20} placeholder="1d20" aria-label={i18next.t('sala:AtaqueNpc.resultadoDelD20')}
          onChange={e => { auto.desarmar(); setD20(e.target.value) }}
          className="w-20 h-12 rounded-xl bg-relleno text-center text-[22px] tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
        <BotonDado notacion="1d20" usar="dado" etiqueta={i18next.t('sala:AtaqueNpc.ataque2', { nombre: accion.nombre })} className="!w-12 !h-12 !rounded-xl"
          modo={modo === 'normal' ? null : modo} motivo={modo === 'desventaja' ? desventaja : null}
          onResultado={v => { setD20(String(v)); auto.armar() }} />
        <span className="text-[22px] tabular-nums text-texto-2">{signo(calc.bono)}</span>
        <span className="text-[22px] text-texto-2">=</span>
        <span className="text-[26px] tabular-nums text-tinte min-w-10 text-center">{total ?? '—'}</span>
      </div>
      <p className="text-center text-[12px] text-texto-2 mt-2">
        {i18next.t('sala:AtaqueNpc.proficiencia', { v: calc.stat.toUpperCase() })}{modo !== 'normal' && ` · con ${modo}: tira dos d20 y usa el ${modo === 'ventaja' ? i18next.t('sala:AtaqueNpc.mayor') : i18next.t('sala:AtaqueNpc.menor')}`}
      </p>
      {valido && n === 20 && <p className="text-center text-[13px] font-bold text-tinte mt-1">{i18next.t('sala:AtaqueNpc.criticoAciertaYDobla')}</p>}
      {valido && n === 1 && <p className="text-center text-[13px] font-bold text-peligro mt-1">{i18next.t('sala:AtaqueNpc.pifiaFallaSinImportar')}</p>}
    </Hoja>
  )
}

/* Daño: un campo por cada grupo de dados (el del arma y los extra), más el modificador */
function DanoNpc({ accion, fuente, mod, statKey, critico, mitad, menorDeDos, contra, restarVida, onConfirmar, onCerrar }) {
  const grupos = gruposDeDano(fuente, critico)
  const [valores, setValores] = useState({})
  const [adicional, setAdicional] = useState('')
  const r = totalDeDano(grupos, valores, mod, adicional)
  const final = r ? (mitad ? Math.floor(r.total / 2) : r.total) : null
  const confirmar = () => { if (r) onConfirmar({ ...r, desglose: {
    tiradas: grupos.map(g => ({ notacion: g.notacion, valor: valores[g.clave] })), stat: statKey, mod, adicional: r.adicional, desventaja: menorDeDos,
  } }) }
  // Con el dado de la app, al completar el último grupo se sigue solo
  const auto = useAutoConfirmar(!!r, confirmar, 900)
  return (
    <Hoja z="z-[126]" ancho="sm:max-w-sm" onClose={onCerrar}
      titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {' '}{i18next.t('sala:AtaqueNpc.dano', { nombre: accion.nombre })}</span>}
      pie={<div className="flex items-center justify-end gap-2">
        <Boton variante="plano" tamano="sm" onClick={() => onConfirmar({ total: 0, dados: 0, mod: 0, adicional: 0 })}>{i18next.t('sala:AtaqueNpc.sinDano2')}</Boton>
        <Boton disabled={!r} onClick={confirmar}>{restarVida ? i18next.t('sala:AtaqueNpc.aplicar') : i18next.t('sala:AtaqueNpc.anunciar')} {final != null ? i18next.t('sala:AtaqueNpc.deDano2', { final }) : i18next.t('sala:AtaqueNpc.dano2')}</Boton>
      </div>}>
      <p className="text-[13px] text-texto-2 -mt-1">{i18next.t('sala:AtaqueNpc.contra2')}{' '} <b className="text-texto">{contra}</b></p>
      {critico && <p className="text-center text-[11px] font-black uppercase tracking-widest text-tinte mt-2">{i18next.t('sala:AtaqueNpc.golpeCriticoDobleDe')}</p>}
      {mitad && <p className="text-center text-[12px] font-semibold text-texto-2 mt-2">{i18next.t('sala:AtaqueNpc.superoLaSalvacionRecibe')}</p>}
      <AvisoDesventaja motivo={menorDeDos} texto={i18next.t('sala:AtaqueNpc.tiraDosVecesY')} className="mt-2" />
      <div className="mt-3 space-y-2">
        {grupos.map(g => {
          const txt = valores[g.clave] ?? ''
          const v = Number(txt)
          const fuera = txt !== '' && (!Number.isInteger(v) || v < g.min || v > g.max)
          return (
            <div key={g.clave} className="flex items-center gap-2">
              <span className="flex-1 min-w-0 text-[13px] truncate"><b className="tabular-nums">{g.notacion}</b> <span className="text-texto-2">{g.tipo}</span></span>
              <input type="number" inputMode="numeric" value={txt} placeholder={`${g.min}–${g.max}`} aria-label={i18next.t('sala:AtaqueNpc.dano3', { notacion: g.notacion, v: g.tipo || '' })}
                onChange={e => { auto.desarmar(); setValores(x => ({ ...x, [g.clave]: e.target.value })) }}
                className={`w-20 h-10 rounded-xl bg-relleno text-center text-[17px] font-bold tabular-nums focus:outline-none focus:ring-2 ${fuera ? 'ring-2 ring-peligro/60' : 'focus:ring-tinte/50'}`} />
              <BotonDado notacion={g.notacion} usar="dado" etiqueta={i18next.t('sala:AtaqueNpc.dano4', { v: g.tipo || '', nombre: accion.nombre })} className="!w-10 !h-10 !rounded-xl"
                menorDeDos={!!menorDeDos} motivo={menorDeDos}
                onResultado={x => { setValores(y => ({ ...y, [g.clave]: String(x) })); auto.armar() }} />
            </div>
          )
        })}
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0 text-[13px] text-texto-2 truncate">{i18next.t('sala:AtaqueNpc.modificador', { v: statKey ? ` (${statKey})` : '' })}</span>
          <span className="w-20 h-10 rounded-xl bg-superficie grid place-items-center text-[17px] font-bold tabular-nums">{signo(mod)}</span>
          <span className="w-10" />
        </div>
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0 text-[13px] text-texto-2 truncate" title={i18next.t('sala:AtaqueNpc.danoDeUnaAccion')}>{i18next.t('sala:AtaqueNpc.danoAdicional')}</span>
          <input type="number" inputMode="numeric" min={0} value={adicional} placeholder="0" aria-label={i18next.t('sala:AtaqueNpc.danoAdicional')}
            onChange={e => { auto.desarmar(); setAdicional(e.target.value) }}
            className="w-20 h-10 rounded-xl bg-relleno text-center text-[17px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
          <span className="w-10" />
        </div>
      </div>
      <p className="mt-3 text-center text-[13px] text-texto-2">
        {i18next.t('sala:AtaqueNpc.total')}{' '} <b className="text-[22px] text-peligro tabular-nums align-middle">{final ?? '—'}</b>
        {mitad && r && <span> {' '}{i18next.t('sala:AtaqueNpc.mitadDe', { total: r.total })}</span>}
      </p>
    </Hoja>
  )
}
