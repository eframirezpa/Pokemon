// Lo que comparten las piezas del mapa y no es un componente.
import { API_BASE_URL } from '../../api'

/** Las imágenes guardadas en local vienen como ruta ('/mapas/…'); en producción, como URL completa */
export const urlImagen = (src) => (!src || /^(https?:|blob:|data:)/.test(src) ? src : `${API_BASE_URL}${src}`)

/** Barra que flota sobre el mapa */
export const BARRA = 'flex items-center gap-0.5 p-1 rounded-xl bg-superficie/95 border border-separador shadow-lg backdrop-blur'
