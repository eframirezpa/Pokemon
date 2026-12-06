// Manual · Referencia: siglas y problemas frecuentes.
import { listaGlosario } from '../../lib/glosario.js'

export default [
  {
    id: 'siglas',
    titulo: 'Siglas',
    resumen: 'Qué significa cada sigla de las fichas y los paneles.',
    para: 'todos',
    bloques: [
      { tabla: { cols: ['Sigla', 'Qué es'], get filas() { return listaGlosario().map(g => [g.sigla, `**${g.nombre}**. ${g.texto}`]) } } },
    ],
  },
  {
    id: 'problemas',
    titulo: 'Problemas frecuentes',
    resumen: 'No veo a mis compañeros, no me deja atacar, sin conexión…',
    para: 'todos',
    bloques: [
      { h: 'No veo a mis compañeros en el campo' },
      { lista: [
        'Mira el icono de la party en la columna izquierda: si es un muñeco con **✓**, la party está oculta; tócalo.',
        'Solo salen los que están **conectados** en la sala.',
        'El DM no ve la party en el campo: la ve en su panel de Party.',
      ] },
      { h: 'Sale "Sin conexión con la mesa"' },
      { p: 'Se cortó la conexión (wifi, datos o el celular bloqueado). Al volver, la app relee todo sola. Si tarda, recarga la página.' },
      { h: 'Los botones de ataque están apagados' },
      { p: 'Tu criatura no puede actuar (dormida, congelada o paralizada con 1) o tiene un estado que lo impide. El botón dice el motivo al pasar el ratón o mantenerlo pulsado.' },
      { h: 'Me equivoqué en un paso del ataque' },
      { p: 'Usa **‹ Atrás** en la ventana: vuelve al paso anterior sin gastar PP. Ver [Atacar con un movimiento](atacar).' },
      { h: 'El celular se ve de lado' },
      { p: 'La sala se juega en vertical: gira el teléfono. Ver [La sala en el celular](celular).' },
    ],
  },
]
