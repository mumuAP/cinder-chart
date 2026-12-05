// Label placement for the chart. Every word drawn over the chart claims a rectangle; a later
// label looks for a spot that is inside the clear band and off everything already claimed, and
// is left out rather than drawn on top of another one. Nothing here changes a rule of the game.

/** Do two rectangles touch, grown by `pad` on every side? */
export function overlaps(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

/** Is a rectangle wholly inside the band the panels leave clear? */
export function insideFree(r, free, pad = 0) {
  return r.x >= free.x + pad && r.y >= free.y + pad && r.x + r.w <= free.x + free.w - pad && r.y + r.h <= free.y + free.h - pad;
}

/**
 * The first candidate rectangle that is clear of the panels and of everything already placed.
 * `candidates` is an ordered list of {x, y, w, h}; the earliest clean one wins.
 */
export function firstClear(candidates, free, taken, pad = 0) {
  for (const c of candidates) {
    if (free && !insideFree(c, free, pad)) continue;
    if (taken.some((t) => overlaps(c, t, 2))) continue;
    return c;
  }
  return null;
}

/** Claim a rectangle so nothing later is drawn over it. */
export function claim(view, rect) {
  if (view && view.taken && rect) view.taken.push(rect);
}

/** Keep a rectangle inside the clear band when there is no clean spot and it must be drawn. */
export function clampIntoFree(rect, free, pad = 0) {
  return {
    ...rect,
    x: Math.max(free.x + pad, Math.min(free.x + free.w - rect.w - pad, rect.x)),
    y: Math.max(free.y + pad, Math.min(free.y + free.h - rect.h - pad, rect.y)),
  };
}
