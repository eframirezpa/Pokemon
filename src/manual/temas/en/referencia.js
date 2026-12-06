// Manual (English) · Reference: acronyms and common problems.
import { listaGlosario } from '../../../lib/glosario.js'

export default [
  {
    id: 'siglas',
    titulo: 'Acronyms',
    resumen: 'What each acronym on the sheets and panels means.',
    para: 'todos',
    bloques: [
      // El glosario ya sale en el idioma de la interfaz (reglas:glosario.*)
      { tabla: { cols: ['Acronym', 'What it is'], get filas() { return listaGlosario().map(g => [g.sigla, `**${g.nombre}**. ${g.texto}`]) } } },
    ],
  },
  {
    id: 'problemas',
    titulo: 'Common problems',
    resumen: 'I can\'t see my mates, it won\'t let me attack, no connection…',
    para: 'todos',
    bloques: [
      { h: 'I can\'t see my mates on the field' },
      { lista: [
        'Look at the party icon in the left column: if it\'s a person with a **✓**, the party is hidden; tap it.',
        'Only mates who are **connected** to the room show up.',
        'The DM doesn\'t see the party on the field: they see it in their Party panel.',
      ] },
      { h: 'It says "No connection to the table"' },
      { p: 'The connection dropped (wifi, mobile data or a locked phone). When it comes back, the app reloads everything by itself. If it takes too long, reload the page.' },
      { h: 'The attack buttons are greyed out' },
      { p: 'Your creature can\'t act (asleep, frozen, or paralyzed with a 1) or has a condition that prevents it. The button tells you why when you hover over it or press and hold it.' },
      { h: 'I made a mistake in an attack step' },
      { p: 'Use **‹ Back** in the window: it returns to the previous step without spending PP. See [Attacking with a move](atacar).' },
      { h: 'My phone shows the room sideways' },
      { p: 'The room is played in portrait: turn the phone upright. See [The room on a phone](celular).' },
    ],
  },
]
