// Manual (English) · Getting started: account, games and the waiting room.
// Same ids, roles, images and links as ../empezar.js (test/manual.test.js checks it).
export default [
  {
    id: 'que-es',
    titulo: 'What Pokemon DnD is',
    resumen: 'The app that goes with the table: sheets, combat, dice and rules lookup.',
    para: 'todos',
    bloques: [
      { p: 'Pokemon DnD is the campaign\'s digital game table. The **DM** (who runs the game) prepares the game and their Pokémon; each **trainer** (player) runs their character and their Pokémon.' },
      { p: 'Without logging in you can browse the catalogs on the home page: Pokédex, moves, items, feats, backgrounds… To play you need an account.' },
      { img: 'inicio.webp', alt: 'Home page with the reference catalogs', pie: 'The home page: reference catalogs and, at the top, Log in.' },
      { lista: [
        'First time? Start with [Create your account](cuenta).',
        'Already have an account? Go to [Join a game](partidas).',
        'Are you the DM? See [Create a game](dm-partida).',
      ] },
    ],
  },
  {
    id: 'cuenta',
    titulo: 'Create your account and log in',
    resumen: 'Signing up with an email, logging in and recovering your password.',
    para: 'todos',
    bloques: [
      { img: 'login.webp', alt: 'Log in window', pie: 'Log in, create an account and recover your password all live in the same window.' },
      { pasos: [
        'On the home page tap **Log in**.',
        'First time? Tap **Create an account**: username, email and password (at least 8 characters, typed twice).',
        'You get a **"Confirm your account"** email. Open the link (valid for 24 hours) and the account becomes active.',
        'Go back to **Log in** with your username or email and your password.',
      ] },
      { nota: 'If you don\'t confirm your email you can\'t log in. Check your spam folder too.' },
      { h: 'Forgot your password?' },
      { p: 'In the same window tap **Forgot your password?**, type your username or email and you get a link (valid for 1 hour). It only works if your account has a confirmed email; otherwise, ask the DM to change it for you.' },
      { h: 'My account' },
      { p: 'Once logged in, the side menu has **My account** next to your name: there you add or change your email, change your password and choose the app\'s language.' },
    ],
    ver: ['partidas'],
  },
  {
    id: 'partidas',
    titulo: 'Join a game',
    resumen: 'My games, your avatar, the intro and the waiting room.',
    para: 'trainer',
    bloques: [
      { p: 'After logging in you land on **My games**: the games the DM added you to. If you don\'t see any, ask them to add you.' },
      { img: 'partidas.webp', alt: 'The player\'s list of games', pie: 'My games.' },
      { pasos: [
        'Choose your **avatar** (button at the top right) and tap **Done**. It\'s the face the others will see at the table.',
        'Tap the game. You\'ll see its **intro** (Next / Skip).',
        'You reach the **Waiting room**: there you [create your character](crear-personaje), [choose their starter Pokémon](pokemon-inicial) and enter.',
      ] },
      { nota: 'If a game is closed, the DM opens it when the session starts.' },
    ],
    ver: ['crear-personaje', 'sala'],
  },
]
