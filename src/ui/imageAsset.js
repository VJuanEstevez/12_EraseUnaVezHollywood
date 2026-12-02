/* ── Imágenes de las fichas (fotogramas) ──────────────────── */

/**
 * Carpeta dentro de `public/images/` para cada categoría.
 * Sin entrada, la ficha se pinta sin foto en lugar de pedir una 404.
 */
const folderByCategory = {
  base: "base",
  crew: "crew",
  industry: "industry",
  concept: "concept",
  award: "award",
  director: "directors",
  actor: "actors",
  actress: "actresses",
  film: "films",
  character: "characters",
  fun: "fun",
  genre: "genres",
};

/** Nombre de archivo: minúsculas y todo lo que no sea [a-z0-9] como guion bajo. */
function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * URL absoluta del AVIF de un elemento.
 * @param {{ name: string, category: string }} element
 * @returns {string | null} null si la categoría no tiene carpeta de imágenes
 */
export function elementImage(element) {
  const folder = folderByCategory[element.category];
  if (!folder) return null;
  return new URL(`images/${folder}/${slug(element.name)}.avif`, document.baseURI).href;
}
