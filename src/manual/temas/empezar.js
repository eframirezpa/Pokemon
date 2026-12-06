// Manual · Empezar: cuenta, partidas y la sala de espera.
// Formato de los temas: ver src/manual/README (comentario en src/manual/index.js).
export default [
  {
    id: 'que-es',
    titulo: 'Qué es Pokemon DnD',
    resumen: 'La app que acompaña la mesa: fichas, combate, dados y consulta de reglas.',
    para: 'todos',
    bloques: [
      { p: 'Pokemon DnD es la mesa de juego digital de la campaña. El **DM** (quien dirige) prepara la partida y sus Pokémon; cada **entrenador** (jugador) lleva su personaje y sus Pokémon.' },
      { p: 'Sin iniciar sesión puedes consultar los catálogos del inicio: Pokédex, movimientos, objetos, rasgos, trasfondos… Para jugar necesitas una cuenta.' },
      { img: 'inicio.webp', alt: 'Pantalla de inicio con los catálogos de consulta', pie: 'El inicio: catálogos de consulta y, arriba, Iniciar sesión.' },
      { lista: [
        '¿Primera vez? Empieza por [Crear tu cuenta](cuenta).',
        '¿Ya tienes cuenta? Ve a [Entrar a una partida](partidas).',
        '¿Eres el DM? Mira [Crear una partida](dm-partida).',
      ] },
    ],
  },
  {
    id: 'cuenta',
    titulo: 'Crear tu cuenta y entrar',
    resumen: 'Registro con correo, inicio de sesión y recuperar la contraseña.',
    para: 'todos',
    bloques: [
      { img: 'login.webp', alt: 'Ventana para iniciar sesión', pie: 'Iniciar sesión, crear cuenta y recuperar la contraseña salen de la misma ventana.' },
      { pasos: [
        'En el inicio toca **Iniciar sesión**.',
        '¿Primera vez? Toca **Crear una cuenta**: usuario, correo y contraseña (mínimo 8 caracteres, escrita dos veces).',
        'Te llega un correo **"Confirma tu cuenta"**. Abre el enlace (vale 24 horas) y la cuenta queda activa.',
        'Vuelve a **Iniciar sesión** con tu usuario o tu correo y tu contraseña.',
      ] },
      { nota: 'Si no confirmas el correo no puedes entrar. Revisa también la carpeta de spam.' },
      { h: '¿Olvidaste la contraseña?' },
      { p: 'En la misma ventana toca **¿Olvidaste tu contraseña?**, escribe tu usuario o correo y te llega un enlace (vale 1 hora). Solo funciona si tu cuenta tiene un correo confirmado; si no, pídele al DM que te la cambie.' },
      { h: 'Mi cuenta' },
      { p: 'Con la sesión iniciada, en el menú lateral junto a tu nombre está **Mi cuenta**: ahí agregas o cambias tu correo, cambias tu contraseña y eliges el idioma de la app.' },
    ],
    ver: ['partidas'],
  },
  {
    id: 'partidas',
    titulo: 'Entrar a una partida',
    resumen: 'Mis partidas, el avatar, la presentación y la sala de espera.',
    para: 'trainer',
    bloques: [
      { p: 'Al entrar llegas a **Mis partidas**: las partidas a las que el DM te agregó. Si no ves ninguna, pídele que te agregue.' },
      { img: 'partidas.webp', alt: 'Lista de partidas del jugador', pie: 'Mis partidas.' },
      { pasos: [
        'Elige tu **avatar** (botón arriba a la derecha) y toca **Listo**. Es la cara que verán los demás en la mesa.',
        'Toca la partida. Verás su **presentación** (Siguiente / Saltar).',
        'Llegas a la **sala de espera**: ahí [creas tu personaje](crear-personaje), [eliges su Pokémon inicial](pokemon-inicial) y entras.',
      ] },
      { nota: 'Si una partida está cerrada, el DM la abre cuando empiece la sesión.' },
    ],
    ver: ['crear-personaje', 'sala'],
  },
]
