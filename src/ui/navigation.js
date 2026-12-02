const drawer = document.querySelector("#nav-drawer");
const openButton = document.querySelector("#open-menu");
const closeButton = document.querySelector("#close-menu");

/* Controles fijos: se ocultan mientras hay scroll y vuelven al detenerse. */
const floatingControls = [
  document.querySelector(".top-brand"),
  openButton,
  document.querySelector("#clear-screen"),
].filter(Boolean);

const SHOW_AFTER_SCROLL_STOP = 200;
let scrollTimer = null;

function setFloatingHidden(hidden) {
  for (const control of floatingControls) control.classList.toggle("is-hidden", hidden);
}

/** Oculta durante el movimiento y las devuelve pasado un lapso sin scroll. */
function hideWhileScrolling() {
  setFloatingHidden(true);
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => setFloatingHidden(false), SHOW_AFTER_SCROLL_STOP);
}

const resetButton = document.querySelector("#reset-progress");

/* Botones que abren otro diálogo: el cajón se cierra para no apilar modales. */
const dialogButtons = [
  document.querySelector("#open-recipes"),
  document.querySelector("#open-catalog"),
  document.querySelector("#welcome-open"),
];

function closeFromBackdrop(event) {
  if (!drawer?.open) return;
  const rect = drawer.getBoundingClientRect();
  const outside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;
  if (outside) drawer.close();
}

/** Conecta el cajón lateral con las acciones disponibles. */
export function initNavigation({ onReset }) {
  setFloatingHidden(false);
  window.addEventListener("scroll", hideWhileScrolling, { passive: true });

  openButton?.addEventListener("click", () => {
    if (!drawer.open) drawer.showModal();
  });
  closeButton?.addEventListener("click", () => drawer.close());
  drawer?.addEventListener("click", closeFromBackdrop);

  resetButton?.addEventListener("click", () => {
    drawer.close();
    onReset?.();
  });

  for (const button of dialogButtons) {
    button?.addEventListener("click", () => drawer.close());
  }
}
