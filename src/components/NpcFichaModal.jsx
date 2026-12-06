import { useEffect, useState } from 'react'
import i18next from 'i18next'
import { Pencil } from 'lucide-react'
import { apiFetch } from '../api'
import Hoja from './ui/Hoja'
import Boton from './ui/Boton'
import PokeballSpinner from './PokeballSpinner'
import FichaNpcVista from './masterNpc/FichaNpcVista'
import { fichaDeDetalle } from '../lib/npcFicha'

/**
 * La ficha completa de un NPC del DM (solo la ve él: el detalle sale de
 * /master/npc/:id). Desde la lista del DM trae "Editar"; en la partida, cada
 * acción que la app sabe tirar trae su botón (`onAccion`) y la vida es la del
 * campo (`hpActual`).
 *
 *   bloqueo — motivo por el que no puede actuar (dormido, congelado…)
 */
export default function NpcFichaModal({ idNpc, onClose, onEditar = null, onAccion = null, hpActual = null, bloqueo = null,
                                        pestanaInicial = 'resumen', z = 'z-[85]' }) {
  // { id, d } o { id, error }: mientras no sea de este NPC, se está cargando
  const [carga, setCarga] = useState(null)

  useEffect(() => {
    let vigente = true
    apiFetch(`/master/npc/${idNpc}`).then(r => (r.ok ? r.json() : Promise.reject(new Error(i18next.t('sala:NpcFichaModal.sinFicha')))))
      .then(d => { if (vigente) setCarga({ id: idNpc, d }) })
      .catch(() => { if (vigente) setCarga({ id: idNpc, error: true }) })
    return () => { vigente = false }
  }, [idNpc])

  const actual = carga && carga.id === idNpc ? carga : null
  const d = actual?.d || null

  return (
    <Hoja titulo={i18next.t('sala:NpcFichaModal.fichaDelNpc')} onClose={onClose} ancho="sm:max-w-xl" z={z}
      pie={onEditar && d ? (
        <div className="flex justify-end"><Boton variante="tintado" onClick={onEditar}><Pencil size={15} /> {' '}{i18next.t('sala:NpcFichaModal.editar')}</Boton></div>
      ) : null}>
      {!actual ? (
        <div className="flex items-center justify-center py-16 text-texto-2"><PokeballSpinner size={18} className="mr-2" /> {' '}{i18next.t('sala:NpcFichaModal.cargando')}</div>
      ) : !d ? (
        <p className="text-sm text-peligro font-medium py-10 text-center">{i18next.t('sala:NpcFichaModal.noSePudoCargar')}</p>
      ) : (
        <FichaNpcVista nombre={d.master_npc_apodo} avatar={d.master_npc_avatar} monster={d.monster} ficha={fichaDeDetalle(d)}
          hpActual={hpActual ?? d.master_npc_current_hp} notas={d.master_npc_notas || ''}
          onAccion={onAccion ? (accion) => onAccion(accion, d) : null} bloqueo={bloqueo} pestanaInicial={pestanaInicial} />
      )}
    </Hoja>
  )
}
