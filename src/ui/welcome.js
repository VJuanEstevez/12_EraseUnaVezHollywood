import { totalRecipes } from '../game/recipes.js'
import { bindDialog } from './dialog.js'
import * as store from './store.js'

const SEEN_KEY = 'ewh-welcome-seen'

const totals = document.querySelector('#welcome-totals')

function wasSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return true /* sin almacenamiento: no molestamos en cada carga */
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    /* sin persistencia */
  }
}

/**
 * Tutorial de la primera visita. Sustituye a la apertura automática del menú:
 * el foco se queda en el juego salvo que sea la primera vez.
 */
export function initWelcome() {
  const dialog = bindDialog({
    dialog: document.querySelector('#welcome-dialog'),
    closeButton: document.querySelector('#welcome-start'),
    onClose: markSeen,
  })

  document.querySelector('#welcome-open')?.addEventListener('click', () => dialog.open())

  if (totals) {
    const progress = store.progress()
    const pending = progress.totalElements - progress.elements
    totals.textContent =
      `Quedan ${pending} de ${progress.totalElements} elementos y ${totalRecipes} combinaciones por descubrir. ` +
      'Puedes volver a leer esto cuando quieras desde «Cómo jugar» en el menú.'
  }

  if (!wasSeen()) dialog.open()
}
