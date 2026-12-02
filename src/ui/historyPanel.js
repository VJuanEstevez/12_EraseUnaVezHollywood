import { bindDialog } from "./dialog.js";
import * as store from "./store.js";

const list = document.querySelector("#history-list");
const empty = document.querySelector("#history-empty");
const summary = document.querySelector("#history-summary");
const count = document.querySelector("#history-count");
const discarded = document.querySelector("#failure-count");

function createEntry(entry) {
  const failed = entry.failed === true;
  const item = document.createElement("li");
  item.className = failed ? "history-item history-item--failed" : "history-item";

  const pair = document.createElement("span");
  pair.className = "history-item__pair";
  pair.textContent = `${entry.a} + ${entry.b}`;

  const result = document.createElement(failed ? "span" : "strong");
  result.className = "history-item__result";
  result.textContent = failed ? "Sin receta" : entry.result;

  const badge = document.createElement("span");
  badge.className = failed
    ? "history-item__badge is-failed"
    : entry.isNew
      ? "history-item__badge is-new"
      : "history-item__badge";
  badge.textContent = failed ? "Descartada" : entry.isNew ? "Nuevo" : "Repetido";

  item.append(pair, result, badge);
  return item;
}

function plural(amount, singular, many) {
  return `${amount} ${amount === 1 ? singular : many}`;
}

function render(entries) {
  if (!list) return;
  list.replaceChildren(...entries.map(createEntry));

  const isEmpty = entries.length === 0;
  if (empty) empty.hidden = !isEmpty;
  if (summary) summary.hidden = isEmpty;
  if (count)
    count.textContent = `${plural(entries.length, "intento", "intentos")} registrado${entries.length === 1 ? "" : "s"}`;
  if (discarded) {
    const amount = store.failureCount();
    discarded.textContent = `${plural(amount, "pareja", "parejas")} descartada${amount === 1 ? "" : "s"}`;
  }
}

export function initHistoryPanel() {
  if (!list) return;

  render(store.historyEntries());
  store.on("history", render);

  bindDialog({
    dialog: document.querySelector("#recipes-dialog"),
    openButton: document.querySelector("#open-recipes"),
    closeButton: document.querySelector("#close-recipes"),
  });
}
