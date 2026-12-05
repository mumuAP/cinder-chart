// What a survey actually changes. Each discovery is one effect on the voyage, and each effect
// is something the next route has to account for: a current, a cache, a wider scanner, a
// leaner drive, more days, a bigger tank, a new place on the chart, or a third of the phrase
// the Lattice is waiting for.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { addDays, bankData, endVoyage, refillTank } from './voyage.js';
import { addLogEntry } from './logbook.js';

function lessFuelPercent() {
  return Math.round((1 - CONFIG.laneFuelFactor) * 100);
}

/** The whole sentence, for the banner that lands when a survey completes. */
function describeEffect(effect) {
  switch (effect.type) {
    case 'lane':
      return `Current from ${siteById(effect.from).name} to ${siteById(effect.to).name}: that leg costs ${lessFuelPercent()}% less fuel`;
    case 'range':
      return `Scanner range +${effect.amount}: sites can be read from further off`;
    case 'tune':
      return `Every leg from here on costs ${Math.round((1 - effect.factor) * 100)}% less fuel`;
    case 'depot':
      return `${siteById(effect.site).name} is a depot now: the tank fills here`;
    case 'dataScale':
      return `Every survey from here on is worth ${Math.round(effect.factor * 100)}%`;
    case 'days':
      return `+${effect.amount} days of consumables`;
    case 'tank':
      return `Tank +${effect.amount} fuel`;
    case 'reveal':
      return `New place on the chart: ${siteById(effect.site).name}`;
    case 'key':
      return `Key ${effect.index} of 3: the phrase is a third complete`;
    case 'final':
      return 'All three keys are in place: the voyage is complete';
    default:
      return '';
  }
}

/** The same effect in a few words, for the logbook line. */
function describeShort(effect) {
  switch (effect.type) {
    case 'lane':
      return `current · ${lessFuelPercent()}% less fuel`;
    case 'range':
      return `scanner range +${effect.amount}`;
    case 'tune':
      return `every leg ${Math.round((1 - effect.factor) * 100)}% cheaper`;
    case 'depot':
      return 'now a depot';
    case 'dataScale':
      return `surveys +${Math.round((effect.factor - 1) * 100)}%`;
    case 'days':
      return `+${effect.amount} days`;
    case 'tank':
      return `tank +${effect.amount}`;
    case 'reveal':
      return 'new place on the chart';
    case 'key':
      return `key ${effect.index} of 3`;
    case 'final':
      return 'the Lattice answers';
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
    short: discovery ? describeShort(discovery.effect) : '',
  };
  if (discovery) applyEffect(voyage, discovery.effect);
  addLogEntry(voyage, entry);
  return entry;
}
