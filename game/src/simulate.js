// The game itself: one object holding the voyage, the ship and whatever is in progress, plus the
// step that advances all of it. Rendering and input read this object and never write to it.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { createVoyage, refillTank, spendFuel, spendSeconds } from './voyage.js';
import { applyThrust, brakeVector, coast, createShip } from './flight-physics.js';
import { beginLeg, flyLeg } from './autopilot.js';
import { planRoute, priceLeg } from './route-planner.js';
import { advanceScan, beginScan, siteInRange } from './survey-scanner.js';

export function createGame() {
  const voyage = createVoyage();
  const start = siteById(CONFIG.start);
  const ship = createShip(start.x + start.radius + CONFIG.dockGap, start.y);
  ship.atSite = start.id;
  ship.heading = 0;
  const game = {
    voyage,
    ship,
    route: [],
    leg: null,
    scan: null,
    plan: null,
    inRange: start.id,
    trail: [],
    message: null,
    flash: null,
    clock: 0,
    paused: false,
    showReport: false,
    showHelp: true,
    // The large-type interface (T switches it), and the two things a discovery sets off.
    poster: false,
    pulse: 0,
    shake: 0,
  };
  refreshPlan(game);
  return game;
}

export function refreshPlan(game) {
  const { voyage, ship } = game;
  game.plan = planRoute(voyage, ship, game.route, voyage.mode);
  return game.plan;
}

export function setMode(game, modeId) {
  if (game.voyage.ended) return;
  game.voyage.mode = modeId;
  refreshPlan(game);
}

export function addStop(game, siteId) {
  if (game.voyage.ended) return;
  const last = game.route[game.route.length - 1];
  if (last === siteId) {
    game.route.pop();
  } else if (!game.route.includes(siteId)) {
    game.route.push(siteId);
  } else {
    game.message = `${siteById(siteId).name} is already on the route.`;
    return;
  }
  game.message = null;
  refreshPlan(game);
}

export function removeLastStop(game) {
  if (game.route.length === 0) return;
  game.route.pop();
  refreshPlan(game);
}

export function clearRoute(game) {
  game.route = [];
  refreshPlan(game);
}

/** Start flying the next stop on the route. Refuses when the tank cannot pay for the leg. */
export function engage(game) {
  const { voyage, ship } = game;
  if (voyage.ended || game.leg) return false;
  if (game.route.length === 0) {
    game.message = 'No stop chosen. Click a place on the chart first.';
    return false;
  }
  const id = game.route[0];
  const leg = priceLeg(voyage, ship.atSite, id, ship, voyage.mode);
  if (leg.fuel > voyage.fuel) {
    game.message = `Tank too low for ${leg.name}: the leg needs ${Math.round(leg.fuel)} fuel, you carry ${Math.round(voyage.fuel)}.`;
    return false;
  }
  game.route.shift();
  game.leg = beginLeg(leg);
  game.scan = null;
  game.message = null;
  refreshPlan(game);
  return true;
}

/** The way out of a dry tank: days for a tow back to the nearest depot. */
export function callTug(game) {
  const { voyage, ship } = game;
  if (voyage.ended || game.leg) return false;
  let best = null;
  let bestDistance = Infinity;
  for (const id of voyage.depots) {
    const site = siteById(id);
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  spendSeconds(voyage, CONFIG.tugDays * CONFIG.daySeconds);
  ship.x = best.x + best.radius + CONFIG.dockGap;
  ship.y = best.y;
  ship.vx = 0;
  ship.vy = 0;
  ship.atSite = best.id;
  voyage.fuel = Math.max(voyage.fuel, Math.round(voyage.tank * CONFIG.tugFuelFraction));
  game.route = [];
  game.scan = null;
  game.message = `The tug set you down at ${best.name}. ${CONFIG.tugDays} days gone.`;
  refreshPlan(game);
  return true;
}

function updateAtSite(game) {
  const site = siteInRange(game.voyage, game.ship);
  game.ship.atSite = site ? site.id : null;
  game.inRange = site ? site.id : null;
}

function keepInsideWorld(ship) {
  const { width, height } = CONFIG.world;
  if (ship.x < 40) { ship.x = 40; ship.vx = 0; }
  if (ship.x > width - 40) { ship.x = width - 40; ship.vx = 0; }
  if (ship.y < 40) { ship.y = 40; ship.vy = 0; }
  if (ship.y > height - 40) { ship.y = height - 40; ship.vy = 0; }
}

/** Keep the last few seconds of the drive's wake, for the trail to fade along. */
function recordTrail(game, dt) {
  const { ship, trail } = game;
  for (const point of trail) point.age += dt;
  while (trail.length > 0 && trail[0].age > CONFIG.trailSeconds) trail.shift();
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(last.x - ship.x, last.y - ship.y) > 7) {
    trail.push({ x: ship.x, y: ship.y, age: 0 });
  }
}

/**
 * Advance the whole game by dt seconds.
 * `input` is {thrustX, thrustY, brake, scan} as the input module reports it.
 */
export function stepGame(game, dt, input) {
  game.clock += dt;
  const { voyage, ship } = game;
  if (game.flash) {
    game.flash.age += dt;
    if (game.flash.age > 7) game.flash = null;
  }
  game.pulse = Math.max(0, game.pulse - dt / 0.45);
  game.shake = Math.max(0, game.shake - dt / 0.5);
  if (voyage.ended) return;

  const manual = input.thrustX !== 0 || input.thrustY !== 0 || input.brake;
  if (manual && game.leg) game.leg = null;

  if (game.leg) {
    const flying = flyLeg(game, dt);
    if (!flying) {
      const name = siteById(game.leg.to).name;
      ship.atSite = game.leg.to;
      game.leg = null;
      game.message = `Docked at ${name}. Hold SPACE to survey.`;
      refreshPlan(game);
    }
  } else if (manual) {
    let ax = 0;
    let ay = 0;
    if (input.brake) {
      const b = brakeVector(ship);
      ax = b.ax;
      ay = b.ay;
    } else {
      ax = input.thrustX * CONFIG.accel;
      ay = input.thrustY * CONFIG.accel;
    }
    const used = applyThrust(ship, ax, ay, dt, voyage.fuel);
    const burn = Math.hypot(used.ax, used.ay);
    spendFuel(voyage, burn * dt * CONFIG.fuelPerAccel * voyage.tune);
    if (burn > 0) spendSeconds(voyage, dt);
  } else {
    coast(ship, dt);
  }

  keepInsideWorld(ship);
  recordTrail(game, dt);
  updateAtSite(game);

  const target = game.inRange ? siteById(game.inRange) : null;
  const canScan = target && !game.leg && !voyage.surveyed.includes(target.id);
  if (input.scan && canScan && (!game.scan || game.scan.siteId !== target.id)) beginScan(game, target);
  const entry = advanceScan(game, dt, Boolean(input.scan) && Boolean(game.scan));
  if (entry) {
    game.flash = { ...entry, age: 0 };
    game.pulse = 1;
    game.shake = 1;
    game.message = null;
    refreshPlan(game);
  }
  if (voyage.ended && voyage.outcome === 'lattice') game.showReport = true;
  if (voyage.ended && voyage.outcome === 'days') game.showReport = true;
}
