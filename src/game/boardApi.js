let board = null;

/** Registra el módulo de la pantalla para que la interfaz le pida cosas. */
export function bindBoard(instance) {
  board = instance;
}

/** Rectángulo del contenedor de la pantalla en coordenadas de cliente (viewport). */
export function boardClientRect() {
  return board ? board.rootRect() : null;
}

/**
 * Coloca un elemento en la pantalla de cine.
 * Sin coordenadas se suelta en una posición aleatoria despejada (alternativa de
 * clic y teclado).
 * @returns {boolean} true si el elemento se ha colocado.
 */
export function placeElement(name, clientX, clientY) {
  if (!board) return false;
  return board.place(name, clientX, clientY);
}

/** Limpia la pantalla de cine (las butacas no se tocan). */
export function clearBoard() {
  board?.clearScreen();
}
