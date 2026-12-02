import { catalogProgress, elementByName } from "../game/recipes.js";
import { bindDialog } from "./dialog.js";
import * as store from "./store.js";

const containers = [document.querySelector("#catalog-groups")];
const progressText = document.querySelector("#catalog-progress");

function createChip({ name, found }) {
  const item = document.createElement("li");
  item.className = found ? "catalog-chip" : "catalog-chip is-locked";

  if (found) {
    const element = elementByName.get(name);
    item.textContent = name;
    if (element) item.title = element.description;
    return item;
  }

  const mark = document.createElement("span");
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "?";

  const hidden = document.createElement("span");
  hidden.className = "visually-hidden";
  hidden.textContent = "Sin descubrir";

  item.append(mark, hidden);
  return item;
}

function createGroup(group, accordion = true) {
  if (!accordion) {
    const section = document.createElement("section");
    section.className = "catalog-group";

    const head = document.createElement("div");
    head.className = "catalog-group__head";

    const title = document.createElement("h3");
    title.className = "catalog-group__title";
    title.textContent = group.label;

    const count = document.createElement("p");
    count.className = "catalog-group__count";
    count.textContent = `${group.found} de ${group.total}`;

    const list = document.createElement("ul");
    list.className = "catalog-grid";
    list.append(...group.items.map(createChip));

    head.append(title, count);
    section.append(head, list);
    return section;
  }

  const details = document.createElement("details");
  details.className = "catalog-group cat-group";
  details.open = false;

  const summary = document.createElement("summary");
  summary.className = "catalog-group__head cat-group__summary";

  const title = document.createElement("span");
  title.className = "catalog-group__title cat-group__name";
  title.textContent = group.label;

  const count = document.createElement("span");
  count.className = "catalog-group__count cat-group__count";
  count.textContent = `${group.found} de ${group.total}`;

  summary.append(title, count);

  const list = document.createElement("ul");
  list.className = "catalog-grid";
  list.append(...group.items.map(createChip));

  details.append(summary, list);
  return details;
}

function render() {
  const groups = catalogProgress(store.isDiscovered);

  for (const container of containers) {
    if (!container) continue;
    const accordion = container.id !== "nav-catalog-groups";
    container.replaceChildren(...groups.map((group) => createGroup(group, accordion)));
  }

  const pieced = groups.reduce((total, group) => total + group.found, 0);
  const piecedTotal = groups.reduce((total, group) => total + group.total, 0);
  const progress = store.progress();

  if (progressText) {
    progressText.textContent =
      `Has descubierto ${progress.elements} de ${progress.totalElements} elementos. ` +
      `Este archivo reúne ${piecedTotal} piezas clave y llevas ${pieced}.`;
  }
}

export function initCatalog() {
  if (!containers.some(Boolean)) return;

  render();
  store.on("change", render);

  bindDialog({
    dialog: document.querySelector("#catalog-dialog"),
    openButton: document.querySelector("#open-catalog"),
    closeButton: document.querySelector("#close-catalog"),
  });
}
