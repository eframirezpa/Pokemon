import { siluetaDe, SILUETA_NPC } from '../../lib/siluetas'

/* Lo que el DM tiene oculto: una silueta genérica (lib/siluetas.js). Es la
   misma que sale cuando ataca y no delata la especie. El halo claro la separa
   del fondo, que también es oscuro. */
export default function Silueta({ uid, lado = '78%', npc = false }) {
  // Un NPC misterioso: el «?» amarillo, no una silueta de Pokémon
  if (npc) return <img src={SILUETA_NPC} alt="" draggable={false} className="object-contain select-none" style={{ width: lado, height: lado, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.7))' }} />
  return (
    <img src={siluetaDe(String(uid))} alt="" draggable={false} className="object-contain select-none"
      style={{ width: lado, height: lado, filter: 'drop-shadow(0 0 1px rgba(217,161,255,.9)) drop-shadow(0 0 5px rgba(217,161,255,.45))' }} />
  )
}
