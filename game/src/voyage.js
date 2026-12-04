// The voyage: what the ship carries, what it has learned, and the bookkeeping that turns a
// flight into fuel spent, days spent and data banked. No drawing in here.

import { CONFIG } from './config.js';
import { SITES } from './chart-data.js';

export function createVoyage() {
  return {
    fuel: CONFIG.tank,
    tank: CONFIG.tank,
    daysLeft: CONFIG.daysAtLaunch,
    daysUsed: 0,
    data: 0,
    keys: 0,
    dataScale: 1,
    tune: 1,
    scanRange: CONFIG.scanRange,
    lanes: [],
    depots: ['station'],
    surveyed: [],
    revealed: SITES.filter((s) => !s.hidden).map((s) => s.id),
    log: [],
    route: [],
    mode: 'cruise',
    ended: false,
    outcome: null,
  };
}

/** A full copy, so the route card can price a plan without touching the voyage in progress. */
export function cloneVoyage(voyage) {
  return {
    ...voyage,
    lanes: voyage.lanes.map((lane) => ({ ...lane })),
    depots: voyage.depots.slice(),
    surveyed: voyage.surveyed.slice(),
    revealed: voyage.revealed.slice(),
    log: voyage.log.map((entry) => ({ ...entry })),
    route: voyage.route.slice(),
  };
}

export function hasLane(voyage, fromId, toId) {  return voyage.lanes.some((lane) => lane.from === fromId && lane.to === toId);
}

export function isDepot(voyage, siteId) {
  return voyage.depots.includes(siteId);
}

export function isSurveyed(voyage, siteId) {
  return voyage.surveyed.includes(siteId);
}

export function isRevealed(voyage, siteId) {
  return voyage.revealed.includes(siteId);
}

export function visibleSites(voyage) {
  return SITES.filter((site) => voyage.revealed.includes(site.id));
}

/** Fuel actually taken from the tank; the tank never goes below empty. */
export function spendFuel(voyage, amount) {
  const taken = Math.min(voyage.fuel, Math.max(0, amount));
  voyage.fuel -= taken;
  return taken;
}

/** Seconds of flying or scanning turn into survey days. */
export function spendSeconds(voyage, seconds) {
  const days = seconds / CONFIG.daySeconds;
  voyage.daysUsed += days;
  voyage.daysLeft = Math.max(0, voyage.daysLeft - days);
  if (voyage.daysLeft <= 0 && !voyage.ended) endVoyage(voyage, 'days');
}

export function addDays(voyage, amount) {
  voyage.daysLeft += amount;
}

export function refillTank(voyage) {
  voyage.fuel = voyage.tank;
}

export function bankData(voyage, base) {
  const gain = Math.round(base * voyage.dataScale);
  voyage.data += gain;
  return gain;
}

export function endVoyage(voyage, outcome) {
  if (voyage.ended) return;
  voyage.ended = true;
  voyage.outcome = outcome;
}

/** A flat, comparable summary of the voyage, used by the report and by the play-test. */
export function voyageSummary(voyage) {
  return {
    fuel: Math.round(voyage.fuel * 10) / 10,
    tank: voyage.tank,
    daysLeft: Math.round(voyage.daysLeft * 10) / 10,
    daysUsed: Math.round(voyage.daysUsed * 10) / 10,
    data: voyage.data,
    keys: voyage.keys,
    surveyed: voyage.surveyed.length,
    lanes: voyage.lanes.length,
    depots: voyage.depots.length,
    logEntries: voyage.log.length,
    ended: voyage.ended,
    outcome: voyage.outcome,
  };
}
