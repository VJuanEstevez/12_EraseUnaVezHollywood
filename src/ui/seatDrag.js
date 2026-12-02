/* ── Arrastre y clic de las butacas: patio → pantalla ───── */

import { boardClientRect, placeElement } from "../game/boardApi.js";
import { emit } from "./bus.js";

const DRAG_THRESHOLD = 6;
const TOUCH_LIFT = 56;
const CLICK_SUPPRESS_MS = 400;

/**
 * Convierte el puntero en un arrastre de butaca hasta la pantalla, y el clic
 * (o Enter) en la colocación alternativa sin arrastrar.
 * @param {{list: Element, board: Element|null}} options
 */
export function initSeatDrag({ list, board }) {
  let drag = null;
  let lastDragEnd = 0;

  function isOverBoard(clientX, clientY) {
    const rect = boardClientRect();
    if (!rect) return false;
    return (
      clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
    );
  }

  function startGhost() {
    const ghost = document.createElement("div");
    ghost.className = "seat-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.setProperty("--chip-color", drag.button.style.getPropertyValue("--chip-color"));
    ghost.textContent = drag.name;
    document.body.append(ghost);

    drag.active = true;
    drag.ghost = ghost;
    drag.button.classList.add("seat--dragging");
    document.body.classList.add("is-dragging");
    moveGhost(drag.startX, drag.startY);
  }

  function moveGhost(clientX, clientY) {
    const lift = drag.pointerType === "touch" ? TOUCH_LIFT : 0;
    drag.ghost.style.transform = `translate3d(${clientX}px, ${clientY - lift}px, 0) translate(-50%, -50%)`;
  }

  function endDrag() {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    board?.classList.remove("board--drop-target");
    document.body.classList.remove("is-dragging");
    drag?.ghost?.remove();
    drag?.button.classList.remove("seat--dragging");
    drag = null;
  }

  function onPointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;

    const button = event.target.closest?.(".seat");
    if (!button || button.disabled || !list.contains(button)) return;

    drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      name: button.dataset.element,
      button,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      ghost: null,
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (!drag.active) {
      const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (moved < DRAG_THRESHOLD) return;
      startGhost();
    }

    moveGhost(event.clientX, event.clientY);
    board?.classList.toggle("board--drop-target", isOverBoard(event.clientX, event.clientY));
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const { active, name } = drag;
    const { clientX, clientY } = event;
    endDrag();

    if (!active) return;
    lastDragEnd = performance.now();
    if (isOverBoard(clientX, clientY) && placeElement(name, clientX, clientY)) {
      emit("element:placed", { name });
    }
  }

  function onPointerCancel() {
    endDrag();
  }

  function onClick(event) {
    if (performance.now() - lastDragEnd < CLICK_SUPPRESS_MS) return;
    const button = event.target.closest?.(".seat");
    if (!button || button.disabled || !list.contains(button)) return;
    if (placeElement(button.dataset.element)) {
      emit("element:placed", { name: button.dataset.element });
    }
  }

  list.addEventListener("pointerdown", onPointerDown);
  list.addEventListener("click", onClick);
}
