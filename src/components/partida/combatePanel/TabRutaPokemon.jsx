// Pestaña de ruta del panel del Pokémon: recursos y puntos de vínculo.
// Salió de CombatePanel.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { AcordeonPath, FilaRecurso } from './Acordeones'
import i18next from 'i18next'

export default function TabRutaPokemon({ attackBonos, bloqueo, elementos, onManageBond, onManageRecurso, onSpendBond, onSpendRecurso, recursosFeat, recursosPokemon, recursosRasgos, recursosTrainer, setFeatInfo, tabPanel }) {
  return (
    <>
      {/* Ruta, en el panel del Pokémon: los recursos con target 'pokemon',
          que son los de ESTE Pokémon. Los del entrenador viven en su
          propia pestaña con los de target 'trainer'. */}
      {tabPanel === 'path' && recursosPokemon && (
        <div className="space-y-1">
          {recursosPokemon.length === 0 && recursosTrainer.length === 0 && recursosFeat.length === 0 && elementos.length === 0 && attackBonos.length === 0 && recursosRasgos.length === 0 && (
            <p className="text-[12px] text-texto-2 italic">{i18next.t('sala:TabRutaPokemon.tuRutaNoLe')}</p>
          )}

          {/* Los puntos del entrenador se ven también desde aquí y se
              gastan igual: son los mismos, no una copia. Al revés no:
              lo que es solo del Pokémon no aparece en el panel del
              entrenador. */}
          {recursosTrainer.map(r => (
            <FilaRecurso bloqueado={!!bloqueo} key={`t-${r.id}`} r={r} onManage={onManageRecurso} onSpend={onSpendRecurso}
              onFeat={setFeatInfo} />
          ))}
          {/* Los que dan los feats del entrenador (Lucky Points): son
              suyos igual que los de ruta, así que van con ellos. */}
          {recursosFeat.map(r => (
            <FilaRecurso bloqueado={!!bloqueo} key={`ft-${r.id}`} r={r} onManage={onManageRecurso} onSpend={onSpendRecurso}
              onFeat={setFeatInfo} />
          ))}

          {/* Bonos de ataque por terreno (Terrain Adept). Van aquí además
              de junto a cada movimiento: en la pestaña se ven de un
              vistazo, sin abrir el detalle de un movimiento. */}
          {attackBonos.map(a => (
            <div key={`atk-${a.pf_id}`} className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1.5">
              <button onClick={() => a.feat && setFeatInfo(a.feat)} title={i18next.t('sala:TabRutaPokemon.ver', { feat_name: a.feat_name })}
                className="min-w-0 text-left text-white text-xs font-medium truncate hover:text-tinte transition-colors">
                {a.feat_name}
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                {a.terreno && (
                  <span className="text-[10px] font-black uppercase tracking-wide text-texto
                                   bg-superficie border border-separador rounded-md px-1.5 py-1">
                    {a.terreno}
                  </span>
                )}
                <span className="text-[10px] font-black tabular-nums text-emerald-300
                                 bg-emerald-500/10 border border-emerald-500/40 rounded-md px-1.5 py-1">
                  {i18next.t('sala:TabRutaPokemon.atk', { valor: a.valor })}
                </span>
              </div>
            </div>
          ))}

          {/* Bonos de elemento: solo lectura. El tipo se cambia volviendo
              a tomar el feat, que es repetible; poder editarlo aquí sería
              un segundo camino para lo mismo. */}
          {elementos.map(el => (
            <div key={`el-${el.id}`} className="flex items-center justify-between gap-2 bg-superficie rounded-lg px-2 py-1.5">
              <button onClick={() => setFeatInfo(el.feat)} title={i18next.t('sala:TabRutaPokemon.ver2', { nombre: el.nombre })}
                className="min-w-0 text-left text-white text-xs font-medium truncate hover:text-tinte transition-colors">
                {el.nombre}
              </button>
              <span className={`shrink-0 text-[10px] font-black uppercase tracking-wide rounded-md px-1.5 py-1
                                bg-superficie border ${
                el.valor ? 'border-separador text-texto' : 'border-dashed border-red-500/60 text-tinte'}`}>
                {el.valor || i18next.t('sala:TabRutaPokemon.sinElegir')}
              </span>
            </div>
          ))}
          {/* Mismo control que los Extra Points del entrenador: lápiz para
              ajustar y flecha roja para gastar de a uno. */}
          {recursosPokemon.map(r => (
            <FilaRecurso bloqueado={!!bloqueo} key={r.id} r={r} onManage={onManageBond} onSpend={onSpendBond} />
          ))}

          {/* Los rasgos de la ruta, los mismos que ve el entrenador. Se
              muestran sea cual sea la ruta: pueden traer algo que aplique
              al Pokémon aunque no otorgue puntos. */}
          <AcordeonPath rasgos={recursosRasgos} className="mt-2 border-t border-separador pt-2" />
        </div>
      )}
    </>
  )
}
