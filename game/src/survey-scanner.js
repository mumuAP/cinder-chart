// The survey scanner. Hold the scan while the ship sits inside a site's range: a ring of pulses
// closes on the body, and when it closes the site gives up its discovery.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { applyDiscovery } from './discovery-effects.js';
import { visibleSites } from './voyage.js';

/** The nearest revealed site whose range the ship is inside, or null. */
export function siteInRange(voyage, ship) {
  let best = null;
  let bestGap = Infinity;
  for (const site of visibleSites(voyage)) {
    const gap = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
    if (gap <= voyage.scanRange && gap < bestGap) {
      best = site;
      bestGap = gap;
    }
  }
  return best;
}

export function beginScan(game, site) {
  game.scan = { siteId: site.id, progress: 0, clock: 0 };
}

/**
 * Advance the scan by dt. `holding` is whether the scan control is down right now.
 * Returns the log entry when a survey completes, otherwise null.
 */
export function advanceScan(game, dt, holding) {
  const scan = game.scan;
  if (!scan) return null;
  const { voyage, ship } = game;
  const site = siteById(scan.siteId);
  const gap = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
  if (gap > voyage.scanRange + 4) {
    game.scan = null;
    return null;
  }
  scan.clock += dt;
  if (!holding) {
    scan.progress = Math.max(0, scan.progress - dt * 0.9);
    if (scan.progress <= 0) game.scan = null;
    return null;
  }
  scan.progress += dt / CONFIG.scanSeconds;
  if (scan.progress < 1) return null;
  game.scan = null;
  return applyDiscovery(game.voyage, site);
}

/** How far the ring has closed, 0 to 1, for the overlay to draw. */
export function scanProgress(game) {
  return game.scan ? Math.min(1, game.scan.progress) : 0;
}
