import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, X, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react'
import Bloques from './Bloques'
import { manualDe, temaPorId, grupoDe, vecinos, buscar, temasPara } from './index'
import { normalizarIdioma, IDIOMA_POR_DEFECTO } from '../lib/idioma'

/* El idioma del manual: el de la interfaz (vuelve a pintar al cambiarlo) */
function useIdiomaManual() {
  const { t, i18n } = useTranslation('manual')
  return { t, idioma: normalizarIdioma(i18n.language) || IDIOMA_POR_DEFECTO }
}

/* Buscador del manual: busca mientras se escribe */
function Buscador({ valor, onChange }) {
  const { t } = useIdiomaManual()
  return (
    <label className="relative block">
      <span className="sr-only">{t('buscar')}</span>
      <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-texto-2 pointer-events-none" aria-hidden />
      <input type="search" value={valor} onChange={e => onChange(e.target.value)} placeholder={t('buscarPlaceholder')}
        className="w-full h-11 pl-10 pr-10 rounded-full bg-relleno [&::-webkit-search-cancel-button]:appearance-none text-[15px] text-texto placeholder:text-texto-2 focus:outline-none focus:ring-2 focus:ring-tinte/50" />
      {valor && (
        <button type="button" onClick={() => onChange('')} aria-label={t('borrarBusqueda')}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full grid place-items-center text-texto-2 hover:bg-relleno-2">
          <X size={15} />
        </button>
      )}
    </label>
  )
}

/* Una fila que lleva a un tema */
function FilaTema({ tema, onIr, extracto = null }) {
  return (
    <button type="button" onClick={() => onIr(tema.id)}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-relleno transition-colors">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-texto">{tema.titulo}</span>
        <span className="block text-[13px] text-texto-2 leading-snug">{extracto || tema.resumen}</span>
      </span>
      <ChevronRight size={17} className="shrink-0 text-texto-2" aria-hidden />
    </button>
  )
}

/* Portada: los grupos con sus temas */
function Indice({ temas, onIr }) {
  const { idioma } = useIdiomaManual()
  const ids = new Set(temas.map(t => t.id))
  return (
    <div className="grid gap-x-5 gap-y-5 md:grid-cols-2 items-start">
      {manualDe(idioma).grupos.map(g => {
        const lista = g.temas.filter(t => ids.has(t.id))
        if (!lista.length) return null
        return (
          <section key={g.id}>
            <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[.06em] text-texto-2">{g.titulo}</h2>
            <p className="px-1 mb-1.5 text-[13px] text-texto-2">{g.descripcion}</p>
            <div className="rounded-grupo bg-superficie overflow-hidden divide-y divide-separador">
              {lista.map(t => <FilaTema key={t.id} tema={t} onIr={onIr} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/* Un tema: miga, título, contenido, relacionados y anterior / siguiente */
function Tema({ tema, onIr }) {
  const { t, idioma } = useIdiomaManual()
  const grupo = grupoDe(tema, idioma)
  const { anterior, siguiente } = vecinos(tema.id, idioma)
  const relacionados = (tema.ver || []).map(id => temaPorId(id, idioma)).filter(Boolean)
  return (
    <article>
      <nav aria-label={t('ruta')} className="flex items-center gap-1 text-[13px] text-texto-2 mb-2">
        <button type="button" onClick={() => onIr(null)} className="hover:text-tinte font-medium">{t('titulo')}</button>
        <ChevronRight size={13} aria-hidden />
        <span>{grupo?.titulo}</span>
      </nav>
      <h1 className="text-[26px] font-bold tracking-[-.02em] leading-tight">{tema.titulo}</h1>
      <p className="mt-1 mb-5 text-[15px] text-texto-2">{tema.resumen}</p>
      <Bloques bloques={tema.bloques} onIr={onIr} />
      {relacionados.length > 0 && (
        <section className="mt-7">
          <h2 className="px-1 mb-1.5 text-[13px] font-semibold uppercase tracking-[.06em] text-texto-2">{t('relacionado')}</h2>
          <div className="rounded-grupo bg-superficie overflow-hidden divide-y divide-separador">
            {relacionados.map(t => <FilaTema key={t.id} tema={t} onIr={onIr} />)}
          </div>
        </section>
      )}
      <div className="mt-6 grid grid-cols-2 gap-2">
        {anterior ? (
          <button type="button" onClick={() => onIr(anterior.id)}
            className="flex items-center gap-1.5 rounded-grupo bg-superficie px-3 py-3 text-left hover:bg-relleno">
            <ChevronLeft size={17} className="shrink-0 text-texto-2" />
            <span className="min-w-0"><span className="block text-[12px] text-texto-2">{t('anterior')}</span>
              <span className="block text-[14px] font-semibold truncate">{anterior.titulo}</span></span>
          </button>
        ) : <span />}
        {siguiente && (
          <button type="button" onClick={() => onIr(siguiente.id)}
            className="flex items-center justify-end gap-1.5 rounded-grupo bg-superficie px-3 py-3 text-right hover:bg-relleno">
            <span className="min-w-0"><span className="block text-[12px] text-texto-2">{t('siguiente')}</span>
              <span className="block text-[14px] font-semibold truncate">{siguiente.titulo}</span></span>
            <ChevronRight size={17} className="shrink-0 text-texto-2" />
          </button>
        )}
      </div>
    </article>
  )
}

/**
 * El manual: portada con los temas, buscador y un tema a la vez.
 *
 *   temaId — el tema abierto (null = portada)
 *   onIr   — (id | null) => cambia de tema (la página usa la URL; la ayuda de la sala, su estado)
 *   rol    — 'dm' | 'trainer' | null: en la portada, los temas del DM solo salen al DM o sin sesión
 */
export default function Manual({ temaId = null, onIr, rol = null }) {
  const { t, idioma } = useIdiomaManual()
  const [consulta, setConsulta] = useState('')
  const arriba = useRef(null)
  const tema = temaId ? temaPorId(temaId, idioma) : null
  const temas = temasPara(rol === 'trainer' ? 'trainer' : 'dm', idioma)
  const resultados = consulta.trim() ? buscar(consulta, temas) : null

  // Al cambiar de tema, arriba del todo
  useEffect(() => { arriba.current?.scrollIntoView({ block: 'start' }) }, [temaId])

  const ir = (id) => { setConsulta(''); onIr(id) }

  return (
    <div ref={arriba} className="scroll-mt-4 space-y-5">
      {!tema && (
        <header className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-acento text-white grid place-items-center shrink-0"><BookOpen size={22} /></span>
          <div className="min-w-0">
            <h1 className="text-[24px] font-bold tracking-[-.02em] leading-tight">{t('titulo')}</h1>
            <p className="text-[14px] text-texto-2">{t('subtitulo')}</p>
          </div>
        </header>
      )}
      <Buscador valor={consulta} onChange={setConsulta} />
      {resultados ? (
        resultados.length ? (
          <section>
            <h2 className="px-1 mb-1.5 text-[13px] font-semibold uppercase tracking-[.06em] text-texto-2">
              {t('temas', { count: resultados.length })}
            </h2>
            <div className="rounded-grupo bg-superficie overflow-hidden divide-y divide-separador">
              {resultados.map(r => <FilaTema key={r.tema.id} tema={r.tema} extracto={r.extracto} onIr={ir} />)}
            </div>
          </section>
        ) : (
          <p className="text-center text-[15px] text-texto-2 py-6">
            {t('sinResultados', { consulta })} <button type="button" onClick={() => ir('problemas')} className="text-tinte font-semibold underline">{temaPorId('problemas', idioma)?.titulo}</button>.
          </p>
        )
      ) : tema ? <Tema tema={tema} onIr={ir} /> : <Indice temas={temas} onIr={ir} />}
    </div>
  )
}
