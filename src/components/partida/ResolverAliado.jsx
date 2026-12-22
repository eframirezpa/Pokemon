import { useEffect, useRef, useState } from 'react'
import i18next from 'i18next'
import { ShieldAlert, Swords, Check, X as Equis } from 'lucide-react'
import { apiFetch } from '../../api'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import { leerFichaObjetivo } from '../../hooks/useObjetivosDm'
import { relacionContra, danoTrasRelacion, etiquetaRelacion, conResistenciaExtra } from '../../lib/objetivos'
import { effectivenessByNames } from '../../lib/typeEffect'

const t = (k, o) => i18next.t(`sala:ResolverAliado.${k}`, o)
const nuevoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

/**
 * Fuego amigo: el ataque de área de un jugador alcanzó a un compañero (o a su Pokémon). Lo resuelve el DM,
 * como todo lo demás: con tirada de ataque se compara con la AC de la ficha; con salvación se le pide al
 * dueño —igual que cuando ataca el DM— y mientras llega el DM puede decidir a mano.
 *
 *   a.objetivo: { tipo: 'aliado', de: 'trainer' | 'pokemon', id_personaje, id_personaje_pokemon, nombre }
 */
export default function ResolverAliado({ a, efect, clima, danoAuto, anunciar, responder, consumir, pedirSalvacion, salvacionResultado, avisarParty }) {
  const o = a.objetivo
  const [ficha, setFicha] = useState(null)        // la del objetivo, o { error: true }
  const [idSalv, setIdSalv] = useState(null)
  const hecho = useRef(false)
  const conSalvacion = a.ataque == null && a.dificultad != null
  const attr = String(a.saveAttr || '').trim().toUpperCase()
  const nombre = o.nombre || t('elAliado')

  useEffect(() => {
    if (!efect) return
    let vigente = true
    leerFichaObjetivo({ tipo: o.de === 'pokemon' ? 'pokemon' : 'trainer', id_personaje: o.id_personaje, id_personaje_pokemon: o.id_personaje_pokemon, nombre: o.nombre }, efect, clima)
      .then(f => { if (vigente) setFicha(f) }).catch(() => { if (vigente) setFicha({ error: true }) })
    return () => { vigente = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por ataque (el componente lleva key)
  }, [efect])
  const lista = !!ficha && !ficha.error

  // Daño tras la efectividad de tipo (solo contra un Pokémon y con movimiento o proyectil elemental)
  const danoContra = () => {
    if (a.dano == null || a.curacion) return { dano: 0, extra: '' }
    if ((a.tipoAtaque !== 'move' && !a.moveType) || !lista || !ficha.tipos?.length) return { dano: a.dano, extra: '' }
    const rel = relacionContra(conResistenciaExtra(effectivenessByNames(efect, ficha.tipos[0], ficha.tipos[1]), ficha.resistenciaRuta), a.moveType)
    const et = etiquetaRelacion(rel)
    return { dano: danoTrasRelacion(a.dano, rel), extra: et ? ` (${et})` : '' }
  }

  const finalizar = async (acierto, dano, extra = '') => {
    if (hecho.current) return
    hecho.current = true
    const final = Math.max(0, Math.floor(Number(dano) || 0))
    if (acierto && final > 0 && danoAuto) {
      const url = o.de === 'pokemon' ? `/personaje/${o.id_personaje}/pokemon/${o.id_personaje_pokemon}/combate` : `/personaje/${o.id_personaje}/combate`
      await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: -final }) }).catch(() => {})
      avisarParty?.()
    }
    // El estado del movimiento no se pone solo sobre un compañero: se recuerda
    const nota = acierto && a.estadoMov ? t('estadoAMano') : ''
    const conDano = acierto && final > 0 ? i18next.t('sala:ResolverAtaques.deDano', { final }) : ''
    anunciar(`${t('fuegoAmigo')}: ${a.quien} ${acierto ? i18next.t('sala:ResolverAtaques.acertoA') : i18next.t('sala:ResolverAtaques.falloContra')} ${nombre}${extra}${conDano}${nota}`)
    responder({ id: a.id, user_id: a.user_id, acierto,
      texto: acierto ? t('leDisteA', { nombre, dano: final > 0 ? i18next.t('sala:ResolverAtaques.deDano2', { final }) : '' }) : t('noLeDisteA', { nombre }) })
    consumir(a.id)
  }

  // Con tirada de ataque y AC en la ficha, o sin tirada ni salvación, se resuelve solo
  useEffect(() => {
    if (!lista || hecho.current || conSalvacion) return
    const d = danoContra()
    if (a.ataque == null) { finalizar(true, d.dano, d.extra); return }
    if (ficha.ac == null && !a.critico && !a.pifia) return
    const acierto = !!a.critico || (!a.pifia && a.ataque >= ficha.ac)
    finalizar(acierto, d.dano, acierto ? `${a.critico ? ' ¡crítico!' : ''}${d.extra}` : (a.pifia ? ' (¡pifia!)' : ''))
  })

  // Salvación: se le pide al dueño en cuanto se lee su ficha
  useEffect(() => {
    if (!lista || !conSalvacion || idSalv) return
    const sv = (ficha.saves || []).find(x => x.key === attr)
    const id = nuevoId()
    setIdSalv(id)
    pedirSalvacion?.({ id, personaje_id: o.id_personaje, de_entrenador: o.de !== 'pokemon', objetivo: nombre, atacante: a.quien,
      move: a.move, atributo: attr, dc: a.dificultad, bono: sv ? (Number(sv.mod) || 0) + (sv.prof ? (ficha.prof || 2) : 0) : 0, desventaja: null, ventaja: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, con la ficha ya leída
  }, [lista])

  if (!ficha) return null
  const d = danoContra()
  const respuesta = salvacionResultado && idSalv && salvacionResultado.id === idSalv ? salvacionResultado : null
  const supera = respuesta ? Number(respuesta.total) >= Number(a.dificultad) : null
  const tirada = respuesta ? i18next.t('sala:ResolverAtaques.salvacion', { total: respuesta.total }) : ''
  const cuanto = (n) => (n > 0 ? t('nDeDano', { n }) : t('sinDano'))

  // Sin ficha o sin AC: decide el DM
  if (!conSalvacion) {
    return (
      <Hoja z="z-[124]" ancho="sm:max-w-sm"
        titulo={<span className="flex items-center gap-2"><Swords size={18} className="text-tinte" /> {t('fuegoAmigo')}</span>}>
        <p className="text-[15px]"><b>{a.quien}</b> {t('alcanzoA')} <b>{nombre}</b> {i18next.t('sala:ResolverAtaques.con', { move: a.move })}
          {a.ataque != null && <> · {i18next.t('sala:ResolverAtaques.ataque')} <b className="tabular-nums">{a.ataque}</b></>}</p>
        <p className="text-[13px] text-texto-2 mt-1">{t('sinAc')} {cuanto(d.dano)}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Boton variante="tintado" onClick={() => finalizar(false, 0)}><Equis size={16} /> {i18next.t('sala:ResolverAtaques.fallo')}</Boton>
          <Boton onClick={() => finalizar(true, d.dano, d.extra)}><Check size={16} /> {i18next.t('sala:ResolverAtaques.acerto2')}</Boton>
        </div>
      </Hoja>
    )
  }

  return (
    <Hoja z="z-[124]" ancho="sm:max-w-sm"
      titulo={<span className="flex items-center gap-2"><ShieldAlert size={18} className="text-aviso" /> {t('fuegoAmigo')}</span>}>
      <p className="text-[15px]"><b>{a.quien}</b> {t('alcanzoA')} <b>{nombre}</b> {i18next.t('sala:ResolverAtaques.con', { move: a.move })}: {t('salvacionDe')} <b>{attr}</b> {i18next.t('sala:ResolverAtaques.contra')} <b>DC {a.dificultad}</b>.</p>
      {supera == null
        ? <p className="mt-3 rounded-xl bg-relleno px-3 py-2 text-[13px] text-texto-2 text-center">{lista ? t('esperando', { nombre }) : t('sinFicha')}</p>
        : (
          <p className={`mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold text-center ${supera ? 'bg-ok/15 text-ok' : 'bg-peligro/15 text-peligro'}`}>
            {respuesta.total}: {supera ? i18next.t('sala:ResolverAtaques.laSupero') : i18next.t('sala:ResolverAtaques.laFallo')}
          </p>
        )}
      <p className="mt-3 text-[12px] font-semibold uppercase tracking-[.06em] text-texto-2 mb-1.5">{t('queLePasa')} · {cuanto(d.dano)}</p>
      <div className="grid grid-cols-3 gap-2">
        <Boton variante={supera === false ? 'relleno' : 'tintado'} onClick={() => finalizar(true, d.dano, `${tirada}${d.extra}`)}>{i18next.t('sala:ResolverAtaques.completo')}</Boton>
        <Boton variante="tintado" onClick={() => finalizar(true, Math.floor(d.dano / 2), `${tirada} · mitad`)}>{i18next.t('sala:ResolverAtaques.mitad')}</Boton>
        <Boton variante="tintado" onClick={() => finalizar(false, 0, tirada)}>{i18next.t('sala:ResolverAtaques.nada')}</Boton>
      </div>
    </Hoja>
  )
}
