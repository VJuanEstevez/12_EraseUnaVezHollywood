import { totalRecipes } from "../game/recipes.js";
import { bindDialog } from "./dialog.js";
import * as store from "./store.js";

const totals = document.querySelector("#welcome-totals");

/**
 * Pantalla inicial: se abre en cada carga con el logo, cómo jugar y el botón
 * de arranque. «Cómo jugar» en el menú la vuelve a mostrar cuando se quiera.
 */
export function initWelcome() {
  const dialog = bindDialog({
    dialog: document.querySelector("#welcome-dialog"),
    closeButton: document.querySelector("#welcome-start"),
  });

  document.querySelector("#welcome-open")?.addEventListener("click", () => dialog.open());

  if (totals) {
    const progress = store.progress();
    const pending = progress.totalElements - progress.elements;
    totals.textContent =
      `Quedan ${pending} de ${progress.totalElements} elementos y ${totalRecipes} combinaciones por descubrir. ` +
      "Puedes volver a leer esto cuando quieras desde «Cómo jugar» en el menú.";
  }

  dialog.open();
}
