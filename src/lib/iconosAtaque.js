// Icono de cada tipo en los botones de ataque del DM (distinto del de iconoTipo.js, que es el del aura).
// Salió de PartidaRoom.jsx (2026-11-29) para que ningún archivo pase de ~500 líneas.
import { Zap, Flame, Droplet, Leaf, Snowflake, Swords, Skull, Mountain, Feather, Brain, Bug, Gem, Ghost, Sparkles, Moon, Shield, Wand2, Star } from 'lucide-react'

// Icono representativo por tipo de ataque
export const TYPE_ICONS = {
  Normal: Star,    Fire: Flame,      Water: Droplet,   Grass: Leaf,
  Electric: Zap,   Ice: Snowflake,   Fighting: Swords, Poison: Skull,
  Ground: Mountain, Flying: Feather, Psychic: Brain,   Bug: Bug,
  Rock: Gem,       Ghost: Ghost,     Dragon: Sparkles, Dark: Moon,
  Steel: Shield,   Fairy: Wand2,
}
