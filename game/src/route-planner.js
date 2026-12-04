// The route card. A leg's price is exact, not an estimate: reaching a cruise speed v and
// stopping again always costs 2 * fuelPerAccel * v of fuel and distance / v + v / accel of time,
// so the numbers printed before departure are the numbers the flight will spend.
//
// The planner walks the whole plan on a copy of the voyage and lets every stop's discovery
// land, because a plan that surveys the Shoal and then flies to Bellwether really does ride the
// current the Shoal gives up.

import { CONFIG, modeById } from './config.js';
import { siteById } from './chart-data.js';
import { applyDiscovery } from './discovery-effects.js';
import { cloneVoyage, hasLane, refillTank } from './voyage.js';

/** Where the ship parks at a site: off its limb, on the side the ship is coming from. */
export function dockPoint(site, fromX, fromY) {
  const dx = fromX - site.x;
  const dy = fromY - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const r = site.radius + CONFIG.dockGap;
  return { x: site.x + (dx / d) * r, y: site.y + (dy / d) * r };
}

export function legDistance(fromX, fromY, site) {
  const d = Math.hypot(site.x - fromX, site.y - fromY);
  return Math.max(30, d - site.radius - CONFIG.dockGap);
}

export function cruiseSpeed(modeId, onLane) {
  return modeById(modeId).speed * (onLane ? CONFIG.laneSpeedFactor : 1);
}

/** Fuel and days for one leg, from a position to a site. */
export function priceLeg(voyage, fromId, toId, from, modeId) {
  const site = siteById(toId);
  const distance = legDistance(from.x, from.y, site);
  const lane = fromId !== null && hasLane(voyage, fromId, toId);
  const wanted = cruiseSpeed(modeId, lane);
  // A short hop never reaches cruise speed: it peaks at the triangular-profile speed instead.
  const speed = Math.min(wanted, Math.sqrt(distance * CONFIG.accel));
  const fuel = 2 * CONFIG.fuelPerAccel * speed * voyage.tune * (lane ? CONFIG.laneFuelFactor : 1);
  const seconds = distance / speed + speed / CONFIG.accel;
  return {
    from: fromId,
    to: toId,
    name: site.name,
    distance,
    speed,
    lane,
    fuel,
    seconds,
    days: seconds / CONFIG.daySeconds,
    target: dockPoint(site, from.x, from.y),
  };
}

/**
 * Price a whole plan. `ship` is {x, y, atSite}. Returns the legs, the running fuel and days
 * after each one, what each stop unlocks, and the first leg that cannot be paid for.
 */
export function planRoute(voyage, ship, routeIds, modeId) {
  const sim = cloneVoyage(voyage);
  const legs = [];
  let from = { x: ship.x, y: ship.y };
  let fromId = ship.atSite ?? null;
  let fuel = sim.fuel;
  let days = sim.daysLeft;
  let dryAt = -1;
  let lateAt = -1;

  for (let i = 0; i < routeIds.length; i++) {
    const id = routeIds[i];
    const site = siteById(id);
    const leg = priceLeg(sim, fromId, id, from, modeId);
    fuel -= leg.fuel;
    days -= leg.days;
    leg.index = i;
    leg.fuelAfter = fuel;
    leg.daysAfter = days;
    leg.dry = fuel < 0;
    leg.late = days < 0;
    leg.unlocks = '';
    if (leg.dry && dryAt < 0) dryAt = i;
    if (leg.late && lateAt < 0) lateAt = i;
    legs.push(leg);

    from = leg.target;
    fromId = id;
    sim.fuel = Math.max(0, fuel);
    sim.daysLeft = Math.max(0, days);
    if (!sim.surveyed.includes(id)) {
      leg.unlocks = applyDiscovery(sim, site).effect;
    } else if (sim.depots.includes(id)) {
      refillTank(sim);
    }
    fuel = sim.fuel;
    days = sim.daysLeft;
  }

  return {
    legs,
    fuel: legs.reduce((sum, leg) => sum + leg.fuel, 0),
    days: legs.reduce((sum, leg) => sum + leg.days, 0),
    distance: legs.reduce((sum, leg) => sum + leg.distance, 0),
    dryAt,
    lateAt,
    endsVoyage: sim.ended,
  };
}
