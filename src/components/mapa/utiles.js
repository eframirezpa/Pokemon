// Lo que comparten las piezas del mapa y no es un componente.
import { API_BASE_URL } from '../../api'

/** Las imágenes guardadas en local vienen como ruta ('/mapas/…'); en producción, como URL completa */
export const urlImagen = (src) => (!src || /^(https?:|blob:|data:)/.test(src) ? src : `${API_BASE_URL}${src}`)

/** Barra que flota sobre el mapa */
export const BARRA = 'flex items-center gap-0.5 p-1 rounded-xl bg-superficie/95 border border-separador shadow-lg backdrop-blur'

// Figuras que el DM pinta sobre el mapa: colores básicos y formas
export const COLORES_FIGURA = ['#FF453A', '#FF9F0A', '#FFD60A', '#30D158', '#0A84FF', '#BF5AF2', '#FFFFFF', '#1C1C1E']
export const FORMAS_FIGURA = ['circulo', 'cuadrado', 'triangulo', 'estrella']
