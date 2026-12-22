// Lo que comparten las piezas del mapa y no es un componente.
import { API_BASE_URL } from '../../api'

/** Las imágenes guardadas en local vienen como ruta ('/mapas/…'); en producción, como URL completa */
export const urlImagen = (src) => (!src || /^(https?:|blob:|data:)/.test(src) ? src : `${API_BASE_URL}${src}`)

/** Barra que flota sobre el mapa */
export const BARRA = 'flex items-center gap-0.5 p-1 rounded-xl bg-superficie/95 border border-separador shadow-lg backdrop-blur'

// Figuras que el DM pinta sobre el mapa: colores básicos y formas
export const COLORES_FIGURA = ['#FF453A', '#FF9F0A', '#FFD60A', '#30D158', '#0A84FF', '#BF5AF2', '#FFFFFF', '#1C1C1E']
export const FORMAS_FIGURA = ['circulo', 'cuadrado', 'triangulo', 'estrella']

// Terrenos especiales que pinta el DM y ve todo el mundo (los muros y el difícil tienen su propio dibujo en VistaMapa).
// rgba: el color de la capa; color: el del trazo mientras el DM la pinta
export const TERRENOS_EXTRA = [
  { clave: 'agua', rgba: [40, 120, 225, 120], color: '#2878E1' },
  { clave: 'peligro', rgba: [235, 70, 25, 125], color: '#EB4619' },
  { clave: 'cobertura', rgba: [45, 150, 70, 115], color: '#2D9646' },
  { clave: 'abismo', rgba: [6, 6, 12, 215], color: '#55556A' },
]
export const COLOR_TERRENO = { dificil: '#A06E28', muro: '#8E8E93', ...Object.fromEntries(TERRENOS_EXTRA.map(t => [t.clave, t.color])) }
