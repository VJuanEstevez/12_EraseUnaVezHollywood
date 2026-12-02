import { categories, elementByName, findNextResult } from "../game/recipes.js";
import { bindBoard } from "../game/boardApi.js";
import { areStacked, clamp, findNeighbour, isFree, separateFrom } from "./boardLayout.js";
import { emit } from "./bus.js";
import * as store from "./store.js";
import { initTokenDrag } from "./boardDrag.js";
import { elementImage } from "./imageAsset.js";
import {
  burst,
  currentToast,
  hideHint,
  hideToast,
  prefersReduced,
  showHint,
  showToast,
} from "./boardFx.js";

const MAX_TOKENS = 14;
const COMBINE_DISTANCE = 84;
const HINT_TEXT = "Arrastra una butaca del patio y suéltala sobre otra para combinarlas";

const root = document.querySelector("#board");
const drop = document.querySelector("#board-drop");

/** Fichas de la pantalla, en coordenadas relativas al área de suelta. */
const tokens = [];
const tokenByEl = new Map();
let selected = null;

/* ── Fichas ─────────────────────────────────────────────── */

function moveToken(token, x, y) {
  const areaW = drop.clientWidth;
  const areaH = drop.clientHeight;
  const halfW = token.el.offsetWidth / 2;
  const halfH = token.el.offsetHeight / 2;
  token.x = areaW <= halfW * 2 ? areaW / 2 : clamp(x, halfW, areaW - halfW);
  token.y = areaH <= halfH * 2 ? areaH / 2 : clamp(y, halfH, areaH - halfH);
  token.el.style.left = `${token.x}px`;
  token.el.style.top = `${token.y}px`;
}

function detachToken(token) {
  const index = tokens.indexOf(token);
  if (index >= 0) tokens.splice(index, 1);
  tokenByEl.delete(token.el);
  if (selected === token) clearSelection();
  emit("board:change", { count: tokens.length });
}

function removeToken(token) {
  detachToken(token);
  token.el.remove();
}

/**
 * Punto aleatorio dentro del área de suelta para colocar una ficha llegada
 * del patio: evita solapes y, si hay sitio, queda fuera del radio de combinación.
 * @param {{ el: HTMLElement }} token ficha recién creada (para medirla)
 * @returns {{ x: number, y: number }}
 */
function randomFreePoint(token) {
  const areaW = drop.clientWidth;
  const areaH = drop.clientHeight;
  const halfW = token.el.offsetWidth / 2;
  const halfH = token.el.offsetHeight / 2;
  const minX = Math.min(halfW, areaW / 2);
  const maxX = Math.max(minX, areaW - halfW);
  const minY = Math.min(halfH, areaH / 2);
  const maxY = Math.max(minY, areaH - halfH);

  const randomPoint = () => ({
    x: minX + Math.random() * (maxX - minX),
    y: minY + Math.random() * (maxY - minY),
  });

  const isFarEnough = (point) =>
    tokens.every(
      (other) =>
        other === token || Math.hypot(other.x - point.x, other.y - point.y) >= COMBINE_DISTANCE
    );

  let fallback = null;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const point = randomPoint();
    if (!isFree(tokens, point.x, point.y, token)) continue;
    if (isFarEnough(point)) return point;
    fallback ??= point;
  }

  return fallback ?? { x: areaW / 2, y: areaH / 2 };
}

function spawnToken(name, x, y) {
  const element = elementByName.get(name);
  if (!element) return null;

  while (tokens.length >= MAX_TOKENS) removeToken(tokens[0]);

  /* La ficha es el contenedor posicionado: dentro, la tarjeta (botón que
     selecciona) y el botón de eliminar. No se anidan botones en HTML. */
  const shell = document.createElement("div");
  shell.className = "token is-spawning";
  shell.dataset.element = name;
  shell.style.setProperty("--chip-color", categories[element.category].color);

  const card = document.createElement("button");
  card.type = "button";
  card.className = "token__card";
  card.title = `${name} — ${element.description}`;

  const image = elementImage(element);
  if (image) {
    const img = document.createElement("img");
    img.className = "token__photo";
    img.alt = "";
    img.src = image;
    img.addEventListener("error", () => img.remove());
    card.append(img);
  }

  const label = document.createElement("span");
  label.className = "token__label";
  label.textContent = name;
  card.append(label);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "token__remove";
  removeButton.dataset.tokenAction = "remove";
  removeButton.setAttribute("aria-label", `Eliminar ${name} de la pantalla`);
  removeButton.textContent = "×";

  shell.append(card, removeButton);
  drop.append(shell);
  const token = { name, el: shell, x: 0, y: 0 };
  tokens.push(token);
  tokenByEl.set(shell, token);
  moveToken(token, x, y);
  emit("board:change", { count: tokens.length });
  updateHint();
  return token;
}

function place(name, clientX, clientY) {
  if (typeof clientX !== "number" || typeof clientY !== "number") {
    const token = spawnToken(name, drop.clientWidth / 2, drop.clientHeight / 2);
    if (!token) return false;
    const point = randomFreePoint(token);
    moveToken(token, point.x, point.y);
    tryCombineWithNeighbour(token);
    return true;
  }

  const rect = root.getBoundingClientRect();
  const inside =
    clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  if (!inside) return false;

  const token = spawnToken(
    name,
    clientX - rect.left - drop.offsetLeft,
    clientY - rect.top - drop.offsetTop
  );
  if (!token) return false;
  tryCombineWithNeighbour(token);
  return true;
}

function clearScreen() {
  for (const token of [...tokens]) removeToken(token);
  hideToast();
  updateHint();
}

function updateHint() {
  if (tokens.length > 0) hideHint();
  else showHint(HINT_TEXT);
}

/* ── Selección con clic (alternativa accesible) ─────────── */

function handleTap(el) {
  const token = tokenByEl.get(el);
  if (!token) return;
  if (!selected) {
    selected = token;
    token.el.classList.add("token--selected");
    return;
  }
  if (selected === token) {
    clearSelection();
    return;
  }
  const other = selected;
  clearSelection();
  tryCombine(other, token);
}

function clearSelection() {
  selected?.el.classList.remove("token--selected");
  selected = null;
}

/* ── Combinación ────────────────────────────────────────── */

function tryCombineWithNeighbour(token) {
  const other = findNeighbour(tokens, token, COMBINE_DISTANCE);
  if (other) tryCombine(token, other);
}

function tryCombine(a, b) {
  const result = findNextResult(a.name, b.name, store.isDiscovered);

  if (result) {
    const isNew = store.discover(result);
    store.recordCombination({ a: a.name, b: b.name, result, isNew });
    animateSuccess(a, b, result);
    emit("combine:success", { a: a.name, b: b.name, result, isNew });
    const element = elementByName.get(result);
    showToast({
      kind: "success",
      title: isNew ? "¡Nuevo elemento!" : "Combinación correcta",
      text: `${element.name} — ${element.description}`,
    });
    return true;
  }

  const wasKnown = store.reportFailure({ a: a.name, b: b.name });

  if (areStacked(a, b)) {
    separateFrom({
      tokens,
      token: a,
      other: b,
      area: { w: drop.clientWidth, h: drop.clientHeight },
      move: (x, y) => moveToken(a, x, y),
    });
  }
  animateFailure(a, b);
  emit("combine:failure", { a: a.name, b: b.name, wasKnown });
  showToast(
    wasKnown
      ? {
          kind: "failure",
          title: "Pareja ya probada",
          text: `${a.name} + ${b.name} ya lo habías intentado sin suerte. Prueba otra pareja.`,
        }
      : {
          kind: "failure",
          title: "No hay receta",
          text: `${a.name} + ${b.name} todavía no forman nada. Prueba otra pareja.`,
        }
  );
  return false;
}

/* ── Animaciones ────────────────────────────────────────── */

function animateSuccess(a, b, resultName) {
  const x = (a.x + b.x) / 2;
  const y = (a.y + b.y) / 2;
  const element = elementByName.get(resultName);
  const reduced = prefersReduced();

  for (const token of [a, b]) {
    detachToken(token);
    token.el.classList.add("is-leaving");
    setTimeout(() => token.el.remove(), reduced ? 0 : 320);
  }

  burst(x, y, categories[element.category].color);
  setTimeout(() => spawnToken(resultName, x, y), reduced ? 0 : 280);
}

function animateFailure(a, b) {
  if (prefersReduced()) return;
  for (const token of [a, b]) {
    token.el.classList.remove("is-shaking");
    void token.el.offsetWidth;
    token.el.classList.add("is-shaking");
  }
}

/* ── Arrastre dentro de la pantalla ─────────────────────── */

function handleMove(el, clientX, clientY, pointerType, liftPx) {
  const token = tokenByEl.get(el);
  if (!token) return;
  const rect = root.getBoundingClientRect();
  const lift = pointerType === "touch" ? liftPx : 0;
  moveToken(
    token,
    clientX - rect.left - drop.offsetLeft,
    clientY - rect.top - drop.offsetTop - lift
  );
}

function handleDrop(el) {
  const token = tokenByEl.get(el);
  if (token) tryCombineWithNeighbour(token);
}

/* ── Arranque ───────────────────────────────────────────── */

export function initBoard() {
  if (!root || !drop) return;

  bindBoard({
    place,
    clearScreen,
    rootRect: () => root.getBoundingClientRect(),
  });
  initTokenDrag({ root, move: handleMove, drop: handleDrop, tap: handleTap });
  updateHint();

  /* Quitar una ficha con su botón (hover) sin arrastrar ni seleccionar. */
  drop.addEventListener("click", (event) => {
    const control = event.target.closest?.("[data-token-action]");
    if (!control) return;
    const token = tokenByEl.get(control.closest(".token"));
    if (!token) return;
    emit("element:removed", { name: token.name });
    removeToken(token);
    updateHint();
  });

  drop.addEventListener("animationend", (event) => {
    if (event.target instanceof Element) event.target.classList.remove("is-shaking", "is-spawning");
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") clearSelection();
  });

  if (import.meta.env.DEV) {
    window.__ewhBoard = {
      get tokens() {
        return tokens.map((token) => ({
          name: token.name,
          x: token.x + drop.offsetLeft,
          y: token.y + drop.offsetTop,
        }));
      },
      dropArea() {
        return {
          x: drop.offsetLeft,
          y: drop.offsetTop,
          w: drop.clientWidth,
          h: drop.clientHeight,
        };
      },
      get toast() {
        return currentToast();
      },
    };
  }
}
