// Notas de parche: qué cambió en cada versión de la app.
//
// El primero de la lista es el parche actual. Su número debe coincidir con
// "version" de front/package.json y back/package.json y con el tag vX.Y.Z de
// git en los dos repos (test/parches.test.js lo comprueba contra el front).
//
// Cambios: una línea cada uno, informativa, sin explicar el cómo.
// Para abrir un parche nuevo se agrega una entrada arriba y se sube la versión.

export const PARCHES = [
  {
    // Junta lo nuevo con lo de la 1.3.0 (que ya traía lo de la 1.2.0 y la
    // 1.1.0), para que la mesa lo vea todo en una sola ventana.
    version: '2.0.0',
    fecha: '2026-11-29',
    cambios: [
      'Manual de juego dentro de la app: en el inicio y en la ayuda de la sala, con buscador y un tema por pantalla.',
      'Escenario nuevo: tus compañeros de pie en el campo, a la izquierda del tuyo (en el celular, en una columna); quien tiene el turno lleva una flecha violeta. Se puede ocultar la party.',
      'Entrada de turno: quien juega sale a un óvalo con su entrenador (cada jugador con su color) y su Pokémon; en el turno del DM sale uno de sus NPC, de negro.',
      'Lo que el DM tiene oculto se ve como una silueta genérica al atacar, al lanzarle la pokébola y al elegir objetivo: ya no delata la especie.',
      'Iconos agrupados para el jugador: "Mesa" (party, mapa, notas, Pokédex) y "Jugador" (ficha, mochila, equipo, cinturón, PC, editar). Ayuda, registro y esconder iconos, abajo a la izquierda.',
      'Tarjetas de los Pokémon y NPC del DM en dos columnas cuando no caben en una, con scroll propio.',
      'Ataque en pasos con "Atrás" (objetivo, fórmula, PP y daño); los PP se gastan al lanzar.',
      'Al tirar con el dado de la app, la ventana sigue sola (ataque, daño, salvaciones, iniciativa, descanso corto y medicinas).',
      'Barra de experiencia del Pokémon bajo su vida.',
      'Textos más grandes y con más contraste.',
      'En el celular la sala se juega en vertical: si se gira, un aviso lo pide.',
      'Panel de combate anclado a un lado.',
      'Casillas de acción por turno (acción, adicional, reacción y movimiento): se marcan solas y avisan si ya se gastaron.',
      'Clima aplicado: sol y lluvia en el daño de Fuego y Agua, +1 AC a Roca y Hielo, y daño por turno de la arena o el granizo que provocó un Pokémon.',
      'Los movimientos de los jugadores ponen su estado solos al acertar.',
      'Efectos con duración: un reloj con las rondas que le quedan sobre quien lo sufre.',
      'DM: deshacer el último cambio de vida o estado, campana de pendientes y tarjetas del campo plegadas que se abren solas en su turno.',
      'Animaciones nuevas: ataque con dirección, debilitado, crítico y "muy eficaz", estados sobre el sprite y rótulos de ronda y turno.',
      'Sonidos de la mesa (golpes, capturas, ronda, aviso del DM) con volumen y silencio.',
      'Botón "?": ayuda, siglas explicadas, nombres de los iconos y "Menos animaciones".',
      'Registro con iconos, filtros y separador por ronda.',
      'Aviso de "sin conexión" y relectura al volver; la vida ya no se pisa si dos la cambian a la vez.',
      'Cuenta: registro con confirmación por correo, restablecer contraseña y "Mi cuenta".',
      'Seguridad: cada quien solo modifica lo suyo y el inicio de sesión limita los intentos fallidos.',
      'Atrapar un Pokémon da 1/5 de la experiencia; la Pokédex muestra la de derrotar y la de atrapar.',
      '"Turno anterior" vuelve a la ronda anterior.',
      'En el celular: la pantalla no se apaga en la sala, no se recarga al deslizar y vibra en tu turno.',
      '"Salir" pide confirmación.',
      'Check "Centro Pokémon" del DM: sin él no se mueve, libera ni transfiere en cinturón y Femputadora.',
      'Experiencia en mesa: el DM confirma quién intervino y cada jugador reparte su parte entre sus Pokémon.',
      'Cada ganancia de experiencia sube como máximo un nivel.',
      'Los Pokémon del DM eligen objetivo, comparan con la AC y restan la vida; las salvaciones las tira el jugador.',
      'Check "Daño automático" del DM para no restar vida.',
      'Sin armadura la AC es 10 + DEX.',
      'Ataque con arma: el stat se elige solo según el arma, botón para cambiar de arma y golpe sin arma (1 + STR).',
      'Los ataques de los jugadores a lo del DM se resuelven solos y avisan si acertaron.',
      'Lápiz para entrenar feats a Pokémon en la Femputadora; los feats extra piden aprobación del DM y salen en el resumen de sesión.',
      'Estados automáticos: daño por turno, tiradas al inicio y al final del turno, desventajas, velocidad a la mitad con Paralizado y periodo de gracia; nuevos Envenenado grave y Retroceso.',
      'Los Pokémon y NPC del DM tienen estados, y sus movimientos se los ponen a los jugadores al fallar la salvación o recibir el golpe.',
      'Proyectiles elementales: cambian el tipo del daño del arma y cuentan debilidades, resistencias e inmunidades.',
      'En el celular: las tarjetas de los Pokémon y NPC del DM se pliegan deslizando a la derecha (queda el icono con un aro de vida) y se abren tocándolas o deslizando a la izquierda; botón arriba para plegar o abrir todas.',
      'El DM tiene Pokédex en su barra lateral.',
      'Atrapar un Pokémon oculto ya no revela cuál era.',
      'La tirada de iniciativa muestra el bono en el chat.',
      'Ataque con arma: daño del arma y gasto de munición opcional.',
      'Especialidades: +1 a todas las skill checks de tus Pokémon de ese tipo.',
      'El botón de editar jugador (lápiz) solo se activa si el DM lo permite.',
      'Derrotar o atrapar un Pokémon deja en el chat la experiencia que otorga.',
      'Al renombrar un Pokémon atrapado, el género se ve grande y se recuerda al guardar.',
      'Todo ataque pide objetivo; el chat dice a quién se atacó.',
      'Daño de movimientos: vulnerable ×2, resistente ÷2 e inmune 0 según el tipo del objetivo.',
      'STAB: los movimientos del mismo tipo que el Pokémon suman su proficiencia al daño.',
      'Los estados se ven como un aro alrededor del entrenador y del Pokémon: icono arriba, nombre abajo.',
      'Un solo estado a la vez: elegir otro lo reemplaza, repetirlo lo quita y "Ninguno" lo limpia.',
      'Notas de parche: esta ventana.',
      'Rediseño visual: acento morado, claro para consultar y oscuro en la partida.',
      'Pokédex: tocar un Pokémon abre directo su ficha completa.',
      'El mensaje del DM aparece arriba a la izquierda y se pliega solo a los 20 s.',
      'La barra de turno se vuelve a abrir sola cuando tu turno está por llegar.',
      'Turno y clima arriba al centro; "Salir" queda solo como icono.',
      'En el campo: plataforma y ficha con vida bajo tu entrenador y tu Pokémon.',
      'Panel de combate renovado: vida grande, pestañas y botones "Usar" y "Lanzar".',
      'Armaduras: DEX y AC en lugar de DES y CA.',
      'Se instala en el celular como app, sin la barra del navegador.',
      'El registro de actividad ya no queda tapado por los avatares del campo.',
    ],
  },
]

export const PARCHE_ACTUAL = PARCHES[0]
