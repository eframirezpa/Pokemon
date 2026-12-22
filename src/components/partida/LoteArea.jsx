import { useEffect, useRef, useState } from 'react'
import i18next from 'i18next'
import { ShieldAlert, Check } from 'lucide-react'
import { apiFetch } from '../../api'
import Hoja from '../ui/Hoja'
import Boton from '../ui/Boton'
import { relacionContra, danoTrasRelacion, etiquetaRelacion, cuentaRelacion, conResistenciaExtra } from '../../lib/objetivos'
import { effectivenessByNames } from '../../lib/typeEffect'
import { statModPokemon } from '../../lib/trainerStats'
import { fichaDeDetalle, fichaEfectiva } from '../../lib/npcFicha'
import { desventajaSalvacion } from '../../lib/estados'
import { clavePokemon, clavePersonaje, claveCampo } from '../../lib/efectos'
import { tirarDanoLote, tirarSalvacionLote, alSuperar, danoSegun } from '../../lib/loteArea'

const t = (k, o) => i18next.t(`sala:LoteArea.${k}`, o)
const nuevoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const RESULTADOS = ['fallo', 'mitad', 'nada']
const pausa = (ms) => new Promise(r => setTimeout(r, ms))

/**
 * Salvación en lote: el área de un Pokémon del DM cubre a varios y el movimiento solo pide salvación.
 * En una sola ventana: se piden todas las salvaciones a la vez (las de los jugadores llegan solas; las de
 * lo del DM —fuego amigo— las tira la app), cada objetivo trae su daño ya tirado y «Aplicar a todos» cierra.
 * El DM puede cambiar el resultado o el daño de cualquiera antes de aplicar.
 *
 * También resuelve lo que hace una zona que dura (ZonaResolver): `sinSalvacion` (el daño entra sin tirar), `frase`, `explicacion` y `titulo` propios.
 *
 *   party: objetivos de useObjetivosDm dentro del área · campo: [{ ent, esNpc }] de lo del DM dentro del área
 */
export default function LoteArea({ move, nombreAtacante, nivel, dc, lote, modMove, stab, dosVeces, notaDano, party, campo, efectividades, cargarObjetivo,
  pedir, recibidas, restarVida, onHpPokemon, onHpNpc, anunciar, ponerEstado, recordarEfecto, hayEstado, onDeshacer, onAplicado, onListo, onUnoPorUno, onCancelar,
  sinSalvacion = false, frase = null, explicacion = null, titulo = null,
  ponerEstadoCampo = null, margenEstado = 0, danoSiempre = false, desventajaExtra = null, alFallar = null }) {
  const attr = String(move.move_save_attribute || '').trim().toUpperCase()
  const porDefecto = alSuperar(move)
  const tirarDano = () => (lote.dano ? tirarDanoLote(move, nivel, lote.dados, { modMove, stab, dosVeces }) : null)
  // Las filas se arman una vez: quiénes son, con su daño ya tirado
  const [filas, setFilas] = useState(() => [
    ...party.map(o => ({ clave: o.clave, de: 'party', o, nombre: o.tipo === 'pokemon' ? `${o.nombre} (de ${o.dueno})` : o.nombre, sprite: o.sprite,
      figura: o.tipo === 'trainer' ? clavePersonaje(o.id_personaje) : clavePokemon(o.id_personaje_pokemon), dano: tirarDano(), ficha: null, idSalv: null, tiro: null, resultado: null })),
    ...campo.map(({ ent, esNpc }) => ({ clave: `c-${ent.uid}`, de: 'campo', ent, esNpc, nombre: ent.name, sprite: esNpc ? (ent.avatar ? `/avatars/${ent.avatar}` : null) : ent.sprite,
      figura: claveCampo(ent.uid), dano: tirarDano(), ficha: null, tiro: null, resultado: null })),
  ])
  const cambiar = (clave, cambio) => setFilas(fs => fs.map(f => (f.clave === clave ? { ...f, ...cambio } : f)))
  const [aplicando, setAplicando] = useState(false)

  // Al abrir: la ficha de cada uno; a los jugadores se les pide la tirada y lo del DM la tira la app
  const pedido = useRef(false)
  useEffect(() => {
    if (pedido.current) return
    pedido.current = true
    for (const f of filas) {
      if (f.de === 'party') {
        cargarObjetivo(f.o).then(ficha => {
          const sv = (ficha.saves || []).find(x => x.key === attr)
          const bono = sv ? (Number(sv.mod) || 0) + (sv.prof ? (ficha.prof || 2) : 0) : 0
          if (sinSalvacion) return cambiar(f.clave, { ficha })
          const id = nuevoId()
          pedir?.({ id, personaje_id: f.o.id_personaje, de_entrenador: f.o.tipo === 'trainer', objetivo: f.nombre, atacante: nombreAtacante,
            move: move.move_name, atributo: attr, dc, bono, desventaja: desventajaSalvacion(f.o.estados, attr) || desventajaExtra || null,
            ventaja: hayEstado && ficha.ventajaEstados ? 'Tip-top' : null })
          cambiar(f.clave, { ficha, idSalv: id })
        }).catch(() => cambiar(f.clave, { ficha: { error: true } }))
        continue
      }
      if (sinSalvacion) { cambiar(f.clave, { ficha: { ok: true } }); continue }
      const desv = !!desventajaSalvacion(f.ent.estados, attr) || !!desventajaExtra
      const tirar = (bono) => cambiar(f.clave, { ficha: { ok: true }, tiro: tirarSalvacionLote(bono, { desventaja: desv }) })
      if (f.esNpc) {
        apiFetch(`/master/npc/${f.ent.master_npc_id}`).then(r => (r.ok ? r.json() : Promise.reject(new Error('sin ficha'))))
          .then(d => tirar(fichaEfectiva(fichaDeDetalle(d)).stats?.[attr.toLowerCase()]?.save ?? 0))
          .catch(() => cambiar(f.clave, { ficha: { error: true } }))
      } else {
        apiFetch(`/master/pokemon/${f.ent.master_pokemon_id}`).then(r => r.json())
          .then(d => { const k = attr.toLowerCase(); tirar(statModPokemon(d, k) + (d.stats?.[`pokemon_stats_${k}_prof`] ? (Number(d.pokemon_proficient) || 2) : 0)) })
          .catch(() => cambiar(f.clave, { ficha: { error: true } }))
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, al abrir
  }, [])

  // La tirada de cada fila: la que mandó el jugador o la que tiró la app
  const tiroDe = (f) => (f.de === 'party' ? (f.idSalv && recibidas?.[f.idSalv]) || null : f.tiro)
  // El resultado: el que marcó el DM o, si no, el que sale de la tirada
  const resultadoDe = (f) => { const x = tiroDe(f); return f.resultado ?? (sinSalvacion ? (f.ficha ? 'fallo' : null) : x ? (Number(x.total) < Number(dc) ? 'fallo' : porDefecto) : null) }
  const relacionDe = (f) => {
    if (!efectividades) return 'neutral'
    if (f.de === 'party') return f.o.tipo === 'pokemon' && f.ficha?.tipos?.length
      ? relacionContra(conResistenciaExtra(effectivenessByNames(efectividades, f.ficha.tipos[0], f.ficha.tipos[1]), f.ficha.resistenciaRuta), move.move_type) : 'neutral'
    return f.esNpc ? 'neutral' : relacionContra(effectivenessByNames(efectividades, f.ent.type1, f.ent.type2), move.move_type)
  }
  const danoDe = (f, res = resultadoDe(f)) => (lote.dano && res ? danoSegun(danoTrasRelacion(f.dano?.total ?? 0, relacionDe(f)), danoSiempre ? 'fallo' : res) : 0)
  const faltan = filas.filter(f => !resultadoDe(f)).length

  const aplicar = async () => {
    if (aplicando) return
    setAplicando(true)
    let tocoParty = false
    for (const f of filas) {
      const res = resultadoDe(f)
      if (!res) continue
      const x = tiroDe(f)
      const rel = relacionDe(f)
      const final = danoDe(f, res)
      let cola = ''
      // «Si falla por 5 o más»: sin tirada a la vista (lo marcó el DM) no se sabe → a mano
      const porMargen = !margenEstado ? true : x ? Number(dc) - Number(x.total) >= margenEstado : null
      if (res === 'fallo') alFallar?.(f)
      if (f.de === 'party') {
        const url = f.o.tipo === 'trainer' ? `/personaje/${f.o.id_personaje}/combate` : `/personaje/${f.o.id_personaje}/pokemon/${f.o.id_personaje_pokemon}/combate`
        if (restarVida && final > 0) {
          const ok = await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ delta_hp: -final }) }).then(r => r.ok).catch(() => false)
          if (ok) { tocoParty = true; onDeshacer?.({ texto: i18next.t('sala:AtaqueDm.deDanoDeA', { dano: final, move_name: move.move_name, contra: f.nombre }), url, dano: final }) }
        }
        if (res === 'fallo' && f.ficha && !f.ficha.error) {
          recordarEfecto?.(f.ficha)
          if (hayEstado && porMargen === true) { cola = await ponerEstado(f.ficha); if (cola) tocoParty = true }
          else if (hayEstado && porMargen == null) cola = t('estadoAMano')
        }
      } else {
        if (restarVida && final > 0) (f.esNpc ? onHpNpc : onHpPokemon)?.(f.ent.uid, -final)
        if (res === 'fallo' && hayEstado) cola = porMargen === true && ponerEstadoCampo ? ponerEstadoCampo(f.ent, f.esNpc) : porMargen === false ? '' : t('estadoAMano')
      }
      const et = etiquetaRelacion(rel)
      const partes = [
        sinSalvacion ? null : res === 'fallo' ? t('fallo', { attr, dc }) : t('supero', { attr, dc }),
        x ? `(${x.total})` : null,
        res === 'mitad' && !danoSiempre ? t('mitad') : null,
        final > 0 && et ? `${et} ${cuentaRelacion(rel)}` : null,
        lote.dano ? (final > 0 ? t('nDeDano', { n: final }) : t('sinDano')) : null,
      ].filter(Boolean).join(' · ')
      anunciar(frase ? frase(f.nombre, partes, cola) : `${nombreAtacante} usó ${move.move_name} contra ${f.nombre}: ${partes}${cola}`,
        { objetivo: f.nombre, objetivoClave: f.figura, relacion: final > 0 ? rel : null, dano: final })
      await pausa(140)
    }
    if (tocoParty) onAplicado?.()
    onListo()
  }

  return (
    <Hoja z="z-[126]" ancho="sm:max-w-lg" onClose={aplicando ? undefined : onCancelar}
      titulo={<span className="flex items-center gap-2"><ShieldAlert size={18} className="text-aviso" /> {titulo ?? `${move.move_name} · ${t('salvacion', { attr, dc })}`}</span>}
      pie={(
        <div className="flex items-center justify-between gap-2">
          {onUnoPorUno ? <Boton variante="plano" tamano="sm" disabled={aplicando} onClick={onUnoPorUno}>{t('unoPorUno')}</Boton> : <Boton variante="plano" tamano="sm" disabled={aplicando} onClick={onCancelar}>{t('sinEfecto')}</Boton>}
          <Boton disabled={aplicando || faltan === filas.length} onClick={aplicar}>
            <Check size={16} /> {faltan ? t('aplicarListos', { n: filas.length - faltan, total: filas.length }) : t('aplicarATodos')}
          </Boton>
        </div>
      )}>
      <p className="text-[13px] text-texto-2 -mt-1 mb-2">{explicacion ?? t('explica', { nombreAtacante })}{notaDano ? ` ${notaDano}.` : ''}</p>
      <ul className="rounded-xl bg-superficie divide-y divide-separador overflow-hidden" data-lote>
        {filas.map(f => {
          const x = tiroDe(f)
          const res = resultadoDe(f)
          const rel = relacionDe(f)
          const et = etiquetaRelacion(rel)
          return (
            <li key={f.clave} className="px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                {f.sprite
                  ? <img src={f.sprite} alt="" className="w-8 h-8 shrink-0 object-contain" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
                  : <span className="w-8 h-8 rounded-full bg-relleno shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-semibold truncate">{f.nombre}{f.de === 'campo' && <span className="ml-1.5 rounded-full bg-[#0A84FF]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0A84FF]">{t('tuyo')}</span>}</span>
                  <span className="block text-[12px] text-texto-2 tabular-nums">
                    {f.ficha?.error ? t('sinFicha')
                      : x ? <b className={Number(x.total) < Number(dc) ? 'text-peligro' : 'text-ok'}>{t('saco', { total: x.total, d20: x.d20, bono: `${x.bono >= 0 ? '+' : '−'}${Math.abs(x.bono)}` })}</b>
                      : f.ficha ? (sinSalvacion ? t('sinTirada') : t('esperando')) : t('leyendo')}
                  </span>
                </span>
                {lote.dano && (
                  <span className="shrink-0 text-right">
                    <span className={`block text-[17px] font-bold tabular-nums ${res && danoDe(f) > 0 ? 'text-peligro' : 'text-texto-2'}`}>{res ? danoDe(f) : '—'}</span>
                    <label className="flex items-center gap-1 text-[10px] text-texto-2">{t('tirado')}
                      <input type="number" min={0} value={f.dano?.total ?? 0} aria-label={t('danoDe', { nombre: f.nombre })} disabled={aplicando}
                        onChange={e => cambiar(f.clave, { dano: { ...f.dano, total: Math.max(0, Math.floor(Number(e.target.value) || 0)) } })}
                        className="w-11 h-6 rounded-md bg-relleno text-center text-[12px] font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-tinte/50" />
                    </label>
                    {et && <span className="block text-[10px] text-texto-2">{et} {cuentaRelacion(rel)}</span>}
                  </span>
                )}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {RESULTADOS.map(r => (
                  <button key={r} type="button" disabled={aplicando} onClick={() => cambiar(f.clave, { resultado: r })}
                    className={`h-7 rounded-lg text-[12px] font-semibold ${res === r ? (r === 'fallo' ? 'bg-peligro text-white' : 'bg-tinte text-white') : 'bg-relleno text-texto-2 hover:text-texto'}`}>
                    {t(`r_${r}`)}
                  </button>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
    </Hoja>
  )
}
