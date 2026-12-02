/* ── Disposición y colisión de las fichas en la pantalla ─── */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Ficha más cercana dentro del radio de combinación (null si no hay). */
export function findNeighbour(tokens, token, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const candidate of tokens) {
    if (candidate === token) continue;
    const distance = Math.hypot(token.x - candidate.x, token.y - candidate.y);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** ¿Se solapan las dos fichas lo bastante como para estar apiladas? */
export function areStacked(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.el.offsetWidth + b.el.offsetWidth) / 2 - 12 &&
    Math.abs(a.y - b.y) < a.el.offsetHeight - 8
  );
}

/** ¿Está libre el punto para colocar la ficha sin pisar a otra? */
export function isFree(tokens, x, y, token) {
  const width = token.el.offsetWidth;
  const height = token.el.offsetHeight;
  return !tokens.some(
    (other) =>
      other !== token &&
      Math.abs(x - other.x) < (width + other.el.offsetWidth) / 2 - 12 &&
      Math.abs(y - other.y) < height - 8
  );
}

/**
 * Busca una posición libre alrededor de `other` y mueve la ficha a la primera
 * que no se solape con ninguna otra.
 * @param {{
 *   tokens: Array,
 *   token: object,
 *   other: object,
 *   area: { w: number, h: number },
 *   move: (x: number, y: number) => void,
 * }} options
 */
export function separateFrom({ tokens, token, other, area, move }) {
  const halfW = token.el.offsetWidth / 2;
  const otherHalfW = other.el.offsetWidth / 2;
  const halfH = token.el.offsetHeight / 2;
  const height = token.el.offsetHeight;
  const gap = 20;
  const candidates = [
    { x: other.x + otherHalfW + halfW + gap, y: other.y },
    { x: other.x - otherHalfW - halfW - gap, y: other.y },
    { x: other.x, y: other.y - height - gap },
    { x: other.x, y: other.y + height + gap },
  ];

  for (const point of candidates) {
    const x = clamp(point.x, halfW, area.w - halfW);
    const y = clamp(point.y, halfH, area.h - halfH);
    if (isFree(tokens, x, y, token)) {
      move(x, y);
      return;
    }
  }
}
