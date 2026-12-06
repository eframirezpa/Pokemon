import { ShoppingBag, Leaf, Star, BookOpen, Map, Heart, Shield, Tag, BookMarked, Swords, Sword, Award, Route } from 'lucide-react'

// Secciones de consulta. Las usan la barra lateral (Layout) y el inicio, así
// que un catálogo nuevo se agrega aquí una sola vez.
//
// Aquí solo va la parte lógica: los textos visibles salen del namespace 'nav'
// (grupos.<grupo>, enlaces.<clave>.label / .desc) en los dos idiomas.
export const SECCIONES = [
  {
    grupo: 'trainer',
    enlaces: [
      { to: '/armor-types', clave: 'armaduras', Icon: Shield },
      { to: '/backgrounds', clave: 'trasfondos', Icon: BookOpen },
      { to: '/feats?type=origin%2Cgeneral', clave: 'rasgosTrainer', Icon: Star },
      { to: '/origins', clave: 'origenes', Icon: Map },
      { to: '/specializations', clave: 'especializaciones', Icon: Award },
      { to: '/paths', clave: 'rutas', Icon: Route },
      { to: '/weapon-types', clave: 'tiposArma', Icon: Sword },
      { to: '/weapon-properties', clave: 'propiedadesArma', Icon: Tag },
      { to: '/bonds', clave: 'vinculos', Icon: Heart },
    ],
  },
  {
    grupo: 'pokemon',
    enlaces: [
      { to: '/pokemon', clave: 'pokedex', Icon: BookMarked },
      { to: '/feats?type=pokemon', clave: 'rasgosPokemon', Icon: Star },
      { to: '/natures', clave: 'naturalezas', Icon: Leaf },
      { to: '/moves', clave: 'movimientos', Icon: Swords },
    ],
  },
  {
    grupo: 'items',
    enlaces: [
      { to: '/items', clave: 'items', Icon: ShoppingBag },
    ],
  },
]

// ¿El enlace `to` corresponde a la dirección actual? Los rasgos comparten
// ruta y se distinguen por la consulta (?type=…), así que un enlace con
// consulta solo cuenta si coincide entera; uno sin consulta cuenta también
// para sus subrutas (/pokemon/25 marca la Pokédex).
export function enlaceActivo(to, { pathname, search }) {
  const [ruta, consulta = ''] = to.split('?')
  if (consulta) return pathname === ruta && search.replace(/^\?/, '') === consulta
  return pathname === ruta || pathname.startsWith(`${ruta}/`)
}
