// Manual · Para el DM: partida, jugadores, sala, turno, ataques, clima y herramientas.
export default [
  {
    id: 'dm-partida',
    titulo: 'Crear una partida',
    resumen: 'Nueva partida, su presentación y abrirla o cerrarla.',
    para: 'dm',
    bloques: [
      { nota: 'La cuenta de DM la crea el administrador. El acceso funciona igual que para los jugadores: ver [Crear tu cuenta y entrar](cuenta).' },
      { pasos: [
        'En **Mis partidas** toca **Nueva partida**.',
        'Completa el nombre, la descripción y las **tres secciones** de la presentación (título, leyenda e imagen). Es lo que ven los jugadores al entrar.',
        '**Crear partida**. Su tarjeta tiene **Entrar a la partida**, **Editar**, **Usuarios** y **Cerrar / Abrir** (cerrada, los jugadores no pueden entrar).',
      ] },
    ],
    ver: ['dm-preparar'],
  },
  {
    id: 'dm-preparar',
    titulo: 'Jugadores, Pokémon y NPC',
    resumen: 'Agregar jugadores y preparar tus Pokémon y personajes.',
    para: 'dm',
    bloques: [
      { h: 'Jugadores' },
      { p: '**Usuarios** → elige al usuario → botón de agregar. Aparece en "Miembros"; desde ahí también se quita.' },
      { h: 'Tus Pokémon' },
      { pasos: [
        '**Pokémones** → **Agregar Pokémon** → busca la especie y **Seleccionar**.',
        'Elige el **nivel**: la ficha se llena sola (tipos, vida, naturaleza, stats, movimientos, feats). Ajusta lo que quieras y **Guardar**.',
        'En la lista puedes editarlo, duplicarlo o borrarlo.',
      ] },
      { h: 'NPC' },
      { p: '**Agregar NPC** → nivel → la ficha trae un nombre al azar (el dado lo cambia), la cara y la vida → **Confirmar**.' },
    ],
    ver: ['dm-sala'],
  },
  {
    id: 'dm-sala',
    titulo: 'Tu sala de DM',
    resumen: 'El campo, las tarjetas y las herramientas del DM.',
    para: 'dm',
    bloques: [
      { img: 'dm-sala.webp', alt: 'La sala del DM', pie: 'La sala del DM.' },
      { tabla: { cols: ['Zona', 'Para qué'], filas: [
        ['+ Pokémon / + NPC', 'Saca uno de los tuyos al campo.'],
        ['Atrapado automático', 'La pokébola de los jugadores se resuelve sola (dificultad, tirada y resultado).'],
        ['Daño automático', 'Tus ataques restan la vida del objetivo; apagado se anuncian sin restar.'],
        ['Terrenos', 'Pone un terreno a uno o a todos los entrenadores.'],
        ['Clima de combate', 'Ver [El clima como DM](dm-clima).'],
        ['Edición de jugadores', 'Stats, feats, subir de nivel y permisos.'],
        ['Eventos', 'Fondos, contadores y efectos especiales.'],
      ] } },
      { p: 'Cada **tarjeta** de Pokémon está plegada: nombre y vida con − y + a la vista. Tócala para ver sus movimientos. Tiene el ☣ de **estados**, la pokébola (guardar / sacar), ⇄ transferir a un entrenador, 👁 **ocultar / revelar** y ✕ quitar.' },
      { nota: 'Lo que sacas empieza **oculto**: los jugadores ven "???". Revélalo con el 👁 cuando lo vean en la historia.' },
    ],
    ver: ['dm-turno', 'dm-pendientes'],
  },
  {
    id: 'dm-turno',
    titulo: 'Iniciativa y tu turno',
    resumen: 'Pedir iniciativa, mover los turnos y atacar con lo tuyo.',
    para: 'dm',
    bloques: [
      { pasos: [
        'Icono de la lista → **Pedir iniciativa**. Se pide a los jugadores conectados y a ti.',
        'Tú tiras **un solo turno** para todos tus Pokémon y NPC (escribes tu modificador).',
        'Con las tiradas listas, **Comenzar**. Luego **Siguiente** / ‹ anterior, y ■ para terminar el combate.',
      ] },
      { p: 'En tu turno, las tarjetas de tus Pokémon que pueden actuar **se abren solas** con sus movimientos; al pasar el turno se vuelven a plegar (las que abriste tú a mano se quedan como las dejaste).' },
      { h: 'Atacar' },
      { pasos: [
        '**Lanzar** en el movimiento → elige el objetivo (la AC se lee de su ficha). **Solo anunciar** lo publica sin tiradas.',
        '**Fórmula**: tira o escribe el d20 y **Atacar**.',
        'Si impacta, la ventana de daño muestra los dados, el STAB y la efectividad. **Lanzar** resta la vida al jugador.',
        'Si el movimiento pide **salvación**, se le pide al jugador y la app espera su resultado.',
      ] },
    ],
    ver: ['dm-ataques'],
  },
  {
    id: 'dm-ataques',
    titulo: 'Resolver los ataques de los jugadores',
    resumen: 'Acierto contra la AC, salvaciones de tus Pokémon y estados.',
    para: 'dm',
    bloques: [
      { p: 'Cuando un jugador ataca a lo tuyo, la app compara con la AC y, con **Daño automático**, resta la vida en la tarjeta (tipo, STAB, munición elemental y efectos incluidos).' },
      { lista: [
        'Si el movimiento pide **salvación** a tu Pokémon, la tiras tú en su ventana. Con el dado de la app, si la falla se aplica solo; si la supera, eliges completo, mitad o nada.',
        'Los **NPC** no tienen AC en la app: decides tú si acertó.',
        'Si el movimiento pone un **estado**, se aplica solo. Si no estás de acuerdo, quítalo desde la tarjeta o con [Deshacer](dm-pendientes).',
      ] },
    ],
    ver: ['dm-pendientes', 'estados'],
  },
  {
    id: 'dm-clima',
    titulo: 'El clima como DM',
    resumen: 'Poner el clima e indicar qué Pokémon lo provocó.',
    para: 'dm',
    bloques: [
      { p: 'En **Clima de combate** un toque lo activa y otro lo quita. Las reglas las aplica la app: ver [El clima](clima).' },
      { p: 'Con **tormenta de arena** o **granizo** puedes indicar qué Pokémon lo provocó (nombre, nivel y tipos). Entonces hace daño al final de cada turno —la mitad de su nivel— a los Pokémon que no comparten tipo con él.' },
    ],
    ver: ['clima'],
  },
  {
    id: 'dm-pendientes',
    titulo: 'Pendientes y deshacer',
    resumen: 'La campana de lo que espera tu decisión y la flecha de deshacer.',
    para: 'dm',
    bloques: [
      { lista: [
        '**Campana**: reúne lo que espera tu decisión —ataques de jugadores por resolver y experiencia por repartir— con un contador.',
        '**Deshacer**: revierte tu último cambio de vida o de estado (hasta 10). Varios toques seguidos sobre el mismo objetivo cuentan como uno.',
      ] },
    ],
    ver: ['dm-captura'],
  },
  {
    id: 'dm-captura',
    titulo: 'Captura y experiencia',
    resumen: 'La dificultad de captura y el reparto de experiencia.',
    para: 'dm',
    bloques: [
      { p: 'Con **Atrapado automático**, la pokébola del jugador se resuelve sola: dificultad = 10 + SR + nivel (−5 bajo media vida, −5 bajo el 10 %, menos el bono de la bola). Si no, lo decides tú.' },
      { p: '**Experiencia**: al derrotar o atrapar, confirma **quién intervino**; cada jugador reparte su parte entre sus Pokémon. Derrotar = 200 × nivel × SR; atrapar = 1/5.' },
    ],
    ver: ['experiencia'],
  },
  {
    id: 'dm-herramientas',
    titulo: 'Herramientas del DM',
    resumen: 'Mensaje, party, mapa, personajes, objetos y registro.',
    para: 'dm',
    bloques: [
      { tabla: { cols: ['Herramienta', 'Uso'], filas: [
        ['Mensaje', 'Escríbelo arriba y envía: a los jugadores les aparece arriba a la izquierda.'],
        ['Party', 'Entrenadores conectados: vida, estados y opciones de edición.'],
        ['Mapa', 'Toca el mapa para fijar el pin de la party.'],
        ['Personajes registrados', 'Las fichas de los personajes de la partida.'],
        ['Items', 'Catálogo: crear, editar y entregar objetos.'],
        ['Registro', 'Todo lo que pasó en la mesa, con datos ocultos solo para ti.'],
      ] } },
    ],
  },
]
