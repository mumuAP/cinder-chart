// The logbook: every survey is written down as one entry, and the same entries are what the
// end-of-voyage report is built from.

import { CONFIG } from './config.js';

export function addLogEntry(voyage, entry) {
  voyage.log.push({
    day: Math.round(voyage.daysUsed),
    site: entry.site,
    title: entry.title,
    text: entry.text,
    gain: entry.gain ?? 0,
    effect: entry.effect ?? '',
    short: entry.short ?? '',
  });
}

export function lastEntry(voyage) {
  return voyage.log.length > 0 ? voyage.log[voyage.log.length - 1] : null;
}

const RANKS = [
  { floor: 0, title: 'Dock hand' },
  { floor: 400, title: 'Sounder' },
  { floor: 900, title: 'Chart pilot' },
  { floor: 1400, title: 'Outer surveyor' },
  { floor: 1800, title: 'Deep field veteran' },
];

export function rankFor(data) {
  let rank = RANKS[0];
  for (const r of RANKS) if (data >= r.floor) rank = r;
  return rank.title;
}

/** Everything the report screen shows, as plain lines the report view can lay out. */
export function buildReport(voyage) {
  const reached = voyage.outcome === 'lattice';
  const headline = reached
    ? 'The Lattice answered'
    : 'The window closed before the Lattice';
  const lines = [
    { label: 'Data banked', value: `${voyage.data}` },
    { label: 'Sites surveyed', value: `${voyage.surveyed.length} of ${CONFIG.keysNeeded + 11}` },
    { label: 'Days used', value: `${Math.round(voyage.daysUsed)} of ${Math.round(voyage.daysUsed + voyage.daysLeft)}` },
    { label: 'Keys carried', value: `${voyage.keys} of ${CONFIG.keysNeeded}` },
    { label: 'Currents found', value: `${voyage.lanes.length}` },
    { label: 'Fuel left', value: `${Math.round(voyage.fuel)} of ${voyage.tank}` },
  ];
  return {
    headline,
    reached,
    rank: rankFor(voyage.data),
    data: voyage.data,
    lines,
    entries: voyage.log.slice(),
  };
}
