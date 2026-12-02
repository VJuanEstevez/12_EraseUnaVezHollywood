/* ── Conexión genérica de los <dialog> del juego ─────────── */

/**
 * Abre y cierra un diálogo con su botón, su cierre y el clic en el fondo
 * (Escape lo cierra de serie porque es `showModal()`).
 * @param {{
 *   dialog: Element|null,
 *   openButton?: Element|null,
 *   closeButton?: Element|null,
 *   beforeOpen?: () => void,
 *   onClose?: () => void,
 * }} options
 */
export function bindDialog({
  dialog,
  openButton = null,
  closeButton = null,
  beforeOpen = null,
  onClose = null,
}) {
  const api = {
    open() {
      if (dialog && !dialog.open) dialog.showModal();
    },
    close() {
      dialog?.close();
    },
  };

  if (!dialog) return api;

  openButton?.addEventListener("click", () => {
    beforeOpen?.();
    api.open();
  });
  closeButton?.addEventListener("click", () => api.close());
  if (onClose) dialog.addEventListener("close", onClose);

  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) api.close();
  });

  return api;
}
