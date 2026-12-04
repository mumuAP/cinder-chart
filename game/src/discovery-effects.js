// What a survey actually changes. Each discovery is one effect on the voyage, and each effect
// is something the next route has to account for: a current, a cache, a wider scanner, a
// leaner drive, more days, a bigger tank, a new place on the chart, or a third of the phrase
// the Lattice is waiting for.

import { siteById } from './chart-data.js';
import { addDays, bankData, endVoyage, refillTank } from './voyage.js';
import { addLogEntry } from './logbook.js';

function describeEffect(effect) {
  switch (effect.type) {
    case 'lane':
      return `Current: ${siteById(effect.from).name} to ${siteById(effect.to).name}`;
    case 'range':
      return `Scanner range +${effect.amount}`;
    case 'tune':
      return `Drive burn ${Math.round(effect.factor * 100)}%`;
    case 'depot':
      return `${siteById(effect.site).name} is a depot`;
    case 'dataScale':
      return `Survey value ${Math.round(effect.factor * 100)}%`;
    case 'days':
      return `+${effect.amount} days`;
    case 'tank':
      return `Tank +${effect.amount}`;
    case 'reveal':
      return `New place: ${siteById(effect.site).name}`;
    case 'key':
      return `Key ${effect.index} of 3`;
    case 'final':
      return 'Voyage complete';
    default:
      return '';
  }
}

function applyEffect(voyage, effect) {
  switch (effect.type) {
    case 'lane':
      voyage.lanes.push({ from: effect.from, to: effect.to });
      break;
    case 'range':
      voyage.scanRange += effect.amount;
      break;
    case 'tune':
      voyage.tune *= effect.factor;
      break;
    case 'depot':
      if (!voyage.depots.includes(effect.site)) voyage.depots.push(effect.site);
      refillTank(voyage);
      break;
    case 'dataScale':
      voyage.dataScale *= effect.factor;
      break;
    case 'days':
      addDays(voyage, effect.amount);
      break;
    case 'tank':
      voyage.tank += effect.amount;
      voyage.fuel += effect.amount;
      break;
    case 'reveal':
      if (!voyage.revealed.includes(effect.site)) voyage.revealed.push(effect.site);
      break;
    case 'key':
      voyage.keys = Math.max(voyage.keys, effect.index);
      if (voyage.keys >= 3 && !voyage.revealed.includes('lattice')) voyage.revealed.push('lattice');
      break;
    case 'final':
      endVoyage(voyage, 'lattice');
      break;
    default:
      break;
  }
}

/**
 * Bank a finished survey: data, the written entry, and the effect that changes the next move.
 * Returns the entry so the interface can flash it.
 */
export function applyDiscovery(voyage, site) {
  const gain = bankData(voyage, site.data);
  const discovery = site.discovery;
  if (!voyage.surveyed.includes(site.id)) voyage.surveyed.push(site.id);
  if (voyage.depots.includes(site.id)) refillTank(voyage);

  const entry = {
    site: site.name,
    title: discovery ? discovery.title : `${site.name} surveyed`,
    text: discovery ? discovery.text : site.blurb,
    gain,
    effect: discovery ? describeEffect(discovery.effect) : '',
  };
  if (discovery) applyEffect(voyage, discovery.effect);
  addLogEntry(voyage, entry);
  return entry;
}
