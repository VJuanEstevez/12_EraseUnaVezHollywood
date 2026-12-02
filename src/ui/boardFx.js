/* ── Efectos de la pantalla: pista, aviso y chispas ─────── */

const TOAST_MS = 4800;
const BURST_COUNT = 14;

const hint = document.querySelector("#board-hint");
const toast = document.querySelector("#board-toast");
const burstLayer = document.querySelector("#board-burst");
const toastTitle = toast?.querySelector(".board__toast-title");
const toastText = toast?.querySelector(".board__toast-text");

let toastTimer = null;
let toastState = null;

export function prefersReduced() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/* ── Pista de la pantalla vacía ─────────────────────────── */

export function showHint(text) {
  if (!hint) return;
  hint.textContent = text;
  hint.hidden = false;
}

export function hideHint() {
  if (hint) hint.hidden = true;
}

/* ── Aviso flotante con el resultado o el error ─────────── */

export function showToast({ kind, title, text }) {
  if (!toast || !toastTitle || !toastText) return;
  clearTimeout(toastTimer);
  toastState = { kind, title, text };
  toastTitle.textContent = title;
  toastText.textContent = text;
  toast.classList.toggle("is-failure", kind === "failure");
  toast.classList.add("is-visible");
  toastTimer = setTimeout(hideToast, TOAST_MS);
}

export function hideToast() {
  clearTimeout(toastTimer);
  toastTimer = null;
  toastState = null;
  toast?.classList.remove("is-visible");
}

/** Estado actual del aviso (para la depuración y las pruebas). */
export function currentToast() {
  return toastState;
}

/* ── Chispas doradas al completar una combinación ───────── */

export function burst(x, y, color) {
  if (!burstLayer || prefersReduced()) return;

  for (let i = 0; i < BURST_COUNT; i += 1) {
    const dot = document.createElement("span");
    dot.className = "burst-dot";
    const angle = (i / BURST_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const distance = 50 + Math.random() * 46;
    const size = 6 + Math.random() * 6;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    dot.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    dot.style.setProperty("--size", `${size}px`);
    dot.style.setProperty("--dur", `${Math.round(380 + Math.random() * 240)}ms`);
    dot.style.setProperty("--dot-color", color);
    burstLayer.append(dot);
    dot.addEventListener("animationend", () => dot.remove(), { once: true });
  }
}
