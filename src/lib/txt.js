// Texto de catálogo para mostrar (plan de idiomas, etapa 4): la traducción que
// agregó la API en `tr` o, si no hay, el original en inglés de la BD.
// Solo para pintar: la lógica sigue comparando la columna original.
export const txt = (fila, campo) => fila?.tr?.[campo] ?? fila?.[campo]
