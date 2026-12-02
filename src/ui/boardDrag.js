/* ── Arrastre y clic de las fichas de la pantalla ───────── */

const DRAG_THRESHOLD = 6;
const TOUCH_LIFT = 56;
const CLICK_SUPPRESS_MS = 400;

/**
 * Arrastra las fichas dentro de la pantalla y convierte el clic (o Enter)
 * en una selección para combinar sin puntero.
 * @param {{root: Element, move: Function, drop: Function, tap: Function}} handlers
 */
export function initTokenDrag({ root, move, drop, tap }) {
  let drag = null;
  let lastDragEnd = 0;

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (!drag.active) {
      const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (moved < DRAG_THRESHOLD) return;
      drag.active = true;
      drag.el.classList.add("token--dragging");
      document.body.classList.add("is-dragging");
    }

    move(drag.el, event.clientX, event.clientY, drag.pointerType, TOUCH_LIFT);
  }

  function finish(shouldDrop) {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);

    if (drag?.active) {
      drag.el.classList.remove("token--dragging");
      document.body.classList.remove("is-dragging");
      lastDragEnd = performance.now();
      if (shouldDrop) drop(drag.el);
    }
    drag = null;
  }

  function onPointerUp(event) {
    if (drag && event.pointerId === drag.pointerId) finish(true);
  }

  function onPointerCancel() {
    finish(false);
  }

  function onPointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;
    /* Los controles de la ficha (p. ej. eliminar) no inician arrastre. */
    if (event.target.closest?.("[data-token-action]")) return;
    const el = event.target.closest?.(".token");
    if (!el || !root.contains(el)) return;

    drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      el,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  }

  function onClick(event) {
    if (performance.now() - lastDragEnd < CLICK_SUPPRESS_MS) return;
    /* El clic en un control de la ficha no selecciona ni combina. */
    if (event.target.closest?.("[data-token-action]")) return;
    const el = event.target.closest?.(".token");
    if (el && root.contains(el)) tap(el);
  }

  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("click", onClick);
}
