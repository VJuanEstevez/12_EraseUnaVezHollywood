import { baseElements, combinations, gameMeta, totalElements } from "../game/recipes.js";

const listeners = new Map();
const HISTORY_LIMIT = 40;
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
let discovered = new Set();
let failures = new Set();
let history = [];

function emit(event, payload) {
  const set = listeners.get(event);
  if (set) for (const fn of [...set]) fn(payload);
}

export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => listeners.get(event)?.delete(fn);
}

export function isDiscovered(id) {
  return discovered.has(id);
}

export function historyEntries() {
  return history;
}

/** Número de parejas distintas descartadas (para el contador del carrete). */
export function failureCount() {
  return failures.size;
}

export function progress() {
  const found = new Set();
  let recipes = 0;
  for (const recipe of combinations) {
    for (const result of recipe.results) {
      if (!found.has(result) && discovered.has(result)) {
        found.add(result);
        recipes += 1;
      }
    }
  }
  return {
    elements: discovered.size,
    totalElements,
    recipes,
    totalRecipes: combinations.length,
  };
}

/** Añade un elemento descubierto. Devuelve true si es nuevo. */
export function discover(id) {
  if (discovered.has(id)) return false;
  discovered.add(id);
  save();
  emit("discovered", id);
  emit("change", progress());
  return true;
}

/** Registra una combinación para el carrete de historial. */
export function recordCombination({ a, b, result, isNew }) {
  history = [{ a, b, result, isNew, at: Date.now() }, ...history].slice(0, HISTORY_LIMIT);
  save();
  emit("history", history);
}

/**
 * Registra una pareja sin receta. Se descarta para siempre y entra en el
 * carrete del historial.
 * @returns {boolean} true si la pareja ya se había intentado antes.
 */
export function reportFailure({ a, b }) {
  const key = pairKey(a, b);
  const wasKnown = failures.has(key);
  if (wasKnown) return true;

  failures.add(key);
  history = [{ a, b, failed: true, at: Date.now() }, ...history].slice(0, HISTORY_LIMIT);
  save();
  emit("history", history);
  return false;
}

export function load() {
  discovered = new Set();
  failures = new Set();
  history = [];
  try {
    const raw = localStorage.getItem(gameMeta.storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const id of parsed.discovered ?? []) discovered.add(id);
      for (const key of parsed.failures ?? []) failures.add(key);
      if (Array.isArray(parsed.history)) history = parsed.history.slice(0, HISTORY_LIMIT);
    }
  } catch {
    /* almacenamiento no disponible: empezamos de cero */
  }
  for (const element of baseElements) discovered.add(element.name);
  emit("change", progress());
  emit("history", history);
}

function save() {
  try {
    localStorage.setItem(
      gameMeta.storageKey,
      JSON.stringify({ discovered: [...discovered], failures: [...failures], history })
    );
  } catch {
    /* sin persistencia */
  }
}

export function reset() {
  discovered = new Set(baseElements.map((element) => element.name));
  failures = new Set();
  history = [];
  save();
  emit("reset");
  emit("change", progress());
  emit("history", history);
}
