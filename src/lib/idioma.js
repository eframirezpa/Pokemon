// Idioma de la interfaz, sin depender de i18next: lo usan apiFetch (cabecera
// Accept-Language), el arranque de i18n y las pruebas.
//
// Español por defecto. La preferencia vive en el servidor (usuarios.idioma,
// llega con el login y se cambia en "Mi cuenta"); aquí se guarda una copia en
// localStorage para arrancar ya en el idioma correcto, incluso sin sesión.
export const IDIOMAS = [
  { codigo: 'es', nombre: 'Español' },
  { codigo: 'en', nombre: 'English' },
]
export const IDIOMA_POR_DEFECTO = 'es'
const CLAVE = 'idioma'

/** 'es' | 'en' a partir de cualquier valor ('en-US', 'EN', null…); null si no es uno de los dos */
export const normalizarIdioma = (valor) => {
  const base = String(valor || '').trim().toLowerCase().split(/[-_]/)[0]
  return IDIOMAS.some(i => i.codigo === base) ? base : null
}

export const leerIdioma = () => {
  try { return normalizarIdioma(localStorage.getItem(CLAVE)) || IDIOMA_POR_DEFECTO } catch { return IDIOMA_POR_DEFECTO }
}

export const guardarIdioma = (valor) => {
  const i = normalizarIdioma(valor) || IDIOMA_POR_DEFECTO
  try { localStorage.setItem(CLAVE, i) } catch { /* modo privado */ }
  return i
}
