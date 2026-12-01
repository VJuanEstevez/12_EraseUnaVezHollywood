const drawer = document.querySelector('#nav-drawer')
const openButton = document.querySelector('#open-menu')
const closeButton = document.querySelector('#close-menu')
const logo = document.querySelector('.top-brand__logo')

function updateLogoVisibility() {
  if (!logo) return
  logo.classList.toggle('is-hidden', window.scrollY > 0)
}
const clearButton = document.querySelector('#clear-board')
const resetButton = document.querySelector('#reset-progress')

/* Botones que abren otro diálogo: el cajón se cierra para no apilar modales. */
const dialogButtons = [
  document.querySelector('#open-recipes'),
  document.querySelector('#open-catalog'),
  document.querySelector('#welcome-open'),
]

function closeFromBackdrop(event) {
  if (!drawer?.open) return
  const rect = drawer.getBoundingClientRect()
  const outside =
    event.clientX < rect.left || event.clientX > rect.right ||
    event.clientY < rect.top || event.clientY > rect.bottom
  if (outside) drawer.close()
}

/** Conecta el cajón lateral con las acciones disponibles. */
export function initNavigation({ onClear, onReset }) {
  updateLogoVisibility()
  window.addEventListener('scroll', updateLogoVisibility, { passive: true })

  openButton?.addEventListener('click', () => {
    if (!drawer.open) drawer.showModal()
  })
  closeButton?.addEventListener('click', () => drawer.close())
  drawer?.addEventListener('click', closeFromBackdrop)

  clearButton?.addEventListener('click', () => {
    drawer.close()
    onClear?.()
  })
  resetButton?.addEventListener('click', () => {
    drawer.close()
    onReset?.()
  })

  for (const button of dialogButtons) {
    button?.addEventListener('click', () => drawer.close())
  }
}
