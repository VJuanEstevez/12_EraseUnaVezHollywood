import game from "../data/game.json";
import categoriesData from "../data/categories.json";
import elementsData from "../data/elements.json";
import combinationsData from "../data/combinations.json";
import catalogData from "../data/catalog.json";

export const gameMeta = game;
export const categories = categoriesData;
export const elements = elementsData;
export const combinations = combinationsData;
export const catalog = catalogData;
export const totalElements = elements.length;
export const totalRecipes = combinations.length;

export const elementByName = new Map(elements.map((element) => [element.name, element]));
export const baseElements = elements.filter((element) => element.category === "base");

/** Clave ordenada de una pareja, independiente del orden de los ingredientes. */
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const resultsByPair = new Map(
  combinations.map((recipe) => [pairKey(recipe.a, recipe.b), recipe.results])
);

/** Todas las posibles de una pareja (array vacío si no hay receta). */
function resultsFor(a, b) {
  if (!a || !b) return [];
  return resultsByPair.get(pairKey(a, b)) ?? [];
}

/**
 * Siguiente resultado no descubierto de la pareja. Si ya están todos, devuelve
 * el primero para poder repetir la combinación infinitas veces.
 */
export function findNextResult(a, b, isDiscovered) {
  const results = resultsFor(a, b);
  if (results.length === 0) return null;
  return results.find((name) => !isDiscovered(name)) ?? results[0];
}

/** Etiqueta de un grupo del catálogo, derivada de la categoría de su primer elemento. */
function labelOf(names) {
  const first = elementByName.get(names[0]);
  return first ? categories[first.category].label : "Elementos";
}

/**
 * Grupos del catálogo con etiqueta, recuento y estado de descubrimiento.
 * @param {(name: string) => boolean} isDiscovered
 */
export function catalogProgress(isDiscovered) {
  return Object.entries(catalog).map(([group, names]) => {
    const items = names.map((name) => ({ name, found: isDiscovered(name) }));
    return {
      group,
      label: labelOf(names),
      items,
      found: items.filter((item) => item.found).length,
      total: items.length,
    };
  });
}
